import { describe, expect, it } from 'vitest';
import { isDemoModeAllowed, resolveFirebaseConfigState } from './firebase.js';

function env(partial: Record<string, string | boolean | undefined>): ImportMetaEnv {
  return {
    DEV: false,
    PROD: true,
    MODE: 'production',
    ...partial,
  } as ImportMetaEnv;
}

describe('firebase config / demo fail-closed', () => {
  it('allows demo only in DEV or VITE_ALLOW_DEMO_MODE=true', () => {
    expect(isDemoModeAllowed(env({ DEV: true }))).toBe(true);
    expect(isDemoModeAllowed(env({ VITE_ALLOW_DEMO_MODE: 'true' }))).toBe(true);
    expect(isDemoModeAllowed(env({}))).toBe(false);
    expect(isDemoModeAllowed(env({ VITE_ALLOW_DEMO_MODE: 'false' }))).toBe(false);
  });

  it('production without Firebase env is misconfigured (not demo)', () => {
    const state = resolveFirebaseConfigState(env({}));
    expect(state.kind).toBe('misconfigured');
    if (state.kind === 'misconfigured') {
      expect(state.reason).toMatch(/Thiếu cấu hình Firebase/i);
      expect(state.reason).toMatch(/không chạy chế độ demo/i);
    }
  });

  it('DEV without Firebase env activates demo', () => {
    const state = resolveFirebaseConfigState(env({ DEV: true, PROD: false, MODE: 'development' }));
    expect(state.kind).toBe('demo');
  });

  it('explicit demo flag without Firebase env activates demo', () => {
    const state = resolveFirebaseConfigState(env({ VITE_ALLOW_DEMO_MODE: 'true' }));
    expect(state.kind).toBe('demo');
  });

  it('full Firebase env resolves ready', () => {
    const state = resolveFirebaseConfigState(
      env({
        VITE_FIREBASE_API_KEY: 'AIzaSyDemoKey1234567890',
        VITE_FIREBASE_AUTH_DOMAIN: 'demo.firebaseapp.com',
        VITE_FIREBASE_PROJECT_ID: 'demo-project',
        VITE_FIREBASE_APP_ID: '1:123:web:abc',
        VITE_FIREBASE_MESSAGING_SENDER_ID: '1234567890',
      }),
    );
    expect(state.kind).toBe('ready');
  });
});
