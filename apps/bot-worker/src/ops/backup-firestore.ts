import { createGzip } from 'node:zlib';
import { createLogger } from './logger.js';

const log = createLogger('backup-firestore');

// GOOGLE_DRIVE_ROOT_FOLDER_ID already points to A1Agent_Vault; store directly under <Root>/_Backups.
const BACKUP_DRIVE_FOLDER_PARTS = ['_Backups'] as const;
const BACKUP_RETENTION_DAYS = 30;

interface BackupShipmentDoc {
  id: string;
  data: Record<string, unknown>;
}

interface BackupDriveApi {
  ensureFolderPath(parts: string[]): Promise<string>;
  uploadFile(params: {
    parentId: string;
    name: string;
    mimeType: string;
    buffer: Buffer;
  }): Promise<{ id: string; webViewLink: string }>;
  listFiles?(parentId: string): Promise<Array<{ id: string; name: string; createdTime?: string }>>;
  deleteFile?(fileId: string): Promise<void>;
}

interface BackupFirestoreSource {
  queryShipmentsUpdatedSince(sinceIso: string, limit: number): Promise<BackupShipmentDoc[]>;
}

export function formatBackupFilename(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const y = now.getFullYear();
  const m = pad(now.getMonth() + 1);
  const d = pad(now.getDate());
  const hh = pad(now.getHours());
  const mm = pad(now.getMinutes());
  const ss = pad(now.getSeconds());
  return `backup_shipments_${y}${m}${d}_${hh}${mm}${ss}.json.gz`;
}

export function toJsonLines(docs: BackupShipmentDoc[]): string {
  return (
    docs.map((d) => JSON.stringify({ id: d.id, ...d.data })).join('\n') + (docs.length ? '\n' : '')
  );
}

export async function gzipUtf8(text: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const gzip = createGzip();
    const chunks: Buffer[] = [];
    gzip.on('data', (c: Buffer) => chunks.push(c));
    gzip.on('error', reject);
    gzip.on('end', () => resolve(Buffer.concat(chunks)));
    gzip.end(Buffer.from(text, 'utf8'));
  });
}

export function isOlderThanRetention(
  createdTimeIso: string | undefined,
  now: Date,
  retentionDays = BACKUP_RETENTION_DAYS,
): boolean {
  if (!createdTimeIso) return false;
  const created = Date.parse(createdTimeIso);
  if (Number.isNaN(created)) return false;
  const ageMs = now.getTime() - created;
  return ageMs > retentionDays * 24 * 60 * 60 * 1000;
}

export async function runShipmentsBackup(params: {
  firestore: BackupFirestoreSource;
  drive: BackupDriveApi;
  now?: Date;
  lookbackHours?: number;
  queryLimit?: number;
}): Promise<{
  fileName: string;
  docCount: number;
  uploadId: string;
  deletedOld: number;
}> {
  const now = params.now ?? new Date();
  const lookbackHours = params.lookbackHours ?? 24;
  const queryLimit = params.queryLimit ?? 50_000;
  const since = new Date(now.getTime() - lookbackHours * 60 * 60 * 1000).toISOString();

  const docs = await params.firestore.queryShipmentsUpdatedSince(since, queryLimit);
  const jsonl = toJsonLines(docs);
  const gz = await gzipUtf8(jsonl);
  const fileName = formatBackupFilename(now);

  const parentId = await params.drive.ensureFolderPath([...BACKUP_DRIVE_FOLDER_PARTS]);
  const uploaded = await params.drive.uploadFile({
    parentId,
    name: fileName,
    mimeType: 'application/gzip',
    buffer: gz,
  });

  let deletedOld = 0;
  if (params.drive.listFiles && params.drive.deleteFile) {
    const files = await params.drive.listFiles(parentId);
    for (const f of files) {
      if (!f.name.endsWith('.json.gz')) continue;
      if (isOlderThanRetention(f.createdTime, now)) {
        await params.drive.deleteFile(f.id);
        deletedOld += 1;
      }
    }
  }

  log.info(
    { fileName, docCount: docs.length, uploadId: uploaded.id, deletedOld },
    'firestore_backup_ok',
  );

  return { fileName, docCount: docs.length, uploadId: uploaded.id, deletedOld };
}
