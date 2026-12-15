import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { z } from 'zod';

const FirebaseEnvSchema = z.object({
  apiKey: z.string().min(1),
  authDomain: z.string().min(1),
  projectId: z.string().min(1),
  appId: z.string().min(1),
  messagingSenderId: z.string().min(1),
});

export type FirebaseConfigState =
  | { kind: 'ready'; config: z.infer<typeof FirebaseEnvSchema> }
  | { kind: 'demo' }
  | { kind: 'misconfigured'; reason: string };

/**
 * Demo mode is opt-in only:
 * - Vite DEV (`import.meta.env.DEV`), or
 * - explicit `VITE_ALLOW_DEMO_MODE=true`
 * Production builds without Firebase env MUST NOT fail-open into demo.
 */
export function isDemoModeAllowed(env: ImportMetaEnv = import.meta.env): boolean {
  if (env.DEV === true) return true;
  return env.VITE_ALLOW_DEMO_MODE === 'true';
}

export function resolveFirebaseConfigState(
  env: ImportMetaEnv = import.meta.env,
): FirebaseConfigState {
  const apiKey = env.VITE_FIREBASE_API_KEY;
  const hasKey = typeof apiKey === 'string' && apiKey.length > 0 && apiKey !== 'demo';
  if (!hasKey) {
    if (isDemoModeAllowed(env)) {
      return { kind: 'demo' };
    }
    return {
      kind: 'misconfigured',
      reason:
        'Thiếu cấu hình Firebase (VITE_FIREBASE_*). Cổng LSS Logistics không chạy chế độ demo trên bản production.',
    };
  }

  const parsed = FirebaseEnvSchema.safeParse({
    apiKey,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    appId: env.VITE_FIREBASE_APP_ID,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  });
  if (!parsed.success) {
    if (isDemoModeAllowed(env)) {
      return { kind: 'demo' };
    }
    return {
      kind: 'misconfigured',
      reason:
        'Cấu hình Firebase không đầy đủ hoặc sai định dạng. Liên hệ quản trị A1 Logistics Platform.',
    };
  }
  return { kind: 'ready', config: parsed.data };
}

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

const configState = resolveFirebaseConfigState();

export function getFirebaseConfigState(): FirebaseConfigState {
  return configState;
}

export function isFirebaseConfigured(): boolean {
  return configState.kind === 'ready';
}

export function isDemoModeActive(): boolean {
  return configState.kind === 'demo';
}

export function isFirebaseMisconfigured(): boolean {
  return configState.kind === 'misconfigured';
}

if (configState.kind === 'ready') {
  app = initializeApp({
    apiKey: configState.config.apiKey,
    authDomain: configState.config.authDomain,
    projectId: configState.config.projectId,
    appId: configState.config.appId,
    messagingSenderId: configState.config.messagingSenderId,
  });
  auth = getAuth(app);
  db = getFirestore(app);
}

export function getFirebaseAuth(): Auth {
  if (!auth) {
    throw new Error('Firebase Auth chưa được cấu hình.');
  }
  return auth;
}

export function getFirestoreDb(): Firestore {
  if (!db) {
    throw new Error('Firestore chưa được cấu hình.');
  }
  return db;
}
