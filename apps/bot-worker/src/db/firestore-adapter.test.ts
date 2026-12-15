import { describe, expect, it } from 'vitest';
import { MemoryFirestoreAdapter } from './firestore-adapter.js';

describe('MemoryFirestoreAdapter', () => {
  it('supports get/set/query and transactional pending reads', async () => {
    const db = new MemoryFirestoreAdapter();
    await db.setDoc('shipments', 'a', { groupId: 'g1', flightDate: '2026-12-10', awb: '1' });
    await db.setDoc('shipments', 'b', { groupId: 'g1', flightDate: '2026-12-12', awb: '2' });
    await db.setDoc('other', 'x', { groupId: 'g1' });

    const hit = await db.query(
      'shipments',
      [
        { field: 'groupId', op: '==', value: 'g1' },
        { field: 'flightDate', op: '>=', value: '2026-12-11' },
      ],
      10,
    );
    expect(hit.map((d) => d.id)).toEqual(['b']);

    const missField = await db.query('shipments', [{ field: 'missing', op: '==', value: 'z' }], 10);
    expect(missField).toHaveLength(0);

    await db.runTransaction(async (tx) => {
      tx.set('shipments', 'c', { groupId: 'g1', flightDate: '2026-12-13' });
      const pending = await tx.get('shipments', 'c');
      expect(pending.exists).toBe(true);
      const prior = await tx.get('shipments', 'a');
      expect(prior.exists).toBe(true);
    });
    expect((await db.getDoc('shipments', 'c')).exists).toBe(true);

    const limited = await db.query('shipments', [{ field: 'groupId', op: '==', value: 'g1' }], 1);
    expect(limited).toHaveLength(1);

    const ranged = await db.query(
      'shipments',
      [
        { field: 'flightDate', op: '>=', value: '2026-12-10' },
        { field: 'flightDate', op: '<=', value: '2026-12-11' },
      ],
      10,
    );
    expect(
      ranged.every((d) => {
        const fd = String(d.data()?.['flightDate'] ?? '');
        return fd >= '2026-12-10' && fd <= '2026-12-11';
      }),
    ).toBe(true);
  });
});
