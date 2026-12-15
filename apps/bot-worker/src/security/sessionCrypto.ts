import { createCipheriv, createDecipheriv, randomBytes, timingSafeEqual } from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;
const KEY_BYTES = 32;

export class SessionCryptoError extends Error {
  readonly code: 'INVALID_KEY' | 'DECRYPT_FAILED' | 'MALFORMED_PAYLOAD';
  constructor(code: SessionCryptoError['code'], message: string) {
    super(message);
    this.name = 'SessionCryptoError';
    this.code = code;
  }
}

export function parseSessionEncryptionKey(hexKey: string): Buffer {
  if (!/^[0-9a-fA-F]{64}$/.test(hexKey)) {
    throw new SessionCryptoError(
      'INVALID_KEY',
      'SESSION_ENCRYPTION_KEY must be exactly 64 hex characters (32 bytes)',
    );
  }
  const key = Buffer.from(hexKey, 'hex');
  if (key.length !== KEY_BYTES) {
    throw new SessionCryptoError('INVALID_KEY', `SESSION_ENCRYPTION_KEY length != ${KEY_BYTES}`);
  }
  return key;
}

/**
 * Encrypt plaintext session credentials.
 * Output format: `iv:authTag:ciphertext` (each segment base64).
 */
export function encryptSessionPayload(plaintext: string, hexKey: string): string {
  const key = parseSessionEncryptionKey(hexKey);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('base64')}:${authTag.toString('base64')}:${encrypted.toString('base64')}`;
}

/**
 * Decrypt session blob. Throws SessionCryptoError on auth-tag failure (wrong key / tamper).
 */
export function decryptSessionPayload(blob: string, hexKey: string): string {
  const key = parseSessionEncryptionKey(hexKey);
  const parts = blob.split(':');
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    throw new SessionCryptoError(
      'MALFORMED_PAYLOAD',
      'Encrypted session must be iv:authTag:ciphertext (base64)',
    );
  }
  const iv = Buffer.from(parts[0], 'base64');
  const authTag = Buffer.from(parts[1], 'base64');
  const ciphertext = Buffer.from(parts[2], 'base64');
  if (iv.length !== IV_BYTES || authTag.length !== AUTH_TAG_BYTES) {
    throw new SessionCryptoError('MALFORMED_PAYLOAD', 'Invalid IV or authTag length');
  }
  try {
    const decipher = createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return decrypted.toString('utf8');
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new SessionCryptoError(
      'DECRYPT_FAILED',
      `Cipher authentication failure — session key mismatch or corrupted file (${message})`,
    );
  }
}

/** Constant-time compare of two hex keys (test helper / diagnostics). */
export function keysEqual(a: string, b: string): boolean {
  try {
    const ba = parseSessionEncryptionKey(a);
    const bb = parseSessionEncryptionKey(b);
    return ba.length === bb.length && timingSafeEqual(ba, bb);
  } catch {
    return false;
  }
}
