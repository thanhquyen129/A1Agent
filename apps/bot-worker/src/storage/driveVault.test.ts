import { beforeEach, describe, expect, it } from 'vitest';
import { loadEnv, resetEnvCacheForTests } from '../config/env.js';
import { GoogleDriveVault, MockDriveVault, type DriveApi } from './driveVault.js';

describe('DriveVault', () => {
  beforeEach(() => {
    resetEnvCacheForTests();
    loadEnv({ NODE_ENV: 'test', LOG_LEVEL: 'silent', MAX_ATTACHMENT_MB: '20' });
  });

  it('MockDriveVault uploads and returns webViewLink', async () => {
    const v = new MockDriveVault();
    const r = await v.uploadAttachment({
      buffer: Buffer.from('hello'),
      mimeType: 'image/png',
      flightDate: '2026-12-11',
      awbNumber: '809-20125081',
      groupName: 'LSS HAN',
      originalFileName: 'bill.PNG',
    });
    expect(r.ok).toBe(true);
    expect(r.webViewLink).toMatch(/^https:\/\/drive\.google\.com/);
  });

  it('MockDriveVault rejects oversized and unsupported mime', async () => {
    const v = new MockDriveVault();
    const big = await v.uploadAttachment({
      buffer: Buffer.alloc(21 * 1024 * 1024),
      mimeType: 'image/png',
      flightDate: '2026-12-11',
      awbNumber: 'x',
      groupName: 'g',
    });
    expect(big.ok).toBe(false);
    expect(big.errorCodes).toContain('ATTACHMENT_TOO_LARGE');

    const badMime = await v.uploadAttachment({
      buffer: Buffer.from('x'),
      mimeType: 'application/zip',
      flightDate: '2026-12-11',
      awbNumber: 'x',
      groupName: 'g',
    });
    expect(badMime.errorCodes).toContain('ATTACHMENT_MIME_UNSUPPORTED');
  });

  it('GoogleDriveVault success path + mime extensions + sanitize group', async () => {
    let calls = 0;
    const seenPaths: string[][] = [];
    const api: DriveApi = {
      ensureFolderPath: async (parts) => {
        seenPaths.push(parts);
        expect(parts).not.toContain('A1Agent_Vault');
        return 'folder-1';
      },
      uploadFile: async (params) => {
        calls += 1;
        expect(params.parentId).toBe('folder-1');
        return { id: `f${calls}`, webViewLink: `https://drive.google.com/file/d/f${calls}/view` };
      },
    };
    const real = new GoogleDriveVault(api, 20 * 1024 * 1024, [0]);
    const ok = await real.uploadAttachment({
      buffer: Buffer.from('%PDF'),
      mimeType: 'application/pdf',
      flightDate: '2026-12-11',
      awbNumber: '809-20125081',
      groupName: 'LSS HÀ NỘI!!!',
      originalFileName: 'bill.pdf',
      now: new Date('2026-12-11T01:02:03.000Z'),
    });
    expect(ok.ok).toBe(true);
    expect(ok.fileId).toBe('f1');
    expect(calls).toBe(1);
    expect(seenPaths[0]).toEqual(['2026-12-11', 'LSS_HA_NOI']);

    for (const mime of [
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ] as const) {
      const r = await real.uploadAttachment({
        buffer: Buffer.from('x'),
        mimeType: mime,
        flightDate: '2026-12-11',
        awbNumber: 'a',
        groupName: '___',
      });
      expect(r.ok).toBe(true);
    }
    const bad = await real.uploadAttachment({
      buffer: Buffer.from('x'),
      mimeType: 'application/octet-stream',
      flightDate: '2026-12-11',
      awbNumber: 'a',
      groupName: 'G',
    });
    expect(bad.ok).toBe(false);
  });

  it('GoogleDriveVault retries then soft-fails; rejects large/unsupported', async () => {
    let attempts = 0;
    const api: DriveApi = {
      ensureFolderPath: async () => {
        attempts += 1;
        throw new Error('network');
      },
      uploadFile: async () => {
        throw new Error('network');
      },
    };
    const real = new GoogleDriveVault(api, 20 * 1024 * 1024, [0, 0, 0]);
    const failed = await real.uploadAttachment({
      buffer: Buffer.from('x'),
      mimeType: 'image/jpeg',
      flightDate: '2026-12-11',
      awbNumber: 'a',
      groupName: 'G',
    });
    expect(failed.ok).toBe(false);
    expect(attempts).toBeGreaterThanOrEqual(2);
    expect(failed.errorCodes).toEqual(
      expect.arrayContaining(['ATTACHMENT_UPLOAD_FAILED', 'GDRIVE_TIMEOUT']),
    );

    const tooBig = await real.uploadAttachment({
      buffer: Buffer.alloc(21 * 1024 * 1024),
      mimeType: 'image/jpeg',
      flightDate: '2026-12-11',
      awbNumber: 'a',
      groupName: 'G',
    });
    expect(tooBig.errorCodes).toContain('ATTACHMENT_TOO_LARGE');

    const bad = await real.uploadAttachment({
      buffer: Buffer.from('x'),
      mimeType: 'text/plain',
      flightDate: '2026-12-11',
      awbNumber: 'a',
      groupName: 'G',
    });
    expect(bad.errorCodes).toContain('ATTACHMENT_MIME_UNSUPPORTED');
  });
});
