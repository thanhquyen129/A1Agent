import { readFileSync } from 'node:fs';
import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getEnv } from '../config/env.js';
import { createLogger } from '../ops/logger.js';

const log = createLogger('firebase-admin');

export interface FirebaseBundle {
  app: App;
  db: Firestore;
}

let bundle: FirebaseBundle | undefined;

function loadServiceAccount(): Record<string, unknown> | undefined {
  const env = getEnv();
  if (env.FIREBASE_SERVICE_ACCOUNT_BASE64) {
    const json = Buffer.from(env.FIREBASE_SERVICE_ACCOUNT_BASE64, 'base64').toString('utf8');
    return JSON.parse(json) as Record<string, unknown>;
  }
  if (env.GOOGLE_APPLICATION_CREDENTIALS) {
    const raw = readFileSync(env.GOOGLE_APPLICATION_CREDENTIALS, 'utf8');
    return JSON.parse(raw) as Record<string, unknown>;
  }
  return undefined;
}

export function initFirebaseAdmin(): FirebaseBundle {
  if (bundle) return bundle;
  const env = getEnv();
  const existing = getApps()[0];
  if (existing) {
    bundle = { app: existing, db: getFirestore(existing) };
    return bundle;
  }
  const sa = loadServiceAccount();
  const app = sa
    ? initializeApp({
        credential: cert(sa as never),
        projectId: env.FIREBASE_PROJECT_ID ?? String(sa['project_id'] ?? ''),
      })
    : initializeApp({
        projectId: env.FIREBASE_PROJECT_ID ?? 'a1agent-dev',
      });
  const db = getFirestore(app);
  bundle = { app, db };
  log.info({ projectId: env.FIREBASE_PROJECT_ID }, 'firebase_admin_initialized');
  return bundle;
}

export function getFirestoreDb(): Firestore {
  return initFirebaseAdmin().db;
}

export function resetFirebaseAdminForTests(): void {
  bundle = undefined;
}
