import { describe, expect, it } from 'vitest';
import { getWorkerMetrics, resetWorkerMetricsForTests, WorkerMetrics } from './metrics.js';

describe('WorkerMetrics', () => {
  it('increments and snapshots', () => {
    resetWorkerMetricsForTests();
    const m = getWorkerMetrics();
    m.inc('messages_received_total', 2);
    m.inc('regex_parse_hit_total');
    expect(m.snapshot().messages_received_total).toBe(2);
    expect(m.snapshot().regex_parse_hit_total).toBe(1);
    m.resetForTests();
    expect(m.snapshot().messages_received_total).toBe(0);
    const fresh = new WorkerMetrics();
    expect(fresh.snapshot().gemini_api_hit_total).toBe(0);
  });
});
