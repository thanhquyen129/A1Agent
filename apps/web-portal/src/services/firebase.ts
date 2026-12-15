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

function readFirebaseEnv(): z.infer<typeof FirebaseEnvSchema> | null {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
  if (typeof apiKey !== 'string' || apiKey.length === 0 || apiKey === 'demo') {
    return null;
  }
  const parsed = FirebaseEnvSchema.safeParse({
    apiKey,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  });
  if (!parsed.success) {
    console.warn(
      '[firebase] Thiếu cấu hình Firebase — chạy chế độ demo nội bộ.',
      parsed.error.flatten(),
    );
    return null;
  }
  return parsed.data;
}

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

const env = readFirebaseEnv();

export function isFirebaseConfigured(): boolean {
  return env !== null;
}

if (env) {
  app = initializeApp({
    apiKey: env.apiKey,
    authDomain: env.authDomain,
    projectId: env.projectId,
    appId: env.appId,
    messagingSenderId: env.messagingSenderId,
  });
  auth = getAuth(app);
  db = getFirestore(app);
}

export function getFirebaseAuth(): Auth {
  if (!auth) {
    throw new Error('Firebase Auth chưa được cấu hình — đang ở chế độ demo.');
  }
  return auth;
}

export function getFirestoreDb(): Firestore {
  if (!db) {
    throw new Error('Firestore chưa được cấu hình — đang ở chế độ demo.');
  }
  return db;
}
