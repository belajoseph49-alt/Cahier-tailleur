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
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing token' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty token' });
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

