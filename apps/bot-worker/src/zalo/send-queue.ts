import { createLogger } from '../ops/logger.js';
import { type DailyQuotaGuard, type OutboundPriority } from './account-health-tracker.js';

const log = createLogger('zalo-send-queue');

type SendJob = () => Promise<string>;

export interface SendEnqueueOptions {
  minJitterMs?: number;
  maxJitterMs?: number;
  priority?: OutboundPriority;
}

interface SendQueueOptions {
  minJitterMs: number;
  maxJitterMs: number;
  maxPerMinute: number;
  isCircuitOpen: () => boolean;
  quotaGuard?: DailyQuotaGuard;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}

export class SendQueue {
  private readonly queue: Array<{
    job: SendJob;
    options: SendEnqueueOptions;
    resolve: (id: string) => void;
    reject: (err: unknown) => void;
  }> = [];
  private running = false;
  private readonly sendTimestamps: number[] = [];
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly now: () => number;

  constructor(private readonly opts: SendQueueOptions) {
    this.sleep = opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
    this.now = opts.now ?? (() => Date.now());
  }

  depth(): number {
    return this.queue.length;
  }

  async enqueue(job: SendJob, options: SendEnqueueOptions = {}): Promise<string> {
    if (this.opts.isCircuitOpen()) {
      throw new Error('ZALO_SEND_CIRCUIT_OPEN');
    }
    if (this.opts.quotaGuard) {
      const check = this.opts.quotaGuard.canSend(
        options.priority ? { priority: options.priority } : undefined,
      );
      if (!check.allowed) {
        throw new Error(check.reason ?? 'ZALO_DAILY_QUOTA_EXCEEDED');
      }
    }
    return new Promise<string>((resolve, reject) => {
      this.queue.push({ job, options, resolve, reject });
      void this.pump();
    });
  }

  async drain(timeoutMs = 15_000): Promise<void> {
    const deadline = this.now() + timeoutMs;
    while ((this.queue.length > 0 || this.running) && this.now() < deadline) {
      await this.sleep(50);
    }
  }

  private async pump(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      while (this.queue.length > 0) {
        if (this.opts.isCircuitOpen()) {
          const remaining = this.queue.splice(0);
          for (const item of remaining) {
            item.reject(new Error('ZALO_SEND_CIRCUIT_OPEN'));
          }
          break;
        }
        const next = this.queue.shift();
        if (!next) break;
        if (this.opts.quotaGuard) {
          const check = this.opts.quotaGuard.canSend(
            next.options.priority ? { priority: next.options.priority } : undefined,
          );
          if (!check.allowed) {
            next.reject(new Error(check.reason ?? 'ZALO_DAILY_QUOTA_EXCEEDED'));
            continue;
          }
        }
        await this.waitForRateLimit();
        const minJitter = next.options.minJitterMs ?? this.opts.minJitterMs;
        const maxJitter = Math.max(minJitter, next.options.maxJitterMs ?? this.opts.maxJitterMs);
        const jitter = minJitter + Math.floor(Math.random() * (maxJitter - minJitter + 1));
        await this.sleep(jitter);
        try {
          const id = await next.job();
          this.sendTimestamps.push(this.now());
          await this.opts.quotaGuard?.recordSuccess();
          next.resolve(id);
        } catch (err) {
          log.error({ err }, 'zalo_send_job_failed');
          await this.opts.quotaGuard?.recordFailure();
          next.reject(err);
        }
      }
    } finally {
      this.running = false;
    }
  }

  private async waitForRateLimit(): Promise<void> {
    const windowMs = 60_000;
    for (;;) {
      const cutoff = this.now() - windowMs;
      while (this.sendTimestamps.length > 0 && (this.sendTimestamps[0] ?? 0) < cutoff) {
        this.sendTimestamps.shift();
      }
      if (this.sendTimestamps.length < this.opts.maxPerMinute) {
        return;
      }
      const oldest = this.sendTimestamps[0] ?? this.now();
      const wait = Math.max(10, oldest + windowMs - this.now());
      await this.sleep(wait);
    }
  }
}
