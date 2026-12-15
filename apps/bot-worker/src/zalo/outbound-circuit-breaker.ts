import { createLogger } from '../ops/logger.js';
import { emitTelegramAlert } from '../ops/telegram-alert.js';

const log = createLogger('zalo-outbound-cb');

export type OutboundCircuitState = 'CLOSED' | 'OPEN';

/**
 * Opens after 3 consecutive Zalo send/API failures within 60s → read-only ingest.
 */
export class OutboundCircuitBreaker {
  private failures: number[] = [];
  private state: OutboundCircuitState = 'CLOSED';

  constructor(
    private readonly threshold = 3,
    private readonly windowMs = 60_000,
    private readonly now: () => number = () => Date.now(),
  ) {}

  getState(): OutboundCircuitState {
    this.prune();
    return this.state;
  }

  isOpen(): boolean {
    return this.getState() === 'OPEN';
  }

  recordSuccess(): void {
    this.failures = [];
    if (this.state === 'OPEN') {
      this.state = 'CLOSED';
      log.info('zalo_outbound_circuit_closed');
    }
  }

  recordFailure(reason: string): void {
    const t = this.now();
    this.failures.push(t);
    this.prune();
    if (this.failures.length >= this.threshold) {
      if (this.state !== 'OPEN') {
        this.state = 'OPEN';
        log.error({ reason, failures: this.failures.length }, 'zalo_outbound_circuit_open');
        void emitTelegramAlert(
          `A1Agent: Zalo CIRCUIT_OPEN — ${this.failures.length} failures/60s. Reason: ${reason}. Outbound paused (read-only).`,
        );
      }
    }
  }

  forceOpen(): void {
    this.state = 'OPEN';
  }

  resetForTests(): void {
    this.failures = [];
    this.state = 'CLOSED';
  }

  private prune(): void {
    const cutoff = this.now() - this.windowMs;
    this.failures = this.failures.filter((t) => t >= cutoff);
    if (this.state === 'OPEN' && this.failures.length < this.threshold) {
      // Stay open until explicit success/reset — anti-flap.
    }
  }
}
