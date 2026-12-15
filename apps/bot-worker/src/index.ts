import { DEFAULT_LSS_TEMPLATES } from '@a1agent/shared';
import { createGeminiClient } from './ai/gemini-client.js';
import { createGeminiQueue } from './ai/gemini-queue.js';
import { getDailyBudgetCircuitBreaker } from './ai/circuit-breaker.js';
import { loadEnv, getEnv } from './config/env.js';
import { MessageTemplatesCache } from './db/message-templates-cache.js';
import { MonitoredGroupsCache } from './db/monitored-groups-cache.js';
import { MemoryShipmentRepository } from './db/memory-shipment-repository.js';
import { createSystemStatusWriter } from './db/system-status-writer.js';
import { alertProcessCrash, installTelegramAlertTransport } from './ops/alertService.js';
import { installGracefulShutdown, installProcessFaultAlerts } from './ops/graceful-shutdown.js';
import { startHealthServer } from './ops/healthServer.js';
import { createLogger } from './ops/logger.js';
import { MessageProcessor } from './pipeline/messageProcessor.js';
import { getWorkerMetrics } from './pipeline/metrics.js';
import { MockDriveVault } from './storage/driveVault.js';
import { MockMessagingGateway } from './zalo/mock-gateway.js';
import { type IMessagingGateway } from './zalo/types.js';

const log = createLogger('bot-worker');

export interface BootstrapOptions {
  gateway?: IMessagingGateway;
  /** When false, skip binding health server (tests). */
  startHealth?: boolean;
}

/**
 * Sprint 2 entrypoint — Zalo gateway, Firestore/Drive wiring, health & alerts.
 */
export async function bootstrapBotWorker(opts: BootstrapOptions = {}): Promise<{
  gateway: IMessagingGateway;
  stop: () => Promise<void>;
}> {
  const env = loadEnv();
  installTelegramAlertTransport();
  installProcessFaultAlerts(alertProcessCrash);

  const statusWriter = createSystemStatusWriter();
  const groupsCache = new MonitoredGroupsCache();
  const templatesCache = new MessageTemplatesCache();
  templatesCache.seed(DEFAULT_LSS_TEMPLATES);

  const gateway = opts.gateway ?? new MockMessagingGateway();
  const repo = new MemoryShipmentRepository();
  const drive = new MockDriveVault();
  const gemini = createGeminiQueue(createGeminiClient());
  const processor = new MessageProcessor({
    gemini,
    repo,
    drive,
    getTemplates: () => templatesCache.list(),
    memoryRepo: repo,
  });

  const startedAt = Date.now();
  let healthClose: (() => Promise<void>) | undefined;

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
          depth: 0,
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
      };
    });
    healthClose = handle.close;
  }

  gateway.onMessage(async (msg) => {
    if (!groupsCache.isMonitored(msg.groupId) && groupsCache.size() > 0) {
      getWorkerMetrics().inc('messages_ignored_total');
      return;
    }
    try {
      await processor.process(msg);
      await statusWriter.heartbeat();
      await statusWriter.syncGeminiQuota();
      const usage = getDailyBudgetCircuitBreaker().getUsage();
      void usage;
    } catch (err) {
      log.error(
        { err, groupId: msg.groupId, sourceMessageId: msg.sourceMessageId },
        'inbound_message_failed',
      );
    }
  });

  await gateway.initialize();
  await statusWriter.setOnline();

  const stop = async () => {
    await gateway.disconnect();
    await statusWriter.writeShutdownAudit('worker_shutdown');
    await healthClose?.();
  };

  installGracefulShutdown({
    stopAccepting: async () => {
      log.info('stop_accepting_inbound');
    },
    drainQueues: async () => {
      // Mock/prod SendQueue drain happens inside gateway.disconnect
    },
    writeAudit: async () => statusWriter.writeShutdownAudit('graceful_shutdown'),
    disconnectGateway: async () => gateway.disconnect(),
    closeHealth: async () => healthClose?.(),
  });

  log.info(
    {
      nodeEnv: env.NODE_ENV,
      workerVersion: env.WORKER_VERSION,
      geminiModels: {
        fast: env.GEMINI_MODEL_FAST,
        vision: env.GEMINI_MODEL_VISION,
        fallback: env.GEMINI_MODEL_FALLBACK,
      },
      rpm: env.GEMINI_RPM_LIMIT,
      billingTier: env.GEMINI_BILLING_TIER,
    },
    'a1agent_sprint2_bot_worker_ready',
  );

  return { gateway, stop };
}

if (process.env['VITEST'] !== 'true' && process.argv[1]?.includes('index')) {
  void bootstrapBotWorker().catch(async (err: unknown) => {
    const logger = createLogger('bot-worker');
    logger.error({ err }, 'bootstrap_failed');
    await alertProcessCrash(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}

export { getEnv };
