import {
  BotCommandNameEnum,
  BotCommandRequestSchema,
  formatBotCommandErrorVi,
  isInfraBotCommandError,
  type BotCommandName,
  type BotCommandSlot,
} from '@a1agent/shared';
import { createLogger } from './logger.js';
import { emitTelegramAlert } from './telegram-alert.js';

const log = createLogger('bot-command-listener');

export const COMMAND_COOLDOWNS_MS: Record<BotCommandName, number> = {
  syncGroups: 60_000,
  syncContacts: 60_000,
  sendTestReport: 120_000,
  runBackupNow: 300_000,
  sendTestTelegram: 60_000,
};

const COMMAND_NAMES: readonly BotCommandName[] = BotCommandNameEnum.options;

interface SnapshotUnsubscribe {
  (): void;
}

export interface BotCommandChannel {
  onSnapshot(
    onNext: (raw: Record<string, unknown> | null) => void,
    onError?: (err: Error) => void,
  ): SnapshotUnsubscribe;
  writeSlotResult(command: BotCommandName, slot: BotCommandSlot): Promise<void>;
}

interface BotCommandExecutors {
  syncGroups: () => Promise<string>;
  syncContacts: () => Promise<string>;
  sendTestReport: () => Promise<string>;
  runBackupNow: () => Promise<string>;
  sendTestTelegram: () => Promise<string>;
}

export interface BotCommandListenerDeps {
  channel: BotCommandChannel;
  executors: BotCommandExecutors;
  cooldownsMs?: Partial<Record<BotCommandName, number>>;
  now?: () => Date;
}

/**
 * CR-03: Listens to single doc `system_status/bot_commands` and executes admin commands
 * with strict server-side cooldowns (Spark 0đ — no Cloud Functions, no public HTTP port).
 */
export class BotCommandListener {
  private unsub: SnapshotUnsubscribe | undefined;
  private readonly lastRunAtMs = new Map<BotCommandName, number>();
  private readonly handledRequestedAt = new Map<BotCommandName, string>();
  private readonly running = new Set<BotCommandName>();

  constructor(private readonly deps: BotCommandListenerDeps) {}

  private now(): Date {
    return (this.deps.now ?? (() => new Date()))();
  }

  private cooldownMs(cmd: BotCommandName): number {
    return this.deps.cooldownsMs?.[cmd] ?? COMMAND_COOLDOWNS_MS[cmd];
  }

  start(): void {
    this.stop();
    this.unsub = this.deps.channel.onSnapshot(
      (raw) => {
        if (!raw) return;
        void this.handleSnapshot(raw).catch((err: unknown) => {
          log.error({ err }, 'bot_command_snapshot_failed');
        });
      },
      (err) => log.error({ err }, 'bot_command_snapshot_error'),
    );
  }

  stop(): void {
    this.unsub?.();
    this.unsub = undefined;
  }

  async handleSnapshot(raw: Record<string, unknown>): Promise<void> {
    const parsed = BotCommandRequestSchema.safeParse(raw);
    if (!parsed.success) {
      log.warn({ issues: parsed.error.issues }, 'bot_command_doc_invalid');
      return;
    }
    const data = parsed.data;
    for (const cmd of COMMAND_NAMES) {
      const slot = data[cmd];
      if (!slot || !slot.requestedAt) continue;
      if (this.shouldSkip(cmd, slot)) continue;
      await this.executeSlot(cmd, slot);
    }
  }

  private shouldSkip(cmd: BotCommandName, slot: BotCommandSlot): boolean {
    if (!slot.requestedAt) return true;
    if (this.running.has(cmd)) return true;
    if (this.handledRequestedAt.get(cmd) === slot.requestedAt) return true;
    if (slot.lastHandledAt && slot.lastHandledAt >= slot.requestedAt) {
      this.handledRequestedAt.set(cmd, slot.requestedAt);
      return true;
    }
    return false;
  }

  private async executeSlot(cmd: BotCommandName, slot: BotCommandSlot): Promise<void> {
    const requestedAt = slot.requestedAt!;
    const nowDate = this.now();
    const nowMs = nowDate.getTime();
    const nowIso = nowDate.toISOString();

    const lastRun = this.lastRunAtMs.get(cmd);
    const cooldown = this.cooldownMs(cmd);
    if (lastRun !== undefined && nowMs - lastRun < cooldown) {
      const waitSec = Math.max(1, Math.ceil((cooldown - (nowMs - lastRun)) / 1000));
      this.handledRequestedAt.set(cmd, requestedAt);
      await this.deps.channel.writeSlotResult(cmd, {
        requestedAt,
        requestedBy: slot.requestedBy ?? null,
        lastHandledAt: nowIso,
        lastResult: 'COOLDOWN',
        lastMessage: null,
        lastError: `Vui lòng chờ thêm ${waitSec} giây trước khi thao tác lại.`,
      });
      log.info({ cmd, waitSec }, 'bot_command_cooldown');
      return;
    }

    this.running.add(cmd);
    this.handledRequestedAt.set(cmd, requestedAt);
    try {
      const message = await this.deps.executors[cmd]();
      this.lastRunAtMs.set(cmd, this.now().getTime());
      await this.deps.channel.writeSlotResult(cmd, {
        requestedAt,
        requestedBy: slot.requestedBy ?? null,
        lastHandledAt: this.now().toISOString(),
        lastResult: 'OK',
        lastMessage: message,
        lastError: null,
      });
      log.info({ cmd, requestedBy: slot.requestedBy, message }, 'bot_command_executed_ok');
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      log.error({ cmd, err }, 'bot_command_execution_failed');
      if (isInfraBotCommandError(errorMsg)) {
        await emitTelegramAlert(
          `A1Agent: Lỗi hạ tầng khi chạy lệnh "${cmd}" — ${errorMsg.slice(0, 260)}`,
        );
      }
      const friendlyError = formatBotCommandErrorVi(errorMsg);
      await this.deps.channel.writeSlotResult(cmd, {
        requestedAt,
        requestedBy: slot.requestedBy ?? null,
        lastHandledAt: this.now().toISOString(),
        lastResult: 'ERROR',
        lastMessage: null,
        lastError: friendlyError.slice(0, 500),
      });
    } finally {
      this.running.delete(cmd);
    }
  }
}

export function createFirestoreCommandChannel(db: {
  collection: (name: string) => {
    doc: (id: string) => {
      onSnapshot?: (
        onNext: (snap: {
          exists: boolean;
          data: () => Record<string, unknown> | undefined;
        }) => void,
        onError?: (err: Error) => void,
      ) => SnapshotUnsubscribe;
      set: (data: Record<string, unknown>, opts?: { merge?: boolean }) => Promise<unknown>;
    };
  };
}): BotCommandChannel {
  const ref = db.collection('system_status').doc('bot_commands');
  return {
    onSnapshot(onNext, onError) {
      if (typeof ref.onSnapshot !== 'function') {
        return () => undefined;
      }
      return ref.onSnapshot((snap) => {
        onNext(snap.exists ? (snap.data() ?? null) : null);
      }, onError);
    },
    async writeSlotResult(command: BotCommandName, slot: BotCommandSlot): Promise<void> {
      await ref.set({ [command]: slot }, { merge: true });
    },
  };
}
