import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { resetAlertSinkForTests, setAlertSinkForTests } from '../ops/telegram-alert.js';
import { OutboundCircuitBreaker } from './outbound-circuit-breaker.js';

describe('OutboundCircuitBreaker', () => {
  beforeEach(() => {
    setAlertSinkForTests(async () => undefined);
  });
  afterEach(() => {
    resetAlertSinkForTests();
  });

  it('opens after 3 failures in 60s', () => {
    const t = 1_000;
    const cb = new OutboundCircuitBreaker(3, 60_000, () => t);
    cb.recordFailure('e1');
    cb.recordFailure('e2');
    expect(cb.isOpen()).toBe(false);
    cb.recordFailure('e3');
    expect(cb.isOpen()).toBe(true);
    cb.recordSuccess();
    expect(cb.isOpen()).toBe(false);
  });

  it('forceOpen helper', () => {
    const cb = new OutboundCircuitBreaker();
    cb.forceOpen();
    expect(cb.getState()).toBe('OPEN');
    cb.resetForTests();
    expect(cb.getState()).toBe('CLOSED');
    vi.useFakeTimers();
    vi.useRealTimers();
  });
});
