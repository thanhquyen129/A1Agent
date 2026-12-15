/**
 * Narrow Firestore surface for DI — unit-testable without Admin SDK.
 */
export interface FirestoreDocSnap {
  exists: boolean;
  id: string;
  data: () => Record<string, unknown> | undefined;
}

export interface FirestoreTx {
  get(collection: string, id: string): Promise<FirestoreDocSnap>;
  set(collection: string, id: string, data: Record<string, unknown>): void;
}

export interface IFirestoreAdapter {
  getDoc(collection: string, id: string): Promise<FirestoreDocSnap>;
  setDoc(collection: string, id: string, data: Record<string, unknown>): Promise<void>;
  query(
    collection: string,
    filters: Array<{ field: string; op: '==' | '>=' | '<='; value: string }>,
    limit: number,
  ): Promise<FirestoreDocSnap[]>;
  runTransaction<T>(fn: (tx: FirestoreTx) => Promise<T>): Promise<T>;
}

/** In-memory Firestore stand-in for repository unit tests. */
export class MemoryFirestoreAdapter implements IFirestoreAdapter {
  readonly store = new Map<string, Record<string, unknown>>();

  private key(collection: string, id: string): string {
    return `${collection}/${id}`;
  }

  async getDoc(collection: string, id: string): Promise<FirestoreDocSnap> {
    const k = this.key(collection, id);
    const data = this.store.get(k);
    return {
      exists: data !== undefined,
      id,
      data: () => (data ? { ...data } : undefined),
    };
  }

  async setDoc(collection: string, id: string, data: Record<string, unknown>): Promise<void> {
    this.store.set(this.key(collection, id), { ...data });
  }

  async query(
    collection: string,
    filters: Array<{ field: string; op: '==' | '>=' | '<='; value: string }>,
    limit: number,
  ): Promise<FirestoreDocSnap[]> {
    const prefix = `${collection}/`;
    const out: FirestoreDocSnap[] = [];
    for (const [k, data] of this.store.entries()) {
      if (!k.startsWith(prefix)) continue;
      const id = k.slice(prefix.length);
      let ok = true;
      for (const f of filters) {
        const v = data[f.field];
        const s = v === undefined || v === null ? '' : String(v);
        if (f.op === '==' && s !== f.value) ok = false;
        if (f.op === '>=' && s < f.value) ok = false;
        if (f.op === '<=' && s > f.value) ok = false;
      }
      if (ok) {
        out.push({
          exists: true,
          id,
          data: () => ({ ...data }),
        });
      }
      if (out.length >= limit) break;
    }
    return out;
  }

  async runTransaction<T>(fn: (tx: FirestoreTx) => Promise<T>): Promise<T> {
    const pending = new Map<string, Record<string, unknown>>();
    const tx: FirestoreTx = {
      get: async (collection, id) => {
        const k = this.key(collection, id);
        if (pending.has(k)) {
          const data = pending.get(k)!;
          return { exists: true, id, data: () => ({ ...data }) };
        }
        return this.getDoc(collection, id);
      },
      set: (collection, id, data) => {
        pending.set(this.key(collection, id), { ...data });
      },
    };
    const result = await fn(tx);
    for (const [k, data] of pending) {
      this.store.set(k, data);
    }
    return result;
  }
}
