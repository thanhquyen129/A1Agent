import { toFlightDateInVn } from '@a1agent/shared';
import { createLogger } from '../ops/logger.js';
import { getEnv } from '../config/env.js';

const log = createLogger('drive-vault');

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

interface DriveUploadInput {
  buffer: Buffer;
  mimeType: string;
  flightDate: string;
  awbNumber: string;
  groupName: string;
  originalFileName?: string | undefined;
  now?: Date | undefined;
}

export interface DriveUploadResult {
  ok: boolean;
  webViewLink?: string | undefined;
  fileId?: string | undefined;
  errorCodes: string[];
}

export interface DriveVault {
  uploadAttachment(input: DriveUploadInput): Promise<DriveUploadResult>;
}

export interface DriveApi {
  ensureFolderPath(parts: string[]): Promise<string>;
  uploadFile(params: {
    parentId: string;
    name: string;
    mimeType: string;
    buffer: Buffer;
  }): Promise<{ id: string; webViewLink: string }>;
}

function sanitizeGroupName(name: string): string {
  return (
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9._-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 80) || 'UnknownGroup'
  );
}

function extFromMime(mime: string, original?: string): string {
  if (original && original.includes('.')) {
    const e = original.split('.').pop();
    if (e) return e.toLowerCase();
  }
  switch (mime) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'application/pdf':
      return 'pdf';
    case 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':
      return 'xlsx';
    case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
      return 'docx';
    default:
      return 'bin';
  }
}

async function withRetries<T>(fn: () => Promise<T>, delaysMs: number[]): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i <= delaysMs.length; i += 1) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const delay = delaysMs[i];
      if (delay === undefined) break;
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw lastErr;
}

export class GoogleDriveVault implements DriveVault {
  constructor(
    private readonly api: DriveApi,
    private readonly maxBytes = getEnv().MAX_ATTACHMENT_MB * 1024 * 1024,
    private readonly retryDelaysMs: number[] = [1000, 2000, 4000],
  ) {}

  async uploadAttachment(input: DriveUploadInput): Promise<DriveUploadResult> {
    if (input.buffer.byteLength > this.maxBytes) {
      log.warn(
        { size: input.buffer.byteLength, max: this.maxBytes },
        'drive_upload_rejected_too_large',
      );
      return { ok: false, errorCodes: ['ATTACHMENT_TOO_LARGE'] };
    }
    if (!ALLOWED_MIME_TYPES.has(input.mimeType)) {
      return { ok: false, errorCodes: ['ATTACHMENT_MIME_UNSUPPORTED'] };
    }

    const now = input.now ?? new Date();
    const day = toFlightDateInVn(now);
    const group = sanitizeGroupName(input.groupName);
    const ext = extFromMime(input.mimeType, input.originalFileName);
    const ts = now.toISOString().replace(/[:.]/g, '-');
    const fileName = `${input.flightDate}_${input.awbNumber}_${ts}.${ext}`;

    try {
      // GOOGLE_DRIVE_ROOT_FOLDER_ID already points to A1Agent_Vault — never nest A1Agent_Vault twice.
      const parentId = await withRetries(
        () => this.api.ensureFolderPath([day, group]),
        this.retryDelaysMs,
      );
      const uploaded = await withRetries(
        () =>
          this.api.uploadFile({
            parentId,
            name: fileName,
            mimeType: input.mimeType,
            buffer: input.buffer,
          }),
        this.retryDelaysMs,
      );
      return {
        ok: true,
        webViewLink: uploaded.webViewLink,
        fileId: uploaded.id,
        errorCodes: [],
      };
    } catch (err) {
      log.error({ err, fileName }, 'drive_upload_failed');
      return {
        ok: false,
        errorCodes: ['ATTACHMENT_UPLOAD_FAILED', 'GDRIVE_TIMEOUT'],
      };
    }
  }
}

/** In-memory Drive mock for tests. */
export class MockDriveVault implements DriveVault {
  readonly files: Array<DriveUploadInput & { webViewLink: string }> = [];

  async uploadAttachment(input: DriveUploadInput): Promise<DriveUploadResult> {
    if (input.buffer.byteLength > getEnv().MAX_ATTACHMENT_MB * 1024 * 1024) {
      return { ok: false, errorCodes: ['ATTACHMENT_TOO_LARGE'] };
    }
    if (!ALLOWED_MIME_TYPES.has(input.mimeType)) {
      return { ok: false, errorCodes: ['ATTACHMENT_MIME_UNSUPPORTED'] };
    }
    const link = `https://drive.google.com/file/d/mock-${this.files.length + 1}/view`;
    this.files.push({ ...input, webViewLink: link });
    return { ok: true, webViewLink: link, fileId: `mock-${this.files.length}`, errorCodes: [] };
  }
}
