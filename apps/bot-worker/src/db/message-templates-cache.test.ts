import { DEFAULT_LSS_TEMPLATES, type MessageTemplate } from '@a1agent/shared';
import { describe, expect, it, vi } from 'vitest';
import {
  createFirestoreTemplatesSource,
  MessageTemplatesCache,
  type TemplatesSnapshotSource,
} from './message-templates-cache.js';

describe('MessageTemplatesCache (CR-01)', () => {
  it('seeds defaults when collection empty and syncs snapshot', async () => {
    let store: MessageTemplate[] = [];
    const source: TemplatesSnapshotSource = {
      listOnce: async () => store,
      seedDefaults: async (t) => {
        store = [...t];
      },
      onSnapshot: (onNext) => {
        onNext(store);
        return () => undefined;
      },
    };
    const cache = new MessageTemplatesCache(source);
    await cache.start();
    expect(cache.list().length).toBe(DEFAULT_LSS_TEMPLATES.length);
    store = [
      {
        ...DEFAULT_LSS_TEMPLATES[0]!,
        name: 'Custom',
        enabled: true,
      },
    ];
    cache.seed(store);
    expect(cache.list()[0]?.name).toBe('Custom');
    expect(cache.listAll()).toHaveLength(1);
    cache.stop();
  });

  it('uses existing templates and falls back to defaults on empty snapshot', async () => {
    const existing = [{ ...DEFAULT_LSS_TEMPLATES[0]!, enabled: false }];
    let snapCb: ((t: MessageTemplate[]) => void) | undefined;
    let errCb: ((e: Error) => void) | undefined;
    const source: TemplatesSnapshotSource = {
      listOnce: async () => existing,
      seedDefaults: async () => {
        throw new Error('should not seed');
      },
      onSnapshot: (onNext, onError) => {
        snapCb = onNext;
        errCb = onError;
        onNext(existing);
        return () => undefined;
      },
    };
    const cache = new MessageTemplatesCache(source);
    await cache.start();
    expect(cache.list()).toHaveLength(0);
    snapCb?.([]);
    expect(cache.list().length).toBe(DEFAULT_LSS_TEMPLATES.length);
    errCb?.(new Error('snap err'));
    cache.stop();
  });

  it('createFirestoreTemplatesSource list/seed/snapshot', async () => {
    const docs = new Map<string, Record<string, unknown>>();
    const db = {
      collection: () => ({
        get: async () => ({
          empty: docs.size === 0,
          docs: [...docs.entries()].map(([id, data]) => ({
            id,
            data: () => data,
          })),
        }),
        doc: (id: string) => ({
          set: async (data: Record<string, unknown>) => {
            docs.set(id, data);
          },
        }),
        onSnapshot: (
          onNext: (snap: {
            docs: Array<{ id: string; data: () => Record<string, unknown> }>;
          }) => void,
        ) => {
          onNext({
            docs: [...docs.entries()].map(([id, data]) => ({
              id,
              data: () => data,
            })),
          });
          return vi.fn();
        },
      }),
    };
    const source = createFirestoreTemplatesSource(db);
    expect(await source.listOnce()).toEqual([]);
    await source.seedDefaults([DEFAULT_LSS_TEMPLATES[0]!]);
    const listed = await source.listOnce();
    expect(listed[0]?.id).toBe(DEFAULT_LSS_TEMPLATES[0]!.id);
    let got: MessageTemplate[] = [];
    source.onSnapshot((t) => {
      got = t;
    });
    expect(got.length).toBeGreaterThanOrEqual(1);
  });
});
