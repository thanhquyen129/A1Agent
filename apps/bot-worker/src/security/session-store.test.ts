import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { loadEnv, resetEnvCacheForTests } from '../config/env.js';
import { loadEncryptedSession, saveEncryptedSession } from './session-store.js';

const KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const BAD_KEY = 'ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff';

describe('session-store', () => {
  const dirs: string[] = [];
  afterEach(() => {
    resetEnvCacheForTests();
    for (const d of dirs) {
      rmSync(d, { recursive: true, force: true });
    }
  });

  it('persists encrypted session to disk', () => {
    resetEnvCacheForTests();
    loadEnv({ SESSION_ENCRYPTION_KEY: KEY, NODE_ENV: 'test' });
    const dir = mkdtempSync(join(tmpdir(), 'a1-sess-'));
    dirs.push(dir);
    const path = join(dir, 'session.enc');
    saveEncryptedSession('{"imei":"1"}', path, KEY);
    const blob = readFileSync(path, 'utf8');
    expect(blob).toContain(':');
    expect(blob).not.toContain('imei');
    expect(loadEncryptedSession(path, KEY)).toBe('{"imei":"1"}');
    expect(loadEncryptedSession(join(dir, 'missing.enc'), KEY)).toBeNull();
  });

  it('returns null for empty file and throws on decrypt failure', () => {
    resetEnvCacheForTests();
    loadEnv({ SESSION_ENCRYPTION_KEY: KEY, NODE_ENV: 'test' });
    const dir = mkdtempSync(join(tmpdir(), 'a1-sess-'));
    dirs.push(dir);
    const empty = join(dir, 'empty.enc');
    writeFileSync(empty, '   ', 'utf8');
    expect(loadEncryptedSession(empty, KEY)).toBeNull();

    const path = join(dir, 'session.enc');
    saveEncryptedSession('{"imei":"1"}', path, KEY);
    expect(() => loadEncryptedSession(path, BAD_KEY)).toThrow();
  });
});
