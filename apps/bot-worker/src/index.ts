import { BotHealthSchema, DEFAULT_LSS_TEMPLATES, type BotHealth } from '@a1agent/shared';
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
import { BotSettingsCache, createFirestoreBotSettingsSource } from './db/bot-settings-cache.js';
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
import {
  alertProcessCrash,
  emitTelegramAlert,
  installTelegramAlertTransport,
} from './ops/alertService.js';
import { runShipmentsBackup } from './ops/backup-firestore.js';
import { BotCommandListener, createFirestoreCommandChannel } from './ops/bot-command-listener.js';
import { BroadcastWorker, createFirestoreBroadcastChannel } from './ops/broadcast-worker.js';
import { installGracefulShutdown, installProcessFaultAlerts } from './ops/graceful-shutdown.js';
import { startHealthServer } from './ops/healthServer.js';
import { createLogger } from './ops/logger.js';
import { QuickReplyWorker, createFirestoreQuickReplyChannel } from './ops/quick-reply-worker.js';
import { MessageProcessor } from './pipeline/messageProcessor.js';
import { getWorkerMetrics } from './pipeline/metrics.js';
import { CronScheduler, parseCronSchedulesEnv } from './scheduler/cronScheduler.js';
import { createGoogleApisDriveApi } from './storage/drive-apis.js';
import { GoogleDriveVault, MockDriveVault, type DriveVault } from './storage/driveVault.js';
import { AccountHealthTracker } from './zalo/account-health-tracker.js';
import { createFirestoreCatalogStore, ZaloCatalogSyncService } from './zalo/catalog-sync.js';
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
  }) => () => Promise<{ fileName: string; uploadId?: string } | void>;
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

async function fetchAttachmentBufferWithRetry(
  urls: string[],
  fallbackMime: string,
  maxBytes: number,
  sourceMessageId: string,
): Promise<{ buffer: Buffer; mimeType: string } | null> {
  const retryDelaysMs = [0, 800, 1600];
  for (let attempt = 0; attempt < retryDelaysMs.length; attempt += 1) {
    const delay = retryDelaysMs[attempt] ?? 0;
    if (delay > 0) {
      await new Promise((r) => setTimeout(r, delay));
    }
    for (const url of urls) {
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
        if (!res.ok) {
          log.warn(
            { status: res.status, sourceMessageId, attempt: attempt + 1 },
            'attachment_fetch_http_error',
          );
          continue;
        }
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.byteLength === 0) {
          log.warn(
            { bytes: 0, sourceMessageId, attempt: attempt + 1 },
            'attachment_fetch_empty_retry',
          );
          continue;
        }
        if (buf.byteLength > maxBytes) {
          log.warn(
            { bytes: buf.byteLength, maxBytes, sourceMessageId },
            'attachment_fetch_size_skipped',
          );
          return null;
        }
        const contentType = res.headers.get('content-type')?.split(';')[0]?.trim();
        const mimeType =
          fallbackMime === 'application/octet-stream' && contentType ? contentType : fallbackMime;
        log.info(
          { sourceMessageId, bytes: buf.byteLength, mimeType, attempt: attempt + 1 },
          'attachment_fetched_ok',
        );
        return { buffer: buf, mimeType };
      } catch (err) {
        log.warn({ err, sourceMessageId, attempt: attempt + 1 }, 'attachment_fetch_failed');
      }
    }
  }
  log.warn({ sourceMessageId, urlCount: urls.length }, 'attachment_fetch_exhausted');
  return null;
}

async function hydrateInboundAttachments(
  msg: Parameters<MessageProcessor['process']>[0],
  groupsCache: MonitoredGroupsCache,
): Promise<Parameters<MessageProcessor['process']>[0]> {
  const groupName =
    msg.groupName ?? groupsCache.listActive().find((g) => g.groupId === msg.groupId)?.groupName;
  if (msg.attachments.length === 0) {
    return groupName ? { ...msg, groupName } : msg;
  }
  log.info(
    {
      sourceMessageId: msg.sourceMessageId,
      groupId: msg.groupId,
      hasText: Boolean(msg.text.trim()),
      attachmentCount: msg.attachments.length,
      mimeTypes: msg.attachments.map((a) => a.mimeType),
    },
    'inbound_attachments_detected',
  );
  const maxBytes = getEnv().MAX_ATTACHMENT_MB * 1024 * 1024;
  const hydrated = await Promise.all(
    msg.attachments.map(async (att) => {
      if (att.buffer && att.buffer.byteLength > 0) return att;
      const urls = [att.mediaUrl, ...(att.fallbackUrls ?? [])].filter(Boolean);
      if (urls.length === 0) return att;
      const fetched = await fetchAttachmentBufferWithRetry(
        urls,
        att.mimeType,
        maxBytes,
        msg.sourceMessageId,
      );
      if (!fetched) return att;
      return { ...att, mimeType: fetched.mimeType, buffer: fetched.buffer };
    }),
  );
  return {
    ...msg,
    ...(groupName ? { groupName } : {}),
    attachments: hydrated,
  };
}

async function wireInbound(params: {
  gateway: IMessagingGateway;
  commandHandler: CommandHandler;
  processor: MessageProcessor;
  groupsCache: MonitoredGroupsCache;
  statusWriter: SystemStatusWriter;
  healthTracker?: AccountHealthTracker;
}): Promise<void> {
  const { gateway, commandHandler, processor, groupsCache, statusWriter, healthTracker } = params;
  gateway.onMessage(async (msg) => {
    if (healthTracker && groupsCache.isMonitored(msg.groupId)) {
      void healthTracker.recordInbound(msg.groupId, msg.timestamp.toISOString());
    }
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
      const enriched = await hydrateInboundAttachments(msg, groupsCache);
      await processor.process(enriched);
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
          return runShipmentsBackup({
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

  let initialHealth: Partial<BotHealth> | undefined;
  try {
    const statusDoc = await db.collection('system_status').doc('zalo_bot').get();
    const rawHealth = statusDoc.exists
      ? (statusDoc.data() as Record<string, unknown> | undefined)?.['health']
      : undefined;
    const parsedHealth = BotHealthSchema.safeParse(rawHealth);
    if (parsedHealth.success) {
      initialHealth = parsedHealth.data;
    }
  } catch (err) {
    log.debug({ err }, 'initial_health_hydrate_skipped');
  }

  let healthClose: (() => Promise<void>) | undefined;
  let cron: CronScheduler | undefined;
  let backupCron: CronScheduler | undefined;
  const healthRef: { current?: AccountHealthTracker } = {};

  const settingsCache = new BotSettingsCache({
    source: createFirestoreBotSettingsSource(db),
    fallbackDefaultReportGroupId: env.DEFAULT_REPORT_GROUP_ID,
    fallbackCronSchedules: parseCronSchedulesEnv(env.CRON_DAILY_REPORT_SCHEDULES),
    onChange: (nextSettings) => {
      if (cron) {
        cron.reschedule(settingsCache.getCronExpressions(), nextSettings.autoReportEnabled);
      }
      if (healthRef.current) {
        void healthRef.current.syncNow();
      }
    },
  });

  const healthTracker = new AccountHealthTracker({
    getDailySendLimit: () => settingsCache.getDailySendLimit(),
    onHealthChange: (health) => statusWriter.syncHealth(health),
    onUpdateGroupLastMessageAt: async (groupId, sentAtIso) => {
      await db
        .collection('monitored_groups')
        .doc(groupId)
        .set({ lastMessageAt: sentAtIso }, { merge: true });
    },
    initialHealth,
  });
  healthRef.current = healthTracker;
  settingsCache.start();

  const outboundCb = new OutboundCircuitBreaker(5, 60_000);
  const sendQueue = new SendQueue({
    minJitterMs: env.ZALO_SEND_MIN_JITTER_MS,
    maxJitterMs: env.ZALO_SEND_MAX_JITTER_MS,
    maxPerMinute: env.ZALO_SEND_MAX_PER_MIN,
    isCircuitOpen: () => outboundCb.isOpen(),
    quotaGuard: healthTracker,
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
    onDeferredProcessed: async () => {
      await statusWriter.heartbeat();
      await statusWriter.syncGeminiQuota();
    },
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
    getDefaultReportGroupId: () => settingsCache.getDefaultReportGroupId(),
  });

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
  const rawRunBackup = factories.createBackupRunner({ db, drive });
  const runBackupAndRecord = async (): Promise<string> => {
    const res = await rawRunBackup();
    const fileName = res?.fileName ?? `backup_${new Date().toISOString().slice(0, 10)}.json.gz`;
    await statusWriter.recordBackupResult({
      at: new Date().toISOString(),
      fileName,
      folderUrl: env.GOOGLE_DRIVE_ROOT_FOLDER_ID
        ? `https://drive.google.com/drive/folders/${env.GOOGLE_DRIVE_ROOT_FOLDER_ID}`
        : null,
    });
    return fileName;
  };

  if (opts.startCron !== false && env.NODE_ENV !== 'test') {
    cron = new CronScheduler({
      schedules: settingsCache.getCronExpressions(),
      timezone: env.TZ,
      onTick: async (firedAt) => {
        log.info({ firedAt: firedAt.toISOString() }, 'cron_daily_excel_tick');
        await commandHandler.runDailyCron(firedAt);
      },
    });
    if (settingsCache.get().autoReportEnabled) {
      cron.start();
    }

    backupCron = new CronScheduler({
      schedules: [env.CRON_BACKUP_SCHEDULE],
      timezone: env.TZ,
      onTick: async (firedAt) => {
        log.info({ firedAt: firedAt.toISOString() }, 'cron_firestore_backup_tick');
        try {
          await runBackupAndRecord();
        } catch (err) {
          log.error({ err }, 'cron_firestore_backup_failed');
        }
      },
    });
    backupCron.start();
  }

  const catalogSync = new ZaloCatalogSyncService({
    gateway,
    store: createFirestoreCatalogStore(db),
    workerVersion: env.WORKER_VERSION,
  });

  const commandListener = new BotCommandListener({
    channel: createFirestoreCommandChannel(db),
    executors: {
      syncGroups: async () => {
        const res = await catalogSync.syncGroups();
        if (res.syncStatus === 'ERROR') {
          throw new Error(res.lastError ?? 'Không thể đồng bộ danh sách nhóm Zalo.');
        }
        return `Đã đồng bộ ${res.totalCount} nhóm Zalo.`;
      },
      syncContacts: async () => {
        const targetIds = groupsCache.listActive().map((g) => g.groupId);
        const defaultGroupId = settingsCache.getDefaultReportGroupId();
        if (defaultGroupId) targetIds.push(defaultGroupId);
        const res = await catalogSync.syncContacts(targetIds);
        if (res.syncStatus === 'ERROR') {
          throw new Error(res.lastError ?? 'Không thể đồng bộ danh sách thành viên.');
        }
        return `Đã tải ${res.totalCount} liên hệ.`;
      },
      sendTestReport: async () => {
        const targetGroupId = settingsCache.getDefaultReportGroupId();
        if (!targetGroupId) {
          throw new Error('Chưa chọn nhóm nhận báo cáo tự động.');
        }
        await commandHandler.sendTestReport(targetGroupId);
        return 'Đã gửi bảng kê thử nghiệm hôm nay.';
      },
      runBackupNow: async () => {
        const fileName = await runBackupAndRecord();
        return `Đã sao lưu dữ liệu: ${fileName}`;
      },
      sendTestTelegram: async () => {
        await emitTelegramAlert(
          `[A1Agent ${env.WORKER_VERSION}] Kiểm tra kết nối Telegram thành công từ Trung tâm Cài đặt (${new Date().toLocaleString('vi-VN', { timeZone: env.TZ })}).`,
        );
        return 'Đã gửi tin nhắn kiểm tra tới Telegram.';
      },
    },
  });

  const broadcastWorker = new BroadcastWorker({
    channel: createFirestoreBroadcastChannel(db),
    groups: groupsCache,
    gateway,
    sendQueue,
    getDefaultReportGroupId: () => settingsCache.getDefaultReportGroupId(),
  });

  const quickReplyWorker = new QuickReplyWorker({
    channel: createFirestoreQuickReplyChannel(db),
    groups: groupsCache,
    gateway,
    sendQueue,
    getDefaultReportGroupId: () => settingsCache.getDefaultReportGroupId(),
  });

  await wireInbound({
    gateway,
    commandHandler,
    processor,
    groupsCache,
    statusWriter,
    healthTracker,
  });
  try {
    await gateway.initialize();
  } catch (err) {
    await healthTracker.recordDisconnect();
    throw err;
  }
  await statusWriter.setOnline();
  await healthTracker.setConnected(true);
  commandListener.start();
  broadcastWorker.start();
  quickReplyWorker.start();
  if (gateway.listJoinedGroups) {
    void catalogSync.syncGroups().catch((err: unknown) => {
      log.warn({ err }, 'initial_zalo_groups_sync_failed');
    });
  }

  const stop = async () => {
    processor.dispose();
    commandListener.stop();
    broadcastWorker.stop();
    quickReplyWorker.stop();
    settingsCache.stop();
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
      processor.dispose();
      commandListener.stop();
      broadcastWorker.stop();
      quickReplyWorker.stop();
      settingsCache.stop();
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
