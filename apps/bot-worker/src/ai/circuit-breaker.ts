import { getEnv } from '../config/env.js';
import { createLogger } from '../ops/logger.js';
import { emitTelegramAlert } from '../ops/telegram-alert.js';

const log = createLogger('gemini-budget-cb');

export type CircuitState = 'CLOSED' | 'OPEN';

export class DailyBudgetCircuitBreaker {
  private calls = 0;
  private tokens = 0;
  private dayKey = '';
  private state: CircuitState = 'CLOSED';
  private warned80 = false;

  constructor(
    private readonly maxCalls = getEnv().GEMINI_MAX_DAILY_CALLS,
    private readonly maxTokens = getEnv().GEMINI_MAX_DAILY_TOKENS,
    private readonly now: () => Date = () => new Date(),
  ) {
    this.rollDay();
  }

  private rollDay(): void {
    const key = this.now().toISOString().slice(0, 10);
    if (key !== this.dayKey) {
      this.dayKey = key;
      this.calls = 0;
      this.tokens = 0;
      this.state = 'CLOSED';
      this.warned80 = false;
    }
  }

  getState(): CircuitState {
    this.rollDay();
    return this.state;
  }

  getUsage(): { calls: number; tokens: number; dayKey: string; state: CircuitState } {
    this.rollDay();
    return {
      calls: this.calls,
      tokens: this.tokens,
      dayKey: this.dayKey,
      state: this.state,
    };
  }

  assertCanCall(): void {
    this.rollDay();
    if (this.state === 'OPEN') {
      throw new DailyBudgetExceededError(
        `Daily Gemini budget exceeded (calls=${this.calls}/${this.maxCalls}, tokens=${this.tokens}/${this.maxTokens})`,
      );
    }
  }

  recordSuccess(usage?: {
    promptTokenCount?: number | undefined;
    candidatesTokenCount?: number | undefined;
    totalTokenCount?: number | undefined;
  }): void {
    this.rollDay();
    this.calls += 1;
    const tokenDelta =
      usage?.totalTokenCount ?? (usage?.promptTokenCount ?? 0) + (usage?.candidatesTokenCount ?? 0);
    this.tokens += tokenDelta;

    const callPct = this.maxCalls > 0 ? this.calls / this.maxCalls : 0;
    const tokenPct = this.maxTokens > 0 ? this.tokens / this.maxTokens : 0;
    const maxPct = Math.max(callPct, tokenPct);
    if (!this.warned80 && maxPct >= 0.8 && maxPct < 1) {
      this.warned80 = true;
      void emitTelegramAlert(
        `A1Agent: Gemini budget 80% — calls=${this.calls}/${this.maxCalls} tokens=${this.tokens}/${this.maxTokens}`,
      );
    }

    if (this.calls >= this.maxCalls || this.tokens >= this.maxTokens) {
      this.state = 'OPEN';
      log.error(
        {
          calls: this.calls,
          tokens: this.tokens,
          maxCalls: this.maxCalls,
          maxTokens: this.maxTokens,
        },
        'gemini_daily_budget_open',
      );
      void emitTelegramAlert(
        `A1Agent: AI_DAILY_BUDGET_EXCEEDED calls=${this.calls} tokens=${this.tokens}`,
      );
    }
  }

  /** Test helper */
  forceOpen(): void {
    this.state = 'OPEN';
  }

  resetForTests(): void {
    this.calls = 0;
    this.tokens = 0;
    this.state = 'CLOSED';
    this.warned80 = false;
    this.dayKey = this.now().toISOString().slice(0, 10);
  }
}

export class DailyBudgetExceededError extends Error {
  readonly code = 'AI_DAILY_BUDGET_EXCEEDED' as const;
  constructor(message: string) {
    super(message);
    this.name = 'DailyBudgetExceededError';
  }
}

let singleton: DailyBudgetCircuitBreaker | undefined;

export function getDailyBudgetCircuitBreaker(): DailyBudgetCircuitBreaker {
  if (!singleton) {
    singleton = new DailyBudgetCircuitBreaker();
  }
  return singleton;
}

export function resetDailyBudgetCircuitBreakerForTests(breaker?: DailyBudgetCircuitBreaker): void {
  singleton = breaker ?? new DailyBudgetCircuitBreaker();
}
