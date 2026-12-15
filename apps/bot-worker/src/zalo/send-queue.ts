import { createLogger } from '../ops/logger.js';

const log = createLogger('zalo-send-queue');

export type SendJob = () => Promise<string>;

export interface SendQueueOptions {
  minJitterMs: number;
  maxJitterMs: number;
  maxPerMinute: number;
  isCircuitOpen: () => boolean;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}

export class SendQueue {
  private readonly queue: Array<{
    job: SendJob;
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

  async enqueue(job: SendJob): Promise<string> {
    if (this.opts.isCircuitOpen()) {
      throw new Error('ZALO_SEND_CIRCUIT_OPEN');
    }
    return new Promise<string>((resolve, reject) => {
      this.queue.push({ job, resolve, reject });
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
        await this.waitForRateLimit();
        const jitter =
          this.opts.minJitterMs +
          Math.floor(Math.random() * (this.opts.maxJitterMs - this.opts.minJitterMs + 1));
        await this.sleep(jitter);
        const next = this.queue.shift();
        if (!next) break;
        try {
          const id = await next.job();
          this.sendTimestamps.push(this.now());
          next.resolve(id);
        } catch (err) {
          log.error({ err }, 'zalo_send_job_failed');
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
