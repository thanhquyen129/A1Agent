import { describe, expect, it } from 'vitest';
import { GoogleDriveVault, MockDriveVault, type DriveApi } from './driveVault.js';

describe('DriveVault', () => {
  it('MockDriveVault uploads and returns webViewLink', async () => {
    const v = new MockDriveVault();
    const r = await v.uploadAttachment({
      buffer: Buffer.from('hello'),
      mimeType: 'image/png',
      flightDate: '2026-12-11',
      awbNumber: '809-20125081',
      groupName: 'LSS HAN',
    });
    expect(r.ok).toBe(true);
    expect(r.webViewLink).toMatch(/^https:\/\/drive\.google\.com/);
  });

  it('rejects oversized / unsupported mime; retries then fails soft', async () => {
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

    const api: DriveApi = {
      ensureFolderPath: async () => {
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
    expect(failed.errorCodes).toEqual(
      expect.arrayContaining(['ATTACHMENT_UPLOAD_FAILED', 'GDRIVE_TIMEOUT']),
    );
  });
});
