import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { getEnv } from '../config/env.js';
import { createLogger } from '../ops/logger.js';
import { decryptSessionPayload, encryptSessionPayload } from './sessionCrypto.js';

const log = createLogger('session-store');

export function loadEncryptedSession(filePath?: string, hexKey?: string): string | null {
  const env = getEnv();
  const path = filePath ?? env.ZALO_SESSION_FILE;
  const key = hexKey ?? env.SESSION_ENCRYPTION_KEY;
  if (!existsSync(path)) {
    return null;
  }
  const blob = readFileSync(path, 'utf8').trim();
  if (!blob) return null;
  try {
    return decryptSessionPayload(blob, key);
  } catch (err) {
    log.error({ err, path }, 'session_decrypt_failed');
    throw err;
  }
}

export function saveEncryptedSession(plaintext: string, filePath?: string, hexKey?: string): void {
  const env = getEnv();
  const path = filePath ?? env.ZALO_SESSION_FILE;
  const key = hexKey ?? env.SESSION_ENCRYPTION_KEY;
  mkdirSync(dirname(path), { recursive: true });
  const blob = encryptSessionPayload(plaintext, key);
  writeFileSync(path, blob, { encoding: 'utf8', mode: 0o600 });
  try {
    chmodSync(path, 0o600);
  } catch (err) {
    log.warn({ err, path }, 'session_chmod_600_skipped');
  }
}
