import { type Firestore, type Query, type DocumentData } from 'firebase-admin/firestore';
import {
  type FirestoreDocSnap,
  type FirestoreTx,
  type IFirestoreAdapter,
} from './firestore-adapter.js';

function toSnap(id: string, exists: boolean, data: DocumentData | undefined): FirestoreDocSnap {
  return {
    exists,
    id,
    data: () => (data ? ({ ...data } as Record<string, unknown>) : undefined),
  };
}

/**
 * Production IFirestoreAdapter backed by firebase-admin Firestore.
 */
export class AdminFirestoreAdapter implements IFirestoreAdapter {
  constructor(private readonly db: Firestore) {}

  async getDoc(collection: string, id: string): Promise<FirestoreDocSnap> {
    const snap = await this.db.collection(collection).doc(id).get();
    return toSnap(snap.id, snap.exists, snap.data());
  }

  async setDoc(collection: string, id: string, data: Record<string, unknown>): Promise<void> {
    await this.db.collection(collection).doc(id).set(data);
  }

  async query(
    collection: string,
    filters: Array<{ field: string; op: '==' | '>=' | '<='; value: string }>,
    limit: number,
  ): Promise<FirestoreDocSnap[]> {
    let q: Query = this.db.collection(collection);
    for (const f of filters) {
      q = q.where(f.field, f.op, f.value);
    }
    const snap = await q.limit(limit).get();
    return snap.docs.map((d) => toSnap(d.id, d.exists, d.data()));
  }

  async runTransaction<T>(fn: (tx: FirestoreTx) => Promise<T>): Promise<T> {
    return this.db.runTransaction(async (transaction) => {
      const tx: FirestoreTx = {
        get: async (collection, id) => {
          const ref = this.db.collection(collection).doc(id);
          const snap = await transaction.get(ref);
          return toSnap(snap.id, snap.exists, snap.data());
        },
        set: (collection, id, data) => {
          const ref = this.db.collection(collection).doc(id);
          transaction.set(ref, data);
        },
      };
      return fn(tx);
    });
  }
}
