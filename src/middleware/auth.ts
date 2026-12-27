import type { Request, Response, NextFunction } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';
import {
  INITIAL_ADMIN_EMAIL,
  getEnvAdminEmails,
  isEmailInAdminTable,
} from '../db/atelier.ts';
import {
  markFirebaseUserEmailVerified,
  verifyManualSessionToken,
  type SessionIdentity,
} from '../db/authAccounts.ts';
import { isManualSessionToken } from '../utils/authCrypto.ts';
import { normalizeAdminEmail } from '../utils/tailor.ts';

export const SESSION_COOKIE_NAME = 'ct_session';

const DEFAULT_ALLOWED_ORIGINS = [
  'https://localhost',
  'http://localhost',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'capacitor://localhost',
  'ionic://localhost',
  'https://cahier-du-tailleur.com',
  'https://www.cahier-du-tailleur.com',
  'https://cahier-du-tailleur.ai.studio',
  'https://cahier-du-tailleur-503810296269.europe-west2.run.app',
  'https://ais-pre-q7oxf5tzg237otq5qn27dv-630167341032.europe-west2.run.app',
];

function normalizeOrigin(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    return new URL(trimmed).origin.toLowerCase();
  } catch {
    return '';
  }
}

export function getAllowedCorsOrigins(): Set<string> {
  const allowed = new Set<string>(DEFAULT_ALLOWED_ORIGINS.map((o) => o.toLowerCase()));
  const appUrlOrigin = normalizeOrigin(process.env['APP_URL'] ?? '');
  if (appUrlOrigin) allowed.add(appUrlOrigin);
  const sharedUrlOrigin = normalizeOrigin(process.env['SHARED_APP_URL'] ?? '');
  if (sharedUrlOrigin) allowed.add(sharedUrlOrigin);
  const extra = (process.env['CORS_ALLOWED_ORIGINS'] ?? '').split(',');
  for (const item of extra) {
    const normalized = normalizeOrigin(item);
    if (normalized) allowed.add(normalized);
  }
  return allowed;
}

export function isAllowedCorsOrigin(origin: string | undefined): boolean {
  if (!origin) return false;
  const normalized = normalizeOrigin(origin);
  if (!normalized) return false;
  return getAllowedCorsOrigins().has(normalized);
}

export function extractCookieValue(
  cookieHeader: string | undefined,
  name: string,
): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === name) {
      const rawVal = part.slice(eqIdx + 1).trim();
      try {
        return decodeURIComponent(rawVal);
      } catch {
        return rawVal;
      }
    }
  }
  return null;
}

function isTrustedCookieOrigin(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }
  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin : '';
  if (originHeader) {
    if (isAllowedCorsOrigin(originHeader)) return true;
    const host = (req.headers.host || '').toLowerCase();
    try {
      const parsed = new URL(originHeader);
      if (host && parsed.host.toLowerCase() === host) return true;
    } catch {
      return false;
    }
    return false;
  }
  const refererHeader = typeof req.headers.referer === 'string' ? req.headers.referer : '';
  if (refererHeader) {
    try {
      const parsed = new URL(refererHeader);
      if (isAllowedCorsOrigin(parsed.origin)) return true;
      const host = (req.headers.host || '').toLowerCase();
      if (host && parsed.host.toLowerCase() === host) return true;
    } catch {
      return false;
    }
    return false;
  }
  return false;
}

export interface AuthRequest extends Request {
  user?: SessionIdentity;
  rawToken?: string;
}

export async function isAdminUser(
  user: SessionIdentity | undefined,
): Promise<boolean> {
  if (!user?.email) return false;
  if (user.role === 'employee') return false;
  if (user.email_verified === false) return false;
  const normalized = normalizeAdminEmail(user.email);
  if (normalized === INITIAL_ADMIN_EMAIL) return true;
  if (getEnvAdminEmails().has(normalized)) return true;
  return isEmailInAdminTable(normalized);
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  let token = '';
  let fromCookie = false;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice('Bearer '.length).trim();
  } else {
    const cookieToken = extractCookieValue(req.headers.cookie, SESSION_COOKIE_NAME);
    if (cookieToken && isManualSessionToken(cookieToken)) {
      if (!isTrustedCookieOrigin(req)) {
        res.status(403).json({ error: 'Origine non autorisée pour cette requête.' });
        return;
      }
      token = cookieToken;
      fromCookie = true;
    }
  }

  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Missing token' });
    return;
  }

  if (isManualSessionToken(token)) {
    try {
      const identity = await verifyManualSessionToken(token);
      if (!identity) {
        res.status(401).json({ error: 'Session expirée. Veuillez vous reconnecter.' });
        return;
      }
      req.user = identity;
      req.rawToken = token;
      next();
      return;
    } catch (error) {
      console.error('Error verifying manual session token:', error);
      res.status(401).json({ error: 'Unauthorized: Invalid session' });
      return;
    }
  }

  if (fromCookie) {
    res.status(401).json({ error: 'Unauthorized: Invalid session' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = {
      uid: decoded.uid,
      email: decoded.email ?? '',
      email_verified: decoded.email_verified !== false,
      authMethod: 'firebase',
      role: 'owner',
    };
    req.rawToken = token;
    if (decoded.email_verified !== false) {
      void markFirebaseUserEmailVerified(decoded.uid, true);
    }
    next();
    return;
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid token' });
    return;
  }
};

export const requireOwner = (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): void => {
  if (!req.user) {
    res.status(401).json({ error: 'Unauthorized: Missing user' });
    return;
  }
  if (req.user.role === 'employee') {
    res.status(403).json({
      error: 'Action réservée au couturier principal.',
    });
    return;
  }
  next();
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Unauthorized: Missing user' });
    return;
  }
  try {
    const allowed = await isAdminUser(req.user);
    if (!allowed) {
      res.status(403).json({ error: 'Accès réservé à l’administrateur.' });
      return;
    }
    next();
  } catch (error) {
    console.error('Error verifying admin privileges:', error);
    res.status(500).json({ error: 'Impossible de vérifier les droits administrateur.' });
  }
};

