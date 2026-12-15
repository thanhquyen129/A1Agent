import { describe, expect, it } from 'vitest';

import { demoShipments } from './demoStore.js';
import { computeKpiTotals, updateShipment } from './shipmentService.js';

describe('shipmentService (demo)', () => {
  it('computeKpiTotals skips cancelled', () => {
    const totals = computeKpiTotals(demoShipments);
    expect(totals.shipmentCount).toBe(demoShipments.filter((s) => s.status !== 'CANCELLED').length);
    expect(totals.totalPieces).toBeGreaterThan(0);
  });

  it('computeKpiTotals warning count includes NEEDS_CHECK and UPDATED', () => {
    const totals = computeKpiTotals(demoShipments);
    const expected = demoShipments.filter(
      (s) => s.status === 'NEEDS_CHECK' || s.status === 'UPDATED',
    ).length;
    expect(totals.needsCheckCount).toBe(expected);
    expect(totals.needsCheckCount).toBeGreaterThan(0);
  });

  it('updateShipment sets OK when markReviewed', async () => {
    const target = demoShipments.find((s) => s.status === 'NEEDS_CHECK');
    expect(target).toBeDefined();
    if (!target) return;
    const updated = await updateShipment(target, {
      pieces: target.pieces,
      weightKg: target.weightKg,
      securityFeeVnd: target.securityFeeVnd,
      notes: 'Đã đối chiếu',
      status: target.status,
      markReviewed: true,
      actorEmail: 'demo@lsslogistics.vn',
    });
    expect(updated.status).toBe('OK');
    expect(updated.checkReasons).toEqual([]);
  });
});
