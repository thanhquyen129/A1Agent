import cron, { type ScheduledTask } from 'node-cron';
import { createLogger } from '../ops/logger.js';

const log = createLogger('cron-scheduler');

interface CronSchedulerOptions {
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
  private schedules: string[];

  constructor(private readonly opts: CronSchedulerOptions) {
    this.schedules = [...opts.schedules];
  }

  start(): void {
    this.stop();
    const tz = this.opts.timezone ?? 'Asia/Ho_Chi_Minh';
    for (const expr of this.schedules) {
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

  /** CR-03: dynamically update cron schedules without restarting PM2. */
  reschedule(nextSchedules: string[], enabled: boolean): void {
    this.schedules = [...nextSchedules];
    this.stop();
    if (!enabled || this.schedules.length === 0) {
      log.info({ enabled, count: this.schedules.length }, 'cron_scheduler_paused');
      return;
    }
    this.start();
  }

  getActiveCount(): number {
    return this.tasks.length;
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
