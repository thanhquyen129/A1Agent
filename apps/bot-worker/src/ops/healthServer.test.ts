import { describe, expect, it } from 'vitest';
import { startHealthServer } from './healthServer.js';

describe('healthServer', () => {
  it('binds 127.0.0.1 and serves /health', async () => {
    const handle = await startHealthServer(
      () => ({
        status: 'UP',
        timestamp: new Date().toISOString(),
      }),
      { host: '127.0.0.1', port: 3101 },
    );
    const res = await fetch('http://127.0.0.1:3101/health');
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string };
    expect(body.status).toBe('UP');
    const missing = await fetch('http://127.0.0.1:3101/nope');
    expect(missing.status).toBe(404);
    await handle.close();
  });

  it('returns 500 when payload builder throws', async () => {
    const handle = await startHealthServer(
      () => {
        throw new Error('boom');
      },
      { host: '127.0.0.1', port: 3102 },
    );
    const res = await fetch('http://127.0.0.1:3102/health');
    expect(res.status).toBe(500);
    await handle.close();
  });

  it('rejects non-localhost bind', () => {
    expect(() => {
      void startHealthServer(() => ({}), { host: '0.0.0.0', port: 3099 });
    }).toThrow(/127\.0\.0\.1/);
  });
});
