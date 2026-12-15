import { DEFAULT_LSS_TEMPLATES, type MessageTemplate } from '@a1agent/shared';
import { describe, expect, it } from 'vitest';
import { MessageTemplatesCache, type TemplatesSnapshotSource } from './message-templates-cache.js';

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
    // restart snapshot manually
    cache.seed(store);
    expect(cache.list()[0]?.name).toBe('Custom');
    cache.stop();
  });
});
