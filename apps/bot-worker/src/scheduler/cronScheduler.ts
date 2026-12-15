import cron, { type ScheduledTask } from 'node-cron';
import { createLogger } from '../ops/logger.js';

const log = createLogger('cron-scheduler');

export interface CronSchedulerOptions {
  /** Cron expressions, default 18:00 and 22:00 Asia/Ho_Chi_Minh. */
  schedules: string[];
  timezone?: string;
  onTick: (firedAt: Date) => Promise<void>;
}

/**
 * Daily Excel auto-send scheduler (node-cron, Asia/Ho_Chi_Minh).
 */
export class CronScheduler {
  private tasks: ScheduledTask[] = [];

  constructor(private readonly opts: CronSchedulerOptions) {}

  start(): void {
    this.stop();
    const tz = this.opts.timezone ?? 'Asia/Ho_Chi_Minh';
    for (const expr of this.opts.schedules) {
      if (!cron.validate(expr)) {
        log.error({ expr }, 'invalid_cron_expression');
        throw new Error(`Invalid cron expression: ${expr}`);
      }
      const task = cron.schedule(
        expr,
        () => {
          void this.opts.onTick(new Date()).catch((err: unknown) => {
            log.error({ err, expr }, 'cron_tick_failed');
          });
        },
        { timezone: tz },
      );
      this.tasks.push(task);
      log.info({ expr, timezone: tz }, 'cron_schedule_registered');
    }
  }

  stop(): void {
    for (const t of this.tasks) {
      t.stop();
    }
    this.tasks = [];
  }

  /** Test helper — invoke tick once without waiting for cron. */
  async fireNow(now = new Date()): Promise<void> {
    await this.opts.onTick(now);
  }
}

export function parseCronSchedulesEnv(raw: string | undefined): string[] {
  if (!raw || raw.trim().length === 0) {
    return ['0 18 * * *', '0 22 * * *'];
  }
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}
