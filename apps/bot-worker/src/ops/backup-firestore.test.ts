import { describe, expect, it } from 'vitest';

import {
  formatBackupFilename,
  gzipUtf8,
  isOlderThanRetention,
  runShipmentsBackup,
  toJsonLines,
} from './backup-firestore.js';

describe('backup-firestore', () => {
  it('formats backup filename with timestamp', () => {
    const name = formatBackupFilename(new Date('2026-12-15T02:00:00+07:00'));
    expect(name).toMatch(/^backup_shipments_\d{8}_\d{6}\.json\.gz$/);
  });

  it('serializes JSONL and gzip round-trips', async () => {
    const lines = toJsonLines([
      { id: 's1', data: { awbNumber: '809-20125081', status: 'OK' } },
      { id: 's2', data: { awbNumber: '738-44551122', status: 'UPDATED' } },
    ]);
    expect(lines.split('\n').filter(Boolean)).toHaveLength(2);
    const gz = await gzipUtf8(lines);
    expect(gz.byteLength).toBeGreaterThan(0);
    expect(gz[0]).toBe(0x1f);
    expect(gz[1]).toBe(0x8b);
  });

  it('retention helper marks old backups', () => {
    const now = new Date('2026-12-15T02:00:00Z');
    expect(isOlderThanRetention('2026-10-01T00:00:00Z', now, 30)).toBe(true);
    expect(isOlderThanRetention('2026-12-10T00:00:00Z', now, 30)).toBe(false);
    expect(isOlderThanRetention(undefined, now)).toBe(false);
  });

  it('runShipmentsBackup uploads gzip and prunes old Drive files', async () => {
    const deleted: string[] = [];
    const result = await runShipmentsBackup({
      now: new Date('2026-12-15T02:00:00Z'),
      firestore: {
        queryShipmentsUpdatedSince: async () => [
          { id: 'a', data: { awbNumber: '809-20125081', updatedAt: '2026-12-14T10:00:00Z' } },
        ],
      },
      drive: {
        ensureFolderPath: async (parts) => {
          expect(parts).toEqual(['_Backups']);
          expect(parts).not.toContain('A1Agent_Vault');
          return 'folder-backups';
        },
        uploadFile: async (p) => {
          expect(p.name).toMatch(/\.json\.gz$/);
          expect(p.buffer[0]).toBe(0x1f);
          return { id: 'up-1', webViewLink: 'https://drive.google.com/file/d/up-1/view' };
        },
        listFiles: async () => [
          {
            id: 'old',
            name: 'backup_shipments_20260101_020000.json.gz',
            createdTime: '2026-01-01T02:00:00Z',
          },
          {
            id: 'new',
            name: 'backup_shipments_20261214_020000.json.gz',
            createdTime: '2026-12-14T02:00:00Z',
          },
        ],
        deleteFile: async (id) => {
          deleted.push(id);
        },
      },
    });
    expect(result.docCount).toBe(1);
    expect(result.uploadId).toBe('up-1');
    expect(deleted).toEqual(['old']);
  });
});
