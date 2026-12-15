import { getEnv } from '../config/env.js';
import { type DriveApi } from './driveVault.js';

interface DriveFilesClient {
  files: {
    list: (opts: {
      q: string;
      fields: string;
      pageSize: number;
    }) => Promise<{ data: { files?: Array<{ id?: string | null }> | null } }>;
    create: (opts: {
      requestBody: Record<string, unknown>;
      media?: { mimeType: string; body: unknown };
      fields: string;
    }) => Promise<{ data: { id?: string | null; webViewLink?: string | null } }>;
  };
}

/** Live googleapis adapter — excluded from unit coverage (needs OAuth). */
export function createGoogleApisDriveApi(): DriveApi {
  const env = getEnv();
  const folderCache = new Map<string, string>();

  async function getDrive(): Promise<DriveFilesClient> {
    const { google } = await import('googleapis');
    const clientId = env.GOOGLE_DRIVE_CLIENT_ID;
    const clientSecret = env.GOOGLE_DRIVE_CLIENT_SECRET;
    const refreshToken = env.GOOGLE_DRIVE_REFRESH_TOKEN;
    if (!clientId || !clientSecret || !refreshToken) {
      throw new Error('Google Drive OAuth env vars missing');
    }
    const auth = new google.auth.OAuth2(clientId, clientSecret);
    auth.setCredentials({ refresh_token: refreshToken });
    return google.drive({ version: 'v3', auth }) as unknown as DriveFilesClient;
  }

  return {
    async ensureFolderPath(parts: string[]): Promise<string> {
      const root = env.GOOGLE_DRIVE_ROOT_FOLDER_ID;
      if (!root) throw new Error('GOOGLE_DRIVE_ROOT_FOLDER_ID missing');
      let parent: string = root;
      const drive = await getDrive();
      for (const part of parts) {
        const cacheKey = `${parent}/${part}`;
        const cached = folderCache.get(cacheKey);
        if (cached) {
          parent = cached;
          continue;
        }
        const q = `name='${part.replace(/'/g, "\\'")}' and mimeType='application/vnd.google-apps.folder' and '${parent}' in parents and trashed=false`;
        const found = await drive.files.list({
          q,
          fields: 'files(id,name)',
          pageSize: 1,
        });
        const files = found.data.files ?? [];
        const existingId = files[0]?.id;
        if (typeof existingId === 'string' && existingId.length > 0) {
          folderCache.set(cacheKey, existingId);
          parent = existingId;
          continue;
        }
        const created = await drive.files.create({
          requestBody: {
            name: part,
            mimeType: 'application/vnd.google-apps.folder',
            parents: [parent],
          },
          fields: 'id',
        });
        const id = created.data.id;
        if (typeof id !== 'string' || id.length === 0) {
          throw new Error(`Failed to create Drive folder ${part}`);
        }
        folderCache.set(cacheKey, id);
        parent = id;
      }
      return parent;
    },

    async uploadFile({
      parentId,
      name,
      mimeType,
      buffer,
    }: {
      parentId: string;
      name: string;
      mimeType: string;
      buffer: Buffer;
    }): Promise<{ id: string; webViewLink: string }> {
      const drive = await getDrive();
      const { Readable } = await import('node:stream');
      const created = await drive.files.create({
        requestBody: {
          name,
          parents: [parentId],
        },
        media: {
          mimeType,
          body: Readable.from(buffer),
        },
        fields: 'id, webViewLink',
      });
      const id = created.data.id;
      const webViewLink = created.data.webViewLink;
      if (typeof id !== 'string' || typeof webViewLink !== 'string') {
        throw new Error('Drive upload missing id/webViewLink');
      }
      return { id, webViewLink };
    },
  };
}
