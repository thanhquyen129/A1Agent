import { DEFAULT_LSS_TEMPLATES } from '@a1agent/shared';
import { createGeminiClient } from './ai/gemini-client.js';
import { createGeminiQueue } from './ai/gemini-queue.js';
import { getDailyBudgetCircuitBreaker } from './ai/circuit-breaker.js';
import { CommandHandler } from './commands/commandHandler.js';
import { isCommandLike } from './commands/commandParser.js';
import {
  assertLiveEnv,
  getEnv,
  loadEnv,
  resolveBotMode,
  type BotEnv,
  type BotRuntimeMode,
} from './config/env.js';
import { loadDotEnvFiles } from './config/load-dotenv.js';
import { AdminFirestoreAdapter } from './db/admin-firestore-adapter.js';
import {
  AllowedCommandSendersCache,
  createFirestoreSendersSource,
} from './db/allowed-command-senders-cache.js';
import { initFirebaseAdmin } from './db/firebase-admin.js';
import { MemoryShipmentRepository } from './db/memory-shipment-repository.js';
import {
  MessageTemplatesCache,
  createFirestoreTemplatesSource,
} from './db/message-templates-cache.js';
import { MonitoredGroupsCache, createFirestoreGroupsSource } from './db/monitored-groups-cache.js';
import { FirestoreShipmentRepository } from './db/shipmentRepository.js';
import {
  createFirestoreSystemStatusWriter,
  createSystemStatusWriter,
  type SystemStatusWriter,
} from './db/system-status-writer.js';
import { type IShipmentRepository } from './db/types.js';
import { alertProcessCrash, installTelegramAlertTransport } from './ops/alertService.js';
import { runShipmentsBackup } from './ops/backup-firestore.js';
import { installGracefulShutdown, installProcessFaultAlerts } from './ops/graceful-shutdown.js';
import { startHealthServer } from './ops/healthServer.js';
import { createLogger } from './ops/logger.js';
import { MessageProcessor } from './pipeline/messageProcessor.js';
import { getWorkerMetrics } from './pipeline/metrics.js';
import { CronScheduler, parseCronSchedulesEnv } from './scheduler/cronScheduler.js';
import { createGoogleApisDriveApi } from './storage/drive-apis.js';
import { GoogleDriveVault, MockDriveVault, type DriveVault } from './storage/driveVault.js';
import { MockMessagingGateway } from './zalo/mock-gateway.js';
import { OutboundCircuitBreaker } from './zalo/outbound-circuit-breaker.js';
import { SendQueue } from './zalo/send-queue.js';
import { type IMessagingGateway } from './zalo/types.js';
import { ZaloMessagingGateway } from './zalo/zalo-client.js';

const log = createLogger('bot-worker');

export interface BootstrapOptions {
  gateway?: IMessagingGateway;
  /** Force mode (tests). When omitted, resolved from env. */
  mode?: BotRuntimeMode;
  /** Injected live deps for unit tests (spies). */
  liveFactories?: Partial<LiveBootstrapFactories>;
  /** When false, skip binding health server (tests). */
  startHealth?: boolean;
  /** When false, skip cron registration (tests). */
  startCron?: boolean;
  /** Skip loading .env files (tests). */
  skipDotEnv?: boolean;
}

export interface LiveBootstrapFactories {
  initFirebase: typeof initFirebaseAdmin;
  createDriveVault: () => DriveVault;
  createGateway: (deps: {
    statusWriter: SystemStatusWriter;
    sendQueue: SendQueue;
    circuitBreaker: OutboundCircuitBreaker;
    isGroupMonitored: (groupId: string) => boolean;
  }) => IMessagingGateway;
  createBackupRunner: (deps: {
    db: ReturnType<typeof initFirebaseAdmin>['db'];
    drive: DriveVault;
  }) => () => Promise<void>;
}

export interface BootstrapResult {
  gateway: IMessagingGateway;
  stop: () => Promise<void>;
  commandHandler: CommandHandler;
  mode: BotRuntimeMode;
  repo: IShipmentRepository;
  statusWriter: SystemStatusWriter;
}

function prepareEnv(opts: BootstrapOptions): BotEnv {
  if (!opts.skipDotEnv) {
    const modeHint = process.env['BOT_MODE'];
    const nodeEnvHint = process.env['NODE_ENV'];
    const wantsLive = nodeEnvHint === 'production' || modeHint === 'live' || opts.mode === 'live';
    if (wantsLive || nodeEnvHint === 'production') {
      const loaded = loadDotEnvFiles();
      if (loaded) {
        log.info({ path: loaded }, 'dotenv_loaded');
      }
    } else {
      loadDotEnvFiles();
    }
  }
  return loadEnv();
}

async function wireInbound(params: {
  gateway: IMessagingGateway;
  commandHandler: CommandHandler;
  processor: MessageProcessor;
  groupsCache: MonitoredGroupsCache;
  statusWriter: SystemStatusWriter;
}): Promise<void> {
  const { gateway, commandHandler, processor, groupsCache, statusWriter } = params;
  gateway.onMessage(async (msg) => {
    if (isCommandLike(msg.text)) {
      try {
        await commandHandler.handleInbound({
          senderId: msg.senderId,
          text: msg.text,
          replyGroupId: msg.groupId,
          now: msg.timestamp,
        });
      } catch (err) {
        log.error({ err, senderId: msg.senderId }, 'command_handler_failed');
      }
      return;
    }

    if (!groupsCache.isMonitored(msg.groupId) && groupsCache.size() > 0) {
      getWorkerMetrics().inc('messages_ignored_total');
      return;
    }
    try {
      await processor.process(msg);
      await statusWriter.heartbeat();
      await statusWriter.syncGeminiQuota();
    } catch (err) {
      log.error(
        { err, groupId: msg.groupId, sourceMessageId: msg.sourceMessageId },
        'inbound_message_failed',
      );
    }
  });
}

/**
 * Live production stack — Firestore Admin, Drive, Zalo, Gemini, cron backup 02:00.
 */
export async function bootstrapLive(
  env: BotEnv,
  opts: BootstrapOptions = {},
): Promise<BootstrapResult> {
  assertLiveEnv(env);

  const factories: LiveBootstrapFactories = {
    initFirebase: opts.liveFactories?.initFirebase ?? initFirebaseAdmin,
    createDriveVault:
      opts.liveFactories?.createDriveVault ??
      (() => new GoogleDriveVault(createGoogleApisDriveApi())),
    createGateway:
      opts.liveFactories?.createGateway ??
      ((deps) =>
        new ZaloMessagingGateway({
          statusWriter: deps.statusWriter,
          sendQueue: deps.sendQueue,
          circuitBreaker: deps.circuitBreaker,
          isGroupMonitored: deps.isGroupMonitored,
          deferOutboundQueue: true,
        })),
    createBackupRunner:
      opts.liveFactories?.createBackupRunner ??
      (({ db }) => {
        const driveApi = createGoogleApisDriveApi();
        return async () => {
          await runShipmentsBackup({
            firestore: {
              queryShipmentsUpdatedSince: async (sinceIso, limit) => {
                const snap = await db
                  .collection('shipments')
                  .where('updatedAt', '>=', sinceIso)
                  .limit(limit)
                  .get();
                return snap.docs.map((d) => ({
                  id: d.id,
                  data: d.data() as Record<string, unknown>,
                }));
              },
            },
            drive: {
              ensureFolderPath: (parts) => driveApi.ensureFolderPath(parts),
              uploadFile: (params) => driveApi.uploadFile(params),
            },
          });
        };
      }),
  };

  const { db } = factories.initFirebase();
  const adapter = new AdminFirestoreAdapter(db);
  const repo = new FirestoreShipmentRepository(adapter);

  const groupsCache = new MonitoredGroupsCache(createFirestoreGroupsSource(db));
  const templatesCache = new MessageTemplatesCache(createFirestoreTemplatesSource(db));
  const sendersCache = new AllowedCommandSendersCache(createFirestoreSendersSource(db));
  groupsCache.start();
  await templatesCache.start();
  sendersCache.start();

  const statusWriter = createFirestoreSystemStatusWriter(db);
  const drive = factories.createDriveVault();

  const outboundCb = new OutboundCircuitBreaker(5, 60_000);
  const sendQueue = new SendQueue({
    minJitterMs: env.ZALO_SEND_MIN_JITTER_MS,
    maxJitterMs: env.ZALO_SEND_MAX_JITTER_MS,
    maxPerMinute: env.ZALO_SEND_MAX_PER_MIN,
    isCircuitOpen: () => outboundCb.isOpen(),
  });

  const gateway =
    opts.gateway ??
    factories.createGateway({
      statusWriter,
      sendQueue,
      circuitBreaker: outboundCb,
      isGroupMonitored: (id) => groupsCache.isMonitored(id),
    });

  const gemini = createGeminiQueue(createGeminiClient());
  void getDailyBudgetCircuitBreaker();

  const processor = new MessageProcessor({
    gemini,
    repo,
    drive,
    getTemplates: () => templatesCache.list(),
  });

  const startedAt = Date.now();
  const commandHandler = new CommandHandler({
    repo,
    groups: groupsCache,
    senders: sendersCache,
    gateway,
    sendQueue,
    getStatus: () => ({
      uptimeSec: Math.floor((Date.now() - startedAt) / 1000),
      messagesProcessed: getWorkerMetrics().snapshot().messages_received_total,
      gatewayStatus: gateway.getStatus(),
      geminiCallsToday: statusWriter.getSnapshot().geminiCallsToday,
    }),
    defaultReportGroupId: env.DEFAULT_REPORT_GROUP_ID,
  });

  let healthClose: (() => Promise<void>) | undefined;
  let cron: CronScheduler | undefined;
  let backupCron: CronScheduler | undefined;

  if (opts.startHealth !== false && env.NODE_ENV !== 'test') {
    const handle = await startHealthServer(async () => {
      await statusWriter.syncGeminiQuota();
      const snap = statusWriter.getSnapshot();
      const mem = process.memoryUsage();
      return {
        status: 'UP',
        timestamp: new Date().toISOString(),
        uptimeSec: Math.floor((Date.now() - startedAt) / 1000),
        zaloGateway: {
          status: gateway.getStatus(),
          monitoredGroupsCount: groupsCache.listActive().length,
        },
        firestore: {
          connected: true,
          lastHeartbeat: snap.lastHeartbeatAt,
        },
        queue: {
          depth: sendQueue.depth(),
          isCircuitOpen: snap.outboundCircuitOpen,
        },
        gemini: {
          billingTier: snap.geminiBillingTier,
          callsToday: snap.geminiCallsToday,
          tokensToday: snap.geminiTokensToday,
          budgetCircuitOpen: snap.budgetCircuitOpen,
        },
        metrics: getWorkerMetrics().snapshot(),
        memory: {
          rssMb: Math.round((mem.rss / 1024 / 1024) * 10) / 10,
          heapUsedMb: Math.round((mem.heapUsed / 1024 / 1024) * 10) / 10,
        },
        mode: 'live' as const,
      };
    });
    healthClose = handle.close;
  }

  // Always construct backup runner so live DI wiring is complete (tests spy this).
  const runBackup = factories.createBackupRunner({ db, drive });

  if (opts.startCron !== false && env.NODE_ENV !== 'test') {
    cron = new CronScheduler({
      schedules: parseCronSchedulesEnv(env.CRON_DAILY_REPORT_SCHEDULES),
      timezone: env.TZ,
      onTick: async (firedAt) => {
        log.info({ firedAt: firedAt.toISOString() }, 'cron_daily_excel_tick');
        await commandHandler.runDailyCron(firedAt);
      },
    });
    cron.start();

    backupCron = new CronScheduler({
      schedules: [env.CRON_BACKUP_SCHEDULE],
      timezone: env.TZ,
      onTick: async (firedAt) => {
        log.info({ firedAt: firedAt.toISOString() }, 'cron_firestore_backup_tick');
        try {
          await runBackup();
        } catch (err) {
          log.error({ err }, 'cron_firestore_backup_failed');
        }
      },
    });
    backupCron.start();
  }

  await wireInbound({ gateway, commandHandler, processor, groupsCache, statusWriter });
  await gateway.initialize();
  await statusWriter.setOnline();

  const stop = async () => {
    cron?.stop();
    backupCron?.stop();
    groupsCache.stop();
    templatesCache.stop();
    sendersCache.stop();
    await sendQueue.drain(15_000);
    await gateway.disconnect();
    await statusWriter.writeShutdownAudit('worker_shutdown');
    await healthClose?.();
  };

  installGracefulShutdown({
    stopAccepting: async () => {
      log.info('stop_accepting_inbound');
      cron?.stop();
      backupCron?.stop();
    },
    drainQueues: async () => {
      await sendQueue.drain(15_000);
    },
    writeAudit: async () => statusWriter.writeShutdownAudit('graceful_shutdown'),
    disconnectGateway: async () => gateway.disconnect(),
    closeHealth: async () => healthClose?.(),
  });

  log.info(
    {
      mode: 'live',
      nodeEnv: env.NODE_ENV,
      workerVersion: env.WORKER_VERSION,
      sessionPath: env.ZALO_SESSION_PATH,
      cron: env.CRON_DAILY_REPORT_SCHEDULES,
      backupCron: env.CRON_BACKUP_SCHEDULE,
    },
    'a1agent_live_bot_worker_ready',
  );

  return { gateway, stop, commandHandler, mode: 'live', repo, statusWriter };
}

/**
 * Explicit mock/local stack — NEVER selected when NODE_ENV=production.
 */
export async function bootstrapMock(
  env: BotEnv,
  opts: BootstrapOptions = {},
): Promise<BootstrapResult> {
  if (env.NODE_ENV === 'production') {
    throw new Error('Mock bootstrap forbidden when NODE_ENV=production');
  }

  const statusWriter = createSystemStatusWriter();
  const groupsCache = new MonitoredGroupsCache();
  const templatesCache = new MessageTemplatesCache();
  templatesCache.seed(DEFAULT_LSS_TEMPLATES);
  const sendersCache = new AllowedCommandSendersCache();

  const gateway = opts.gateway ?? new MockMessagingGateway();
  const memoryRepo = new MemoryShipmentRepository();
  const repo = memoryRepo;
  const drive = new MockDriveVault();

  const outboundCb = new OutboundCircuitBreaker(5, 60_000);
  const sendQueue = new SendQueue({
    minJitterMs: env.ZALO_SEND_MIN_JITTER_MS,
    maxJitterMs: env.ZALO_SEND_MAX_JITTER_MS,
    maxPerMinute: env.ZALO_SEND_MAX_PER_MIN,
    isCircuitOpen: () => outboundCb.isOpen(),
  });

  const gemini = createGeminiQueue(createGeminiClient());
  void getDailyBudgetCircuitBreaker();
  const processor = new MessageProcessor({
    gemini,
    repo,
    drive,
    getTemplates: () => templatesCache.list(),
    memoryRepo,
  });

  const startedAt = Date.now();
  const commandHandler = new CommandHandler({
    repo,
    groups: groupsCache,
    senders: sendersCache,
    gateway,
    sendQueue,
    getStatus: () => ({
      uptimeSec: Math.floor((Date.now() - startedAt) / 1000),
      messagesProcessed: getWorkerMetrics().snapshot().messages_received_total,
      gatewayStatus: gateway.getStatus(),
      geminiCallsToday: statusWriter.getSnapshot().geminiCallsToday,
    }),
    defaultReportGroupId: env.DEFAULT_REPORT_GROUP_ID,
  });

  let healthClose: (() => Promise<void>) | undefined;
  let cron: CronScheduler | undefined;

  if (opts.startHealth !== false && env.NODE_ENV !== 'test') {
    const handle = await startHealthServer(async () => {
      await statusWriter.syncGeminiQuota();
      const snap = statusWriter.getSnapshot();
      const mem = process.memoryUsage();
      return {
        status: 'UP',
        timestamp: new Date().toISOString(),
        uptimeSec: Math.floor((Date.now() - startedAt) / 1000),
        zaloGateway: {
          status: gateway.getStatus(),
          monitoredGroupsCount: groupsCache.listActive().length,
        },
        firestore: {
          connected: true,
          lastHeartbeat: snap.lastHeartbeatAt,
        },
        queue: {
          depth: sendQueue.depth(),
          isCircuitOpen: snap.outboundCircuitOpen,
        },
        gemini: {
          billingTier: snap.geminiBillingTier,
          callsToday: snap.geminiCallsToday,
          tokensToday: snap.geminiTokensToday,
          budgetCircuitOpen: snap.budgetCircuitOpen,
        },
        metrics: getWorkerMetrics().snapshot(),
        memory: {
          rssMb: Math.round((mem.rss / 1024 / 1024) * 10) / 10,
          heapUsedMb: Math.round((mem.heapUsed / 1024 / 1024) * 10) / 10,
        },
        mode: 'mock' as const,
      };
    });
    healthClose = handle.close;
  }

  if (opts.startCron !== false && env.NODE_ENV !== 'test') {
    cron = new CronScheduler({
      schedules: parseCronSchedulesEnv(env.CRON_DAILY_REPORT_SCHEDULES),
      timezone: env.TZ,
      onTick: async (firedAt) => {
        log.info({ firedAt: firedAt.toISOString() }, 'cron_daily_excel_tick');
        await commandHandler.runDailyCron(firedAt);
      },
    });
    cron.start();
  }

  await wireInbound({ gateway, commandHandler, processor, groupsCache, statusWriter });
  await gateway.initialize();
  await statusWriter.setOnline();

  const stop = async () => {
    cron?.stop();
    await sendQueue.drain(15_000);
    await gateway.disconnect();
    await statusWriter.writeShutdownAudit('worker_shutdown');
    await healthClose?.();
  };

  installGracefulShutdown({
    stopAccepting: async () => {
      log.info('stop_accepting_inbound');
      cron?.stop();
    },
    drainQueues: async () => {
      await sendQueue.drain(15_000);
    },
    writeAudit: async () => statusWriter.writeShutdownAudit('graceful_shutdown'),
    disconnectGateway: async () => gateway.disconnect(),
    closeHealth: async () => healthClose?.(),
  });

  log.info(
    {
      mode: 'mock',
      nodeEnv: env.NODE_ENV,
      workerVersion: env.WORKER_VERSION,
    },
    'a1agent_mock_bot_worker_ready',
  );

  return { gateway, stop, commandHandler, mode: 'mock', repo, statusWriter };
}

/**
 * Sprint 4 entrypoint — live when production/BOT_MODE=live; mock only with explicit local flag.
 */
export async function bootstrapBotWorker(opts: BootstrapOptions = {}): Promise<BootstrapResult> {
  const env = prepareEnv(opts);
  installTelegramAlertTransport();
  installProcessFaultAlerts(alertProcessCrash);

  const mode = opts.mode ?? resolveBotMode(env);
  if (mode === 'live') {
    return bootstrapLive(env, opts);
  }
  return bootstrapMock(env, opts);
}

const entryScriptPath = process.env['pm_exec_path'] ?? process.argv[1];
if (process.env['VITEST'] !== 'true' && entryScriptPath?.includes('index')) {
  void bootstrapBotWorker().catch(async (err: unknown) => {
    const logger = createLogger('bot-worker');
    logger.error({ err }, 'bootstrap_failed');
    await alertProcessCrash(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}

export { getEnv, resolveBotMode, assertLiveEnv };
