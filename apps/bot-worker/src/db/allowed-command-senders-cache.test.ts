import { describe, expect, it } from 'vitest';
import { AllowedCommandSendersCache } from './allowed-command-senders-cache.js';

describe('AllowedCommandSendersCache', () => {
  it('denies when empty; allows seeded ids', () => {
    const cache = new AllowedCommandSendersCache();
    expect(cache.isAllowed('u1')).toBe(false);
    cache.seed(['u1', 'u2']);
    expect(cache.isAllowed('u1')).toBe(true);
    expect(cache.isAllowed('u3')).toBe(false);
    expect(cache.size()).toBe(2);
  });

  it('start/stop with snapshot source', () => {
    let push: ((ids: string[]) => void) | undefined;
    const cache = new AllowedCommandSendersCache({
      onSnapshot(onNext) {
        push = onNext;
        return () => {
          push = undefined;
        };
      },
    });
    cache.start();
    push?.(['a']);
    expect(cache.isAllowed('a')).toBe(true);
    cache.stop();
    expect(push).toBeUndefined();
  });
});
