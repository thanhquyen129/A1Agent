import { BotRuntimeSettingsSchema, hhmmToCronExpr, type BotRuntimeSettings } from '@a1agent/shared';
import { createLogger } from '../ops/logger.js';

const log = createLogger('bot-settings-cache');

interface SnapshotUnsubscribe {
  (): void;
}

export interface BotSettingsSnapshotSource {
  onSnapshot(
    onNext: (raw: Record<string, unknown> | null) => void,
    onError?: (err: Error) => void,
  ): SnapshotUnsubscribe;
}

/** Extract `HH:mm` values from 5-field daily cron expressions (`0 18 * * *` -> `18:00`). */
export function cronExprsToHhmmList(exprs: string[]): string[] {
  const out: string[] = [];
  for (const expr of exprs) {
    const parts = expr.trim().split(/\s+/);
    if (parts.length !== 5) continue;
    const min = Number.parseInt(parts[0] ?? '', 10);
    const hour = Number.parseInt(parts[1] ?? '', 10);
    if (
      Number.isInteger(min) &&
      Number.isInteger(hour) &&
      min >= 0 &&
      min <= 59 &&
      hour >= 0 &&
      hour <= 23
    ) {
      out.push(`${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}`);
    }
  }
  return out.length > 0 ? out.slice(0, 3) : ['18:00', '22:00'];
}

export interface BotSettingsCacheOptions {
  source?: BotSettingsSnapshotSource;
  fallbackDefaultReportGroupId?: string | undefined;
  fallbackCronSchedules?: string[];
  onChange?: (settings: BotRuntimeSettings) => void;
}

/**
 * Live cache of `system_config/bot_settings` with .env fallback & dynamic CronScheduler sync.
 */
export class BotSettingsCache {
  private current: BotRuntimeSettings;
  private unsub: SnapshotUnsubscribe | undefined;

  constructor(private readonly opts: BotSettingsCacheOptions = {}) {
    const fallbackSchedules = cronExprsToHhmmList(opts.fallbackCronSchedules ?? []);
    this.current = BotRuntimeSettingsSchema.parse({
      defaultReportGroupId: opts.fallbackDefaultReportGroupId || null,
      defaultReportGroupName: null,
      autoReportEnabled: true,
      reportSchedules: fallbackSchedules,
    });
  }

  start(): void {
    if (!this.opts.source) return;
    this.unsub = this.opts.source.onSnapshot(
      (raw) => {
        if (!raw) {
          log.info('bot_settings_doc_missing_using_fallback');
          return;
        }
        const parsed = BotRuntimeSettingsSchema.safeParse(raw);
        if (!parsed.success) {
          log.warn({ issues: parsed.error.issues }, 'bot_settings_invalid_ignored');
          return;
        }
        this.current = parsed.data;
        log.info(
          {
            autoReportEnabled: this.current.autoReportEnabled,
            schedules: this.current.reportSchedules,
            hasDefaultReportGroup: Boolean(this.current.defaultReportGroupId),
          },
          'bot_settings_synced',
        );
        this.opts.onChange?.(this.get());
      },
      (err) => log.error({ err }, 'bot_settings_snapshot_error'),
    );
  }

  stop(): void {
    this.unsub?.();
    this.unsub = undefined;
  }

  get(): BotRuntimeSettings {
    return {
      ...this.current,
      reportSchedules: [...this.current.reportSchedules],
      ...(this.current.quickReplyTemplates
        ? { quickReplyTemplates: this.current.quickReplyTemplates.map((t) => ({ ...t })) }
        : {}),
    };
  }

  getDefaultReportGroupId(): string | undefined {
    return this.current.defaultReportGroupId || undefined;
  }

  getDailySendLimit(): number {
    return this.current.dailySendLimit ?? 150;
  }

  getCronExpressions(): string[] {
    return this.current.reportSchedules.map(hhmmToCronExpr);
  }
}

export function createFirestoreBotSettingsSource(db: {
  collection: (name: string) => {
    doc: (id: string) => {
      onSnapshot?: (
        onNext: (snap: {
          exists: boolean;
          data: () => Record<string, unknown> | undefined;
        }) => void,
        onError?: (err: Error) => void,
      ) => SnapshotUnsubscribe;
    };
  };
}): BotSettingsSnapshotSource {
  return {
    onSnapshot(onNext, onError) {
      const ref = db.collection('system_config').doc('bot_settings');
      if (typeof ref.onSnapshot !== 'function') {
        return () => undefined;
      }
      return ref.onSnapshot((snap) => {
        onNext(snap.exists ? (snap.data() ?? null) : null);
      }, onError);
    },
  };
}
