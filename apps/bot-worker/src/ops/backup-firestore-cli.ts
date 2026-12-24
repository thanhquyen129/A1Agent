/**
 * Compiled cron entry for Oracle: node apps/bot-worker/dist/ops/backup-firestore-cli.js
 */
import { loadEnv } from '../config/env.js';
import { loadDotEnvFiles } from '../config/load-dotenv.js';
import { getFirestoreDb } from '../db/firebase-admin.js';
import { createFirestoreSystemStatusWriter } from '../db/system-status-writer.js';
import { createGoogleApisDriveApi } from '../storage/drive-apis.js';
import { createLogger } from './logger.js';
import { runShipmentsBackup } from './backup-firestore.js';

const log = createLogger('backup-cli');

async function main(): Promise<void> {
  loadDotEnvFiles();
  const env = loadEnv();
  const db = getFirestoreDb();
  const driveApi = createGoogleApisDriveApi();

  const result = await runShipmentsBackup({
    firestore: {
      queryShipmentsUpdatedSince: async (sinceIso, limit) => {
        const snap = await db
          .collection('shipments')
          .where('updatedAt', '>=', sinceIso)
          .limit(limit)
          .get();
        return snap.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }));
      },
    },
    drive: {
      ensureFolderPath: (parts) => driveApi.ensureFolderPath(parts),
      uploadFile: (params) => driveApi.uploadFile(params),
    },
  });

  const statusWriter = createFirestoreSystemStatusWriter(db);
  await statusWriter.recordBackupResult({
    at: new Date().toISOString(),
    fileName: result.fileName,
    folderUrl: env.GOOGLE_DRIVE_ROOT_FOLDER_ID
      ? `https://drive.google.com/drive/folders/${env.GOOGLE_DRIVE_ROOT_FOLDER_ID}`
      : null,
  });

  log.info(result, 'backup_cli_done');
}

if (process.env['VITEST'] !== 'true') {
  void main().catch((err: unknown) => {
    log.error({ err }, 'backup_cli_failed');
    process.exit(1);
  });
}
