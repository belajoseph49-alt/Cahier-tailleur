import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { apiFetch, isNativeCapacitorApp, resolveApiUrl } from './apiBase';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

export interface ManualSessionUser {
  uid: string;
  email: string;
  authMethod: 'pin' | 'code';
  isAdmin: boolean;
  role?: 'owner' | 'employee';
  employeeId?: number;
  employeeName?: string;
}

// Keep manual session bearer tokens strictly in JS memory (never localStorage/sessionStorage).
// Persistence across app restarts uses the server-set HttpOnly session cookie (ct_session).
let manualSessionToken: string | null = null;
let manualSessionUser: ManualSessionUser | null = null;
let manualSessionCookieBacked = false;

export function setManualSession(
  token: string | null,
  user: ManualSessionUser | null,
  cookieBacked = false,
) {
  manualSessionToken = token;
  manualSessionUser = user;
  manualSessionCookieBacked = cookieBacked || Boolean(token && user);
}

export function getManualSessionToken(): string | null {
  return manualSessionToken;
}

export function getManualSessionUser(): ManualSessionUser | null {
  return manualSessionUser;
}

export function hasActiveManualSession(): boolean {
  return Boolean(manualSessionToken || (manualSessionCookieBacked && manualSessionUser));
}

export function clearManualSession() {
  manualSessionToken = null;
  manualSessionUser = null;
  manualSessionCookieBacked = false;
}

export async function signInWithGoogle() {
  // Google blocks embedded Android/iOS WebViews (403 disallowed_useragent) and WebView popups.
  if (isNativeCapacitorApp()) {
    const err = new Error('Google sign-in is not supported in embedded Android WebView.') as Error & {
      code?: string;
    };
    err.code = 'auth/webview-not-supported';
    throw err;
  }

  try {
    return await signInWithPopup(auth, googleAuthProvider);
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code || '')
        : '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, googleAuthProvider);
      return null;
    }
    throw error;
  }
}

export async function completeGoogleRedirectIfNeeded() {
  if (isNativeCapacitorApp()) return null;
  try {
    return await getRedirectResult(auth);
  } catch {
    return null;
  }
}

export async function restoreCookieSession(): Promise<ManualSessionUser | null> {
  if (auth.currentUser || manualSessionUser) {
    return manualSessionUser;
  }
  try {
    const res = await apiFetch('/api/auth/me', {
      method: 'GET',
      cache: 'no-store',
    });
    if (!res.ok) {
      return null;
    }
    const body = (await res.json().catch(() => null)) as {
      uid?: string;
      email?: string;
      authMethod?: string;
      isAdmin?: boolean;
      role?: 'owner' | 'employee';
      employeeId?: number;
      employeeName?: string;
    } | null;
    if (!body?.uid || !body?.email) {
      return null;
    }
    const restored: ManualSessionUser = {
      uid: body.uid,
      email: body.email,
      authMethod: body.authMethod === 'code' ? 'code' : 'pin',
      isAdmin: Boolean(body.isAdmin),
      role: body.role === 'employee' ? 'employee' : 'owner',
      ...(typeof body.employeeId === 'number' ? { employeeId: body.employeeId } : {}),
      ...(typeof body.employeeName === 'string' ? { employeeName: body.employeeName } : {}),
    };
    setManualSession(null, restored, true);
    return restored;
  } catch {
    return null;
  }
}

export async function logOut(): Promise<void> {
  const token = manualSessionToken;
  const shouldCallServerLogout = Boolean(token || manualSessionCookieBacked);
  if (shouldCallServerLogout) {
    try {
      await apiFetch('/api/auth/logout', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
    } catch {
      // ignore network error on logout
    }
    clearManualSession();
  }
  if (auth.currentUser) {
    await signOut(auth);
  }
}

export async function getAuthHeaders(): Promise<Record<string, string> | null> {
  await auth.authStateReady();
  const firebaseUser = auth.currentUser;
  if (firebaseUser) {
    const token = await firebaseUser.getIdToken();
    return { Authorization: `Bearer ${token}` };
  }
  if (manualSessionToken) {
    return { Authorization: `Bearer ${manualSessionToken}` };
  }
  if (manualSessionCookieBacked && manualSessionUser) {
    // Session is authenticated via server-set HttpOnly cookie (credentials: 'include')
    return {};
  }
  return null;
}

export async function authFetch(
  input: string,
  init: RequestInit = {},
): Promise<Response> {
  const authHeaders = await getAuthHeaders();
  if (!authHeaders) {
    throw new Error('User must be signed in.');
  }
  const headers = new Headers(init.headers);
  if (authHeaders.Authorization) {
    headers.set('Authorization', authHeaders.Authorization);
  }

  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(resolveApiUrl(input), {
    credentials: 'include',
    ...init,
    headers,
  });
}
