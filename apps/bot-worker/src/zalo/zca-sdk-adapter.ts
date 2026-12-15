import { type ZcaFactory, type ZcaLoginResult } from './types.js';

/**
 * Thin live adapter around `zca-js` — excluded from coverage (P1.1 carve-out).
 */
export async function createDefaultZcaFactory(): Promise<ZcaFactory> {
  const mod = (await import('zca-js')) as {
    Zalo?: new (opts?: unknown) => {
      loginQR: (opts?: unknown) => Promise<ZcaLoginResult>;
      login?: (session: unknown) => Promise<ZcaLoginResult>;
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
      const api = await zalo.loginQR({
        qrPath: undefined,
        onQRCode: hooks?.onQRCode
          ? async (qr: unknown) => {
              const dataUrl =
                typeof qr === 'string'
                  ? qr.startsWith('data:')
                    ? qr
                    : `data:image/png;base64,${qr}`
                  : '';
              if (dataUrl) await hooks.onQRCode?.(dataUrl);
            }
          : undefined,
      } as never);
      return api;
    },
    loginWithSession: async (sessionJson: string) => {
      if (!zalo.login) {
        throw new Error('zca-js login(session) not available');
      }
      return zalo.login(JSON.parse(sessionJson) as never);
    },
  };
}
