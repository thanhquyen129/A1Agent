import { AllowedUserSchema, type AllowedUser, type UserRole } from '@a1agent/shared';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';

import { demoAllowedUsers } from './demoStore.js';
import {
  getFirebaseAuth,
  getFirestoreDb,
  isDemoModeActive,
  isFirebaseConfigured,
} from './firebase.js';

export interface PortalUser {
  email: string;
  displayName: string;
  role: UserRole;
}

const DEMO_SESSION_KEY = 'a1agent_demo_session';

export function readDemoSession(): PortalUser | null {
  try {
    const raw = sessionStorage.getItem(DEMO_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'email' in parsed &&
      typeof (parsed as { email: unknown }).email === 'string'
    ) {
      const email = (parsed as { email: string }).email;
      const allowed = demoAllowedUsers.find((u) => u.email === email && u.active);
      if (!allowed) return null;
      return {
        email: allowed.email,
        displayName: allowed.displayName ?? allowed.email,
        role: allowed.role,
      };
    }
    return null;
  } catch (err) {
    console.warn('[auth] Không đọc được phiên demo.', err);
    return null;
  }
}

export function saveDemoSession(user: PortalUser): void {
  sessionStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(user));
}

export function clearDemoSession(): void {
  sessionStorage.removeItem(DEMO_SESSION_KEY);
}

async function fetchAllowedUser(email: string): Promise<AllowedUser | null> {
  if (isDemoModeActive()) {
    const local = demoAllowedUsers.find((u) => u.email === email);
    return local && local.active ? local : null;
  }
  if (!isFirebaseConfigured()) {
    return null;
  }
  const db = getFirestoreDb();
  const snap = await getDoc(doc(db, 'allowed_users', email));
  if (!snap.exists()) return null;
  const parsed = AllowedUserSchema.safeParse(snap.data());
  if (!parsed.success || !parsed.data.active) return null;
  return parsed.data;
}

export async function signInWithGoogle(): Promise<
  { ok: true; user: PortalUser } | { ok: false; message: string }
> {
  if (isDemoModeActive()) {
    const demo = demoAllowedUsers.find((u) => u.role === 'admin' && u.active);
    if (!demo) {
      return { ok: false, message: 'Chế độ demo không có tài khoản mẫu.' };
    }
    const portalUser: PortalUser = {
      email: demo.email,
      displayName: demo.displayName ?? demo.email,
      role: demo.role,
    };
    saveDemoSession(portalUser);
    return { ok: true, user: portalUser };
  }
  if (!isFirebaseConfigured()) {
    return {
      ok: false,
      message:
        'Cổng chưa cấu hình Firebase. Không thể đăng nhập trên bản production khi thiếu VITE_FIREBASE_*.',
    };
  }

  const auth = getFirebaseAuth();
  const provider = new GoogleAuthProvider();
  const cred = await signInWithPopup(auth, provider);
  const firebaseUser = cred.user;
  if (!firebaseUser.email) {
    await signOut(auth);
    return { ok: false, message: 'Tài khoản Google không có email — không thể đăng nhập.' };
  }
  if (!firebaseUser.emailVerified) {
    await signOut(auth);
    return {
      ok: false,
      message: 'Vui lòng xác minh email Google trước khi vào cổng LSS Logistics.',
    };
  }
  const allowed = await fetchAllowedUser(firebaseUser.email);
  if (!allowed) {
    await signOut(auth);
    return {
      ok: false,
      message:
        'Email của bạn chưa được cấp quyền. Liên hệ quản trị A1 Logistics để được thêm vào danh sách.',
    };
  }
  return {
    ok: true,
    user: {
      email: allowed.email,
      displayName: firebaseUser.displayName ?? allowed.displayName ?? allowed.email,
      role: allowed.role,
    },
  };
}

export async function signOutPortal(): Promise<void> {
  clearDemoSession();
  if (isFirebaseConfigured()) {
    const auth = getFirebaseAuth();
    await signOut(auth);
  }
}

export function watchAuth(
  onUser: (user: PortalUser | null) => void,
  onError: (message: string) => void,
): () => void {
  if (isDemoModeActive()) {
    onUser(readDemoSession());
    return () => undefined;
  }
  if (!isFirebaseConfigured()) {
    onUser(null);
    onError('Thiếu cấu hình Firebase — không thể kiểm tra đăng nhập.');
    return () => undefined;
  }

  const auth = getFirebaseAuth();
  return onAuthStateChanged(
    auth,
    async (firebaseUser: User | null) => {
      try {
        if (!firebaseUser?.email) {
          onUser(null);
          return;
        }
        if (!firebaseUser.emailVerified) {
          await signOut(auth);
          onUser(null);
          onError('Email Google chưa xác minh — vui lòng kiểm tra hộp thư.');
          return;
        }
        const allowed = await fetchAllowedUser(firebaseUser.email);
        if (!allowed) {
          await signOut(auth);
          onUser(null);
          onError('Tài khoản không có quyền truy cập cổng LSS Logistics.');
          return;
        }
        onUser({
          email: allowed.email,
          displayName: firebaseUser.displayName ?? allowed.displayName ?? allowed.email,
          role: allowed.role,
        });
      } catch (err) {
        console.error('[auth] Lỗi đồng bộ đăng nhập.', err);
        onError('Không thể kiểm tra quyền đăng nhập. Thử lại sau vài phút.');
        onUser(null);
      }
    },
    (err) => {
      console.error('[auth] Firebase auth state error', err);
      onError('Mất kết nối xác thực. Tải lại trang hoặc thử đăng nhập lại.');
    },
  );
}
