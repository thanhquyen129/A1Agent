import { describe, expect, it } from 'vitest';
import {
  decryptSessionPayload,
  encryptSessionPayload,
  keysEqual,
  parseSessionEncryptionKey,
  SessionCryptoError,
} from './sessionCrypto.js';

const KEY_A = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const KEY_B = 'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210';

describe('sessionCrypto AES-256-GCM (Task 2.6 / Test 5)', () => {
  it('encrypts and decrypts session payload round-trip', () => {
    const plain = JSON.stringify({ cookie: 'abc', imei: 'x' });
    const blob = encryptSessionPayload(plain, KEY_A);
    expect(blob.split(':')).toHaveLength(3);
    expect(decryptSessionPayload(blob, KEY_A)).toBe(plain);
  });

  it('throws Cipher authentication failure on wrong key (no plaintext leak)', () => {
    const blob = encryptSessionPayload('secret-session', KEY_A);
    expect(() => decryptSessionPayload(blob, KEY_B)).toThrow(SessionCryptoError);
    try {
      decryptSessionPayload(blob, KEY_B);
    } catch (err) {
      expect(err).toBeInstanceOf(SessionCryptoError);
      expect((err as SessionCryptoError).code).toBe('DECRYPT_FAILED');
      expect(String(err)).not.toContain('secret-session');
    }
  });

  it('rejects invalid key length / malformed blob', () => {
    expect(() => parseSessionEncryptionKey('short')).toThrow(SessionCryptoError);
    expect(() => parseSessionEncryptionKey('z'.repeat(64))).toThrow(SessionCryptoError);
    expect(() => decryptSessionPayload('not-a-blob', KEY_A)).toThrow(SessionCryptoError);
    expect(() => decryptSessionPayload('YQ==:YQ==:YQ==', KEY_A)).toThrow(SessionCryptoError);
    expect(keysEqual(KEY_A, KEY_A)).toBe(true);
    expect(keysEqual(KEY_A, KEY_B)).toBe(false);
    expect(keysEqual('bad', KEY_A)).toBe(false);
  });
});
