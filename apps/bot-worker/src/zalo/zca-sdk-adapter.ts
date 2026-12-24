import { createLogger } from '../ops/logger.js';
import { type ZcaFactory, type ZcaLoginResult } from './types.js';

const log = createLogger('zca-sdk-adapter');

/** Subset of zca-js v2 LoginQRCallbackEventType enum values. */
const QR_EVENT = {
  QRCodeGenerated: 0,
  QRCodeExpired: 1,
  QRCodeScanned: 2,
  QRCodeDeclined: 3,
  GotLoginInfo: 4,
} as const;

interface ZcaLoginQREvent {
  type: number;
  data?: {
    image?: string;
    display_name?: string;
    cookie?: unknown;
    imei?: string;
    userAgent?: string;
  } | null;
  actions?: {
    retry?: () => unknown;
    abort?: () => unknown;
  } | null;
}

interface RawZcaApi extends ZcaLoginResult {
  getContext?: () => {
    cookie?: { toJSON?: () => { cookies?: unknown } } | unknown;
    imei?: string;
    userAgent?: string;
    language?: string;
  };
}

function wrapZcaApi(api: RawZcaApi, capturedCredentials?: Record<string, unknown>): ZcaLoginResult {
  const buildSerializableCredentials = (): unknown => {
    if (capturedCredentials) {
      return capturedCredentials;
    }
    const raw = api.getContext?.();
    if (!raw) return undefined;
    const jar = raw.cookie as { toJSON?: () => { cookies?: unknown } } | undefined;
    const cookie = typeof jar?.toJSON === 'function' ? jar.toJSON()?.cookies : raw.cookie;
    return {
      cookie,
      imei: raw.imei,
      userAgent: raw.userAgent,
      language: raw.language ?? 'vi',
    };
  };

  return {
    listener: api.listener,
    sendMessage: api.sendMessage.bind(api),
    getContext: buildSerializableCredentials,
    ...(typeof api.getAllGroups === 'function' ? { getAllGroups: api.getAllGroups.bind(api) } : {}),
    ...(typeof api.getGroupInfo === 'function' ? { getGroupInfo: api.getGroupInfo.bind(api) } : {}),
    ...(typeof api.getAllFriends === 'function'
      ? { getAllFriends: api.getAllFriends.bind(api) }
      : {}),
    ...(typeof api.getUserInfo === 'function' ? { getUserInfo: api.getUserInfo.bind(api) } : {}),
  };
}

/**
 * Thin live adapter around `zca-js` — excluded from coverage (P1.1 carve-out).
 */
export async function createDefaultZcaFactory(): Promise<ZcaFactory> {
  const mod = (await import('zca-js')) as {
    Zalo?: new (opts?: unknown) => {
      loginQR: (
        opts?: { userAgent?: string; language?: string; qrPath?: string },
        callback?: (event: ZcaLoginQREvent) => unknown,
      ) => Promise<RawZcaApi>;
      login?: (session: unknown) => Promise<RawZcaApi>;
    };
  };
  if (!mod.Zalo) {
    throw new Error('zca-js Zalo export missing');
  }
  const zalo = new mod.Zalo({
    selfListen: false,
  });
  return {
    loginQR: async (hooks) => {
      let capturedCredentials: Record<string, unknown> | undefined;
      const api = await zalo.loginQR({ language: 'vi' }, (event) => {
        if (event.type === QR_EVENT.QRCodeGenerated) {
          const img = event.data?.image;
          if (typeof img === 'string' && img.length > 0) {
            const dataUrl = img.startsWith('data:') ? img : `data:image/png;base64,${img}`;
            void Promise.resolve(hooks?.onQRCode?.(dataUrl)).catch((err: unknown) => {
              log.error({ err }, 'zalo_qr_onQRCode_failed');
            });
          }
          return;
        }
        if (event.type === QR_EVENT.QRCodeExpired) {
          log.info('zalo_qr_expired_retrying');
          event.actions?.retry?.();
          return;
        }
        if (event.type === QR_EVENT.QRCodeScanned) {
          log.info({ displayName: event.data?.display_name }, 'zalo_qr_scanned_awaiting_confirm');
          return;
        }
        if (event.type === QR_EVENT.QRCodeDeclined) {
          log.warn('zalo_qr_declined_retrying');
          event.actions?.retry?.();
          return;
        }
        if (event.type === QR_EVENT.GotLoginInfo && event.data) {
          capturedCredentials = {
            cookie: event.data.cookie,
            imei: event.data.imei,
            userAgent: event.data.userAgent,
            language: 'vi',
          };
          log.info('zalo_qr_got_login_info');
        }
      });
      return wrapZcaApi(api, capturedCredentials);
    },
    loginWithSession: async (sessionJson: string) => {
      if (!zalo.login) {
        throw new Error('zca-js login(session) not available');
      }
      const parsed = JSON.parse(sessionJson) as Record<string, unknown>;
      const api = await zalo.login(parsed);
      return wrapZcaApi(api, parsed);
    },
  };
}
