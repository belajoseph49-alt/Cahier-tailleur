import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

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
let manualSessionToken: string | null = null;
let manualSessionUser: ManualSessionUser | null = null;

export function setManualSession(
  token: string | null,
  user: ManualSessionUser | null,
) {
  manualSessionToken = token;
  manualSessionUser = user;
}

export function getManualSessionToken(): string | null {
  return manualSessionToken;
}

export function getManualSessionUser(): ManualSessionUser | null {
  return manualSessionUser;
}

export function clearManualSession() {
  manualSessionToken = null;
  manualSessionUser = null;
}

export const signInWithGoogle = () => signInWithPopup(auth, googleAuthProvider);

export async function logOut(): Promise<void> {
  const token = manualSessionToken;
  if (token) {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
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
  headers.set('Authorization', authHeaders.Authorization);

  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers });
}
