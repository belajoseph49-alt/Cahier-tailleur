import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  isAdminUser,
  requireAdmin,
  requireAuth,
  requireOwner,
  type AuthRequest,
} from './src/middleware/auth.ts';
import {
  addAdminEmail,
  adminApproveSubscriptionPayment,
  adminExtendUserSubscription,
  adminRejectSubscriptionPayment,
  adminSetUserSuspended,
  checkUserAccessStatus,
  createLotForUid,
  createOrderForUid,
  deleteLotForUid,
  deleteOrderForUid,
  getAdminOverview,
  getAtelierDataForUid,
  getPaymentSettings,
  importOrdersForUid,
  listLotsForUid,
  recordLotPaymentForUid,
  recordPaymentForUid,
  recordSubscriptionPaymentForUid,
  removeAdminEmailById,
  setOrderDeliveredForUid,
  updateLotForUid,
  updateOrderForUid,
  updateUserSettings,
  upsertPaymentSettings,
  type EmployeeScope,
} from './src/db/atelier.ts';
import {
  clearPinForUserById,
  consumeAuthCodeAndLogin,
  createEmployeeForOwnerUid,
  deleteEmployeeForOwnerUid,
  findUserByEmail,
  getUserSecurityStatus,
  issueAuthCode,
  listEmployeesForOwnerUid,
  revokeManualSessionToken,
  setPinForUserByUid,
  updateEmployeeForOwnerUid,
  verifyUserPinLogin,
} from './src/db/authAccounts.ts';
import {
  isValidAuthCodeFormat,
  isValidPinFormat,
} from './src/utils/authCrypto.ts';
import {
  isEmailDeliveryConfigured,
  sendAuthCodeEmail,
} from './src/lib/mailer.ts';
import {
  isSafeImageDataUrl,
  isValidLang,
  isValidLotEventType,
  isValidPaymentMethodId,
  isValidPlanId,
  normalizeAdminEmail,
  normalizeEmployeeIdentifier,
  parseBackupJson,
  sanitizeLotMembers,
  sanitizePieces,
  validateAdminEmail,
  validateEmployeeInput,
  validateLotInput,
  validateOrderInput,
  validateSubscriptionPhone,
} from './src/utils/tailor.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env['PORT'] || 3000);

app.use(express.json({ limit: '4mb' }));

// Simple in-memory sliding-window rate limiter for auth endpoints
const authRateBuckets = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = authRateBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    authRateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) {
    return false;
  }
  entry.count += 1;
  return true;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/auth/config', (_req, res) => {
  res.json({ emailDeliveryConfigured: isEmailDeliveryConfigured() });
});

function scopeEmployeeForReq(req: AuthRequest): EmployeeScope | undefined {
  if (req.user?.role === 'employee' && typeof req.user.employeeId === 'number') {
    return {
      employeeId: req.user.employeeId,
      name: req.user.employeeName || req.user.email || 'Employé',
    };
  }
  return undefined;
}

async function guardAccess(req: AuthRequest, res: express.Response): Promise<boolean> {
  const access = await checkUserAccessStatus(req.user!.uid, req.user!.email ?? '');
  if (!access.allowed) {
    if (access.reason === 'suspended') {
      res.status(403).json({
        error: access.suspendedReason
          ? `Votre accès a été suspendu par l’administrateur : ${access.suspendedReason}`
          : 'Votre accès a été suspendu par l’administrateur.',
        code: 'suspended',
        suspendedReason: access.suspendedReason || '',
      });
      return false;
    }
    res.status(402).json({
      error: 'Votre essai gratuit de 7 jours est terminé.',
      code: 'expired',
    });
    return false;
  }
  return true;
}

app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const isEmployee = req.user!.role === 'employee';
    const security = isEmployee
      ? { hasPin: true, pinUpdatedAt: null, emailDeliveryConfigured: false }
      : await getUserSecurityStatus(req.user!.uid);
    res.json({
      uid: req.user!.uid,
      email: req.user!.email,
      authMethod: req.user!.authMethod,
      role: req.user!.role,
      ...(isEmployee
        ? {
            employeeId: req.user!.employeeId,
            employeeName: req.user!.employeeName,
          }
        : {}),
      isAdmin: isEmployee ? false : await isAdminUser(req.user),
      ...security,
    });
  } catch (error) {
    console.error('GET /api/auth/me failed:', error);
    res.status(500).json({ error: 'Impossible de charger les informations de sécurité.' });
  }
});

app.post('/api/auth/login-pin', async (req, res) => {
  const rawIdentifier = typeof req.body?.email === 'string' ? req.body.email : '';
  const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
  const identifier = normalizeEmployeeIdentifier(rawIdentifier);
  const ip = req.ip || 'unknown';

  if (!checkRateLimit(`pin:${ip}:${identifier}`, 12, 10 * 60 * 1000)) {
    res.status(429).json({ error: 'Trop de tentatives. Patientez quelques minutes.' });
    return;
  }
  if (!identifier || identifier.length < 3 || identifier.length > 160) {
    res.status(400).json({ error: 'Saisissez votre e-mail ou identifiant employé.' });
    return;
  }
  if (!isValidPinFormat(pin)) {
    res.status(400).json({ error: 'Le code PIN doit contenir exactement 4 chiffres.' });
    return;
  }

  try {
    const result = await verifyUserPinLogin(identifier, pin);
    if (!result.ok) {
      if (result.error === 'employee_disabled') {
        res.status(403).json({
          error: 'Ce compte employé a été désactivé par le couturier principal.',
        });
        return;
      }
      if (result.error === 'locked') {
        res.status(423).json({
          error: 'Compte temporairement verrouillé après plusieurs essais. Réessayez dans 15 minutes ou demandez un code d’authentification.',
          lockedUntil: result.lockedUntil,
        });
        return;
      }
      if (result.error === 'no_pin_set') {
        res.status(400).json({
          error: 'Aucun code PIN à 4 chiffres n’est encore configuré pour ce compte. Connectez-vous avec Google ou demandez un code d’authentification.',
        });
        return;
      }
      res.status(401).json({ error: 'Identifiant ou code PIN incorrect.' });
      return;
    }

    const admin =
      result.role === 'employee'
        ? false
        : await isAdminUser({
            uid: result.uid,
            email: result.email,
            email_verified: true,
            authMethod: 'pin',
            role: result.role,
          });

    res.json({
      token: result.token,
      expiresAt: result.expiresAt,
      user: {
        uid: result.uid,
        email: result.email,
        authMethod: 'pin',
        role: result.role,
        ...(result.role === 'employee'
          ? {
              employeeId: result.employeeId,
              employeeName: result.employeeName,
            }
          : {}),
        isAdmin: admin,
      },
    });
  } catch (error) {
    console.error('POST /api/auth/login-pin failed:', error);
    res.status(500).json({ error: 'Impossible de vérifier le code PIN.' });
  }
});

app.post('/api/auth/request-code', async (req, res) => {
  const rawEmail = typeof req.body?.email === 'string' ? req.body.email : '';
  const purpose = req.body?.purpose === 'pin_reset' ? 'pin_reset' : 'login';
  const email = normalizeAdminEmail(rawEmail);
  const ip = req.ip || 'unknown';

  if (!checkRateLimit(`code-req:${ip}:${email}`, 5, 10 * 60 * 1000)) {
    res.status(429).json({ error: 'Trop de demandes. Patientez quelques minutes.' });
    return;
  }
  if (validateAdminEmail(email, 'fr')) {
    res.status(400).json({ error: 'Adresse e-mail invalide.' });
    return;
  }

  try {
    if (!isEmailDeliveryConfigured()) {
      res.json({
        ok: true,
        delivery: 'manual_required',
        emailDeliveryConfigured: false,
        message:
          'L’envoi automatique d’e-mail n’est pas encore activé sur ce serveur. Connectez-vous avec Google ou demandez un code unique à l’administrateur.',
      });
      return;
    }

    const existing = await findUserByEmail(email);
    const issued = await issueAuthCode({
      email,
      purpose,
      issuedBy: 'self',
      deliveryMethod: 'email',
    });

    const sent = await sendAuthCodeEmail({
      to: email,
      code: issued.code,
      purpose,
      atelierName: existing?.atelierName || 'Cahier du tailleur',
    });

    if (!sent.sent) {
      res.status(502).json({
        error: 'L’envoi du code par e-mail a échoué. Réessayez plus tard.',
      });
      return;
    }

    res.json({
      ok: true,
      delivery: 'email',
      emailDeliveryConfigured: true,
      expiresAt: issued.expiresAt,
      message: 'Un code à 6 chiffres a été envoyé à votre adresse e-mail.',
    });
  } catch (error) {
    console.error('POST /api/auth/request-code failed:', error);
    res.status(500).json({ error: 'Impossible de générer le code.' });
  }
});

app.post('/api/auth/verify-code', async (req, res) => {
  const rawEmail = typeof req.body?.email === 'string' ? req.body.email : '';
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  const newPin = typeof req.body?.newPin === 'string' ? req.body.newPin.trim() : undefined;
  const email = normalizeAdminEmail(rawEmail);
  const ip = req.ip || 'unknown';

  if (!checkRateLimit(`code-ver:${ip}:${email}`, 12, 10 * 60 * 1000)) {
    res.status(429).json({ error: 'Trop de tentatives. Patientez quelques minutes.' });
    return;
  }
  if (validateAdminEmail(email, 'fr')) {
    res.status(400).json({ error: 'Adresse e-mail invalide.' });
    return;
  }
  if (!isValidAuthCodeFormat(code)) {
    res.status(400).json({ error: 'Saisissez un code à 6 chiffres valide.' });
    return;
  }
  if (newPin && !isValidPinFormat(newPin)) {
    res.status(400).json({ error: 'Le code PIN doit contenir exactement 4 chiffres.' });
    return;
  }

  try {
    const result = await consumeAuthCodeAndLogin({ email, code, newPin });
    if (!result.ok) {
      if (result.error === 'locked') {
        res.status(423).json({
          error: 'Ce code a été bloqué après trop d’essais. Demandez-en un nouveau.',
        });
        return;
      }
      if (result.error === 'expired_or_missing') {
        res.status(401).json({
          error: 'Code expiré ou introuvable. Demandez un nouveau code.',
        });
        return;
      }
      if (result.error === 'invalid_pin') {
        res.status(400).json({
          error: 'Le code PIN doit contenir exactement 4 chiffres.',
        });
        return;
      }
      res.status(401).json({ error: 'Code d’authentification incorrect.' });
      return;
    }

    const admin = await isAdminUser({
      uid: result.uid,
      email: result.email,
      email_verified: true,
      authMethod: 'code',
      role: 'owner',
    });

    res.json({
      token: result.token,
      expiresAt: result.expiresAt,
      pinUpdated: result.pinUpdated,
      user: {
        uid: result.uid,
        email: result.email,
        authMethod: 'code',
        role: 'owner',
        isAdmin: admin,
      },
    });
  } catch (error) {
    console.error('POST /api/auth/verify-code failed:', error);
    res.status(500).json({ error: 'Impossible de vérifier le code.' });
  }
});

app.put('/api/auth/pin', requireAuth, requireOwner, async (req: AuthRequest, res) => {
  const newPin = typeof req.body?.newPin === 'string' ? req.body.newPin.trim() : '';
  const currentPin =
    typeof req.body?.currentPin === 'string' && req.body.currentPin.trim() !== ''
      ? req.body.currentPin.trim()
      : undefined;

  if (!isValidPinFormat(newPin)) {
    res.status(400).json({ error: 'Le code PIN doit contenir exactement 4 chiffres.' });
    return;
  }

  try {
    // Require currentPin when modifying via an existing PIN session for extra protection
    const requireCurrent = req.user!.authMethod === 'pin';
    const result = await setPinForUserByUid(
      req.user!.uid,
      newPin,
      requireCurrent ? currentPin ?? '' : undefined,
    );
    if (!result.ok) {
      if (result.error === 'wrong_current_pin') {
        res.status(401).json({ error: 'Ancien code PIN incorrect.' });
        return;
      }
      if (result.error === 'not_found') {
        res.status(404).json({ error: 'Compte introuvable.' });
        return;
      }
      res.status(400).json({ error: 'Le code PIN doit contenir exactement 4 chiffres.' });
      return;
    }
    res.json({ ok: true, hasPin: true, pinUpdatedAt: result.pinUpdatedAt });
  } catch (error) {
    console.error('PUT /api/auth/pin failed:', error);
    res.status(500).json({ error: 'Impossible d’enregistrer le code PIN.' });
  }
});

app.post('/api/auth/logout', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (req.rawToken && req.user?.authMethod !== 'firebase') {
      await revokeManualSessionToken(req.rawToken);
    }
    res.json({ ok: true });
  } catch (error) {
    console.error('POST /api/auth/logout failed:', error);
    res.status(500).json({ error: 'Impossible de fermer la session.' });
  }
});

app.get('/api/atelier', requireAuth, async (req: AuthRequest, res) => {
  try {
    const scopeEmployee = scopeEmployeeForReq(req);
    const isEmployee = Boolean(scopeEmployee);
    const data = await getAtelierDataForUid(
      req.user!.uid,
      req.user!.email ?? '',
      scopeEmployee,
    );
    const security = isEmployee
      ? { hasPin: true, pinUpdatedAt: null, emailDeliveryConfigured: false }
      : await getUserSecurityStatus(req.user!.uid);
    const [employees, lotsList] = await Promise.all([
      isEmployee ? Promise.resolve([]) : listEmployeesForOwnerUid(req.user!.uid),
      listLotsForUid(req.user!.uid, req.user!.email ?? '', scopeEmployee),
    ]);
    res.json({
      ...data,
      role: req.user!.role,
      ...(isEmployee
        ? {
            employeeId: scopeEmployee!.employeeId,
            employeeName: scopeEmployee!.name,
          }
        : {}),
      isAdmin: isEmployee ? false : await isAdminUser(req.user),
      hasPin: security.hasPin,
      pinUpdatedAt: security.pinUpdatedAt,
      emailDeliveryConfigured: security.emailDeliveryConfigured,
      employees,
      lots: lotsList,
    });
  } catch (error) {
    console.error('GET /api/atelier failed:', error);
    res.status(500).json({ error: 'Impossible de charger vos commandes.' });
  }
});

app.put('/api/settings', requireAuth, requireOwner, async (req: AuthRequest, res) => {
  try {
    const body = req.body ?? {};
    const atelier = typeof body.atelier === 'string' ? body.atelier : undefined;
    const atelierLogo =
      typeof body.atelierLogo === 'string' ? body.atelierLogo : undefined;
    const atelierPhone =
      typeof body.atelierPhone === 'string' ? body.atelierPhone : undefined;
    const atelierEmail =
      typeof body.atelierEmail === 'string' ? body.atelierEmail : undefined;
    const atelierAddress =
      typeof body.atelierAddress === 'string' ? body.atelierAddress : undefined;
    const lang = isValidLang(body.lang) ? body.lang : undefined;
    const updated = await updateUserSettings(
      req.user!.uid,
      req.user!.email ?? '',
      {
        atelier,
        atelierLogo,
        atelierPhone,
        atelierEmail,
        atelierAddress,
        lang,
      },
    );
    res.json(updated);
  } catch (error) {
    console.error('PUT /api/settings failed:', error);
    res.status(500).json({ error: 'Impossible d’enregistrer les paramètres.' });
  }
});

app.get('/api/admin/overview', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const overview = await getAdminOverview();
    res.json(overview);
  } catch (error) {
    console.error('GET /api/admin/overview failed:', error);
    res.status(500).json({ error: 'Impossible de charger le tableau de bord.' });
  }
});

app.patch(
  '/api/admin/users/:id/subscription',
  requireAuth,
  requireAdmin,
  async (req, res) => {
    const targetId = Number(req.params.id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      res.status(400).json({ error: 'Identifiant invalide.' });
      return;
    }
    const action = req.body?.action;
    if (action !== 'trial_reset' && !isValidPlanId(action)) {
      res.status(400).json({ error: 'Action invalide.' });
      return;
    }
    try {
      const updated = await adminExtendUserSubscription(targetId, action);
      if (!updated) {
        res.status(404).json({ error: 'Atelier introuvable.' });
        return;
      }
      const overview = await getAdminOverview();
      res.json(overview);
    } catch (error) {
      console.error('PATCH /api/admin/users/:id/subscription failed:', error);
      res.status(500).json({ error: 'Impossible de mettre à jour l’abonnement.' });
    }
  },
);

app.post(
  '/api/admin/admins',
  requireAuth,
  requireAdmin,
  async (req: AuthRequest, res) => {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email : '';
    const err = validateAdminEmail(rawEmail, 'fr');
    if (err) {
      res.status(400).json({ error: err });
      return;
    }
    try {
      const result = await addAdminEmail(rawEmail, req.user?.email ?? '');
      if (result.status === 'exists') {
        res.status(409).json({ error: 'Cet administrateur existe déjà.' });
        return;
      }
      const overview = await getAdminOverview();
      res.status(201).json(overview);
    } catch (error) {
      console.error('POST /api/admin/admins failed:', error);
      res.status(500).json({ error: 'Impossible d’ajouter l’administrateur.' });
    }
  },
);

app.delete(
  '/api/admin/admins/:id',
  requireAuth,
  requireAdmin,
  async (req: AuthRequest, res) => {
    const targetId = Number(req.params.id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      res.status(400).json({ error: 'Identifiant invalide.' });
      return;
    }
    try {
      const result = await removeAdminEmailById(targetId, req.user?.email ?? '');
      if (result.status === 'not_found') {
        res.status(404).json({ error: 'Administrateur introuvable.' });
        return;
      }
      if (result.status === 'cannot_remove_owner') {
        res.status(403).json({ error: 'Impossible de retirer cet administrateur.' });
        return;
      }
      if (result.status === 'cannot_remove_self') {
        res.status(400).json({ error: 'Impossible de retirer votre propre accès.' });
        return;
      }
      const overview = await getAdminOverview();
      res.json(overview);
    } catch (error) {
      console.error('DELETE /api/admin/admins/:id failed:', error);
      res.status(500).json({ error: 'Impossible de retirer l’administrateur.' });
    }
  },
);

app.post(
  '/api/admin/auth-codes',
  requireAuth,
  requireAdmin,
  async (req: AuthRequest, res) => {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email : '';
    const purpose = req.body?.purpose === 'pin_reset' ? 'pin_reset' : 'login';
    const sendEmail = Boolean(req.body?.sendEmail);
    const err = validateAdminEmail(rawEmail, 'fr');
    if (err) {
      res.status(400).json({ error: err });
      return;
    }
    try {
      const email = normalizeAdminEmail(rawEmail);
      const canEmail = sendEmail && isEmailDeliveryConfigured();
      const issued = await issueAuthCode({
        email,
        purpose,
        issuedBy: req.user?.email ?? 'admin',
        deliveryMethod: canEmail ? 'email' : 'admin',
      });

      let emailed = false;
      if (canEmail) {
        const existing = await findUserByEmail(email);
        const sent = await sendAuthCodeEmail({
          to: email,
          code: issued.code,
          purpose,
          atelierName: existing?.atelierName || 'Cahier du tailleur',
        });
        emailed = sent.sent;
      }

      const overview = await getAdminOverview();
      res.status(201).json({
        generatedCode: {
          email: issued.email,
          code: issued.code,
          purpose,
          expiresAt: issued.expiresAt,
          emailed,
        },
        overview,
      });
    } catch (error) {
      console.error('POST /api/admin/auth-codes failed:', error);
      res.status(500).json({ error: 'Impossible de générer le code.' });
    }
  },
);

app.delete(
  '/api/admin/users/:id/pin',
  requireAuth,
  requireAdmin,
  async (req, res) => {
    const targetId = Number(req.params.id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      res.status(400).json({ error: 'Identifiant invalide.' });
      return;
    }
    try {
      const cleared = await clearPinForUserById(targetId);
      if (!cleared) {
        res.status(404).json({ error: 'Atelier introuvable.' });
        return;
      }
      const overview = await getAdminOverview();
      res.json(overview);
    } catch (error) {
      console.error('DELETE /api/admin/users/:id/pin failed:', error);
      res.status(500).json({ error: 'Impossible de réinitialiser le code PIN.' });
    }
  },
);

app.get('/api/payment-settings', async (_req, res) => {
  try {
    const paymentSettings = await getPaymentSettings();
    res.json({ paymentSettings });
  } catch (error) {
    console.error('GET /api/payment-settings failed:', error);
    res.status(500).json({ error: 'Impossible de charger les coordonnées de dépôt.' });
  }
});

app.put(
  '/api/admin/payment-settings',
  requireAuth,
  requireAdmin,
  async (req: AuthRequest, res) => {
    const b = req.body ?? {};
    const mtnNumber = typeof b.mtnNumber === 'string' ? b.mtnNumber.trim() : '';
    const mtnName = typeof b.mtnName === 'string' ? b.mtnName.trim() : '';
    const orangeNumber = typeof b.orangeNumber === 'string' ? b.orangeNumber.trim() : '';
    const orangeName = typeof b.orangeName === 'string' ? b.orangeName.trim() : '';
    const whatsappNumber = typeof b.whatsappNumber === 'string' ? b.whatsappNumber.trim() : '';
    const note = typeof b.note === 'string' ? b.note.trim() : '';

    if (mtnNumber.replace(/\D/g, '').length < 8) {
      res.status(400).json({ error: 'Numéro MTN invalide (min. 8 chiffres).' });
      return;
    }
    if (orangeNumber.replace(/\D/g, '').length < 8) {
      res.status(400).json({ error: 'Numéro Orange invalide (min. 8 chiffres).' });
      return;
    }
    if (!mtnName || !orangeName) {
      res.status(400).json({ error: 'Indiquez le nom du bénéficiaire MTN et Orange.' });
      return;
    }

    try {
      const paymentSettings = await upsertPaymentSettings(
        { mtnNumber, mtnName, orangeNumber, orangeName, whatsappNumber, note },
        req.user?.email ?? '',
      );
      const overview = await getAdminOverview();
      res.json({ paymentSettings, overview });
    } catch (error) {
      console.error('PUT /api/admin/payment-settings failed:', error);
      res.status(500).json({ error: 'Impossible d’enregistrer les numéros de dépôt.' });
    }
  },
);

app.post(
  '/api/admin/payments/:id/approve',
  requireAuth,
  requireAdmin,
  async (req, res) => {
    const paymentId = Number(req.params.id);
    if (!Number.isInteger(paymentId) || paymentId <= 0) {
      res.status(400).json({ error: 'Identifiant de paiement invalide.' });
      return;
    }
    try {
      const result = await adminApproveSubscriptionPayment(paymentId);
      if (result.status === 'not_found') {
        res.status(404).json({ error: 'Demande de paiement introuvable.' });
        return;
      }
      if (result.status === 'already_processed') {
        res.status(409).json({ error: 'Cette demande a déjà été traitée.' });
        return;
      }
      const overview = await getAdminOverview();
      res.json(overview);
    } catch (error) {
      console.error('POST /api/admin/payments/:id/approve failed:', error);
      res.status(500).json({ error: 'Impossible d’activer cet abonnement.' });
    }
  },
);

app.post(
  '/api/admin/payments/:id/reject',
  requireAuth,
  requireAdmin,
  async (req, res) => {
    const paymentId = Number(req.params.id);
    if (!Number.isInteger(paymentId) || paymentId <= 0) {
      res.status(400).json({ error: 'Identifiant de paiement invalide.' });
      return;
    }
    try {
      const result = await adminRejectSubscriptionPayment(paymentId);
      if (result.status === 'not_found') {
        res.status(404).json({ error: 'Demande de paiement introuvable.' });
        return;
      }
      if (result.status === 'already_processed') {
        res.status(409).json({ error: 'Cette demande a déjà été traitée.' });
        return;
      }
      const overview = await getAdminOverview();
      res.json(overview);
    } catch (error) {
      console.error('POST /api/admin/payments/:id/reject failed:', error);
      res.status(500).json({ error: 'Impossible de refuser cette demande.' });
    }
  },
);

app.patch(
  '/api/admin/users/:id/suspend',
  requireAuth,
  requireAdmin,
  async (req, res) => {
    const targetId = Number(req.params.id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      res.status(400).json({ error: 'Identifiant invalide.' });
      return;
    }
    const suspended = Boolean(req.body?.suspended);
    const reason = typeof req.body?.reason === 'string' ? req.body.reason : '';
    try {
      const updated = await adminSetUserSuspended(targetId, suspended, reason);
      if (!updated) {
        res.status(404).json({ error: 'Atelier introuvable.' });
        return;
      }
      const overview = await getAdminOverview();
      res.json(overview);
    } catch (error) {
      console.error('PATCH /api/admin/users/:id/suspend failed:', error);
      res.status(500).json({ error: 'Impossible de modifier le statut de suspension.' });
    }
  },
);

// Owner-only Employee / Apprentice management
app.get('/api/employees', requireAuth, requireOwner, async (req: AuthRequest, res) => {
  try {
    const employees = await listEmployeesForOwnerUid(req.user!.uid);
    res.json({ employees });
  } catch (error) {
    console.error('GET /api/employees failed:', error);
    res.status(500).json({ error: 'Impossible de charger les employés.' });
  }
});

app.post('/api/employees', requireAuth, requireOwner, async (req: AuthRequest, res) => {
  const b = req.body ?? {};
  const name = typeof b.name === 'string' ? b.name : '';
  const identifier = typeof b.identifier === 'string' ? b.identifier : '';
  const phone = typeof b.phone === 'string' ? b.phone : '';
  const pin = typeof b.pin === 'string' ? b.pin.trim() : '';

  const err = validateEmployeeInput({ name, identifier, pin, requirePin: true });
  if (err) {
    res.status(400).json({ error: err });
    return;
  }

  try {
    const result = await createEmployeeForOwnerUid(req.user!.uid, {
      name,
      identifier,
      phone,
      pin,
    });
    if (result.status === 'exists') {
      res.status(409).json({
        error: 'Cet identifiant ou adresse e-mail est déjà utilisé.',
      });
      return;
    }
    if (result.status === 'owner_not_found') {
      res.status(404).json({ error: 'Atelier introuvable.' });
      return;
    }
    const employees = await listEmployeesForOwnerUid(req.user!.uid);
    res.status(201).json({ employees });
  } catch (error) {
    console.error('POST /api/employees failed:', error);
    res.status(500).json({ error: 'Impossible d’ajouter l’employé.' });
  }
});

app.patch(
  '/api/employees/:id',
  requireAuth,
  requireOwner,
  async (req: AuthRequest, res) => {
    const empId = Number(req.params.id);
    if (!Number.isInteger(empId) || empId <= 0) {
      res.status(400).json({ error: 'Identifiant employé invalide.' });
      return;
    }
    const b = req.body ?? {};
    const patch: {
      name?: string;
      phone?: string;
      active?: boolean;
      pin?: string;
    } = {};
    if (typeof b.name === 'string') {
      if (b.name.trim().length < 2) {
        res.status(400).json({ error: 'Le nom de l’employé est requis.' });
        return;
      }
      patch.name = b.name;
    }
    if (typeof b.phone === 'string') patch.phone = b.phone;
    if (typeof b.active === 'boolean') patch.active = b.active;
    if (typeof b.pin === 'string' && b.pin.trim() !== '') {
      if (!isValidPinFormat(b.pin.trim())) {
        res.status(400).json({
          error: 'Le code PIN de l’employé doit contenir exactement 4 chiffres.',
        });
        return;
      }
      patch.pin = b.pin.trim();
    }

    try {
      const updated = await updateEmployeeForOwnerUid(req.user!.uid, empId, patch);
      if (!updated) {
        res.status(404).json({ error: 'Employé introuvable.' });
        return;
      }
      const employees = await listEmployeesForOwnerUid(req.user!.uid);
      res.json({ employees });
    } catch (error) {
      console.error('PATCH /api/employees/:id failed:', error);
      res.status(500).json({ error: 'Impossible de modifier l’employé.' });
    }
  },
);

app.delete(
  '/api/employees/:id',
  requireAuth,
  requireOwner,
  async (req: AuthRequest, res) => {
    const empId = Number(req.params.id);
    if (!Number.isInteger(empId) || empId <= 0) {
      res.status(400).json({ error: 'Identifiant employé invalide.' });
      return;
    }
    try {
      const deleted = await deleteEmployeeForOwnerUid(req.user!.uid, empId);
      if (!deleted) {
        res.status(404).json({ error: 'Employé introuvable.' });
        return;
      }
      const employees = await listEmployeesForOwnerUid(req.user!.uid);
      res.json({ employees });
    } catch (error) {
      console.error('DELETE /api/employees/:id failed:', error);
      res.status(500).json({ error: 'Impossible de supprimer l’employé.' });
    }
  },
);

app.post('/api/subscription/pay', requireAuth, requireOwner, async (req: AuthRequest, res) => {
  try {
    const body = req.body ?? {};
    const planId = body.plan;
    const methodId = body.method;
    const phone = typeof body.phone === 'string' ? body.phone : '';

    if (!isValidPlanId(planId)) {
      res.status(400).json({ error: 'Formule d’abonnement invalide.' });
      return;
    }
    if (!isValidPaymentMethodId(methodId)) {
      res.status(400).json({ error: 'Moyen de paiement invalide.' });
      return;
    }
    const phoneErr = validateSubscriptionPhone(methodId, phone, 'fr');
    if (phoneErr) {
      res.status(400).json({ error: phoneErr });
      return;
    }

    const result = await recordSubscriptionPaymentForUid(
      req.user!.uid,
      req.user!.email ?? '',
      planId,
      methodId,
      phone,
    );
    res.status(201).json(result);
  } catch (error) {
    console.error('POST /api/subscription/pay failed:', error);
    res.status(500).json({ error: 'Impossible d’activer l’abonnement.' });
  }
});

app.post('/api/orders', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!(await guardAccess(req, res))) return;

    const b = req.body ?? {};
    const rawPhoto = typeof b.photo === 'string' ? b.photo : '';
    const photo = isSafeImageDataUrl(rawPhoto) ? rawPhoto : '';
    const payload = {
      nom: typeof b.nom === 'string' ? b.nom : '',
      tel: typeof b.tel === 'string' ? b.tel : '',
      habit: typeof b.habit === 'string' ? b.habit : '',
      prix: Number(b.prix),
      paye: Number(b.paye ?? 0),
      date: typeof b.date === 'string' ? b.date : '',
      livre: Boolean(b.livre),
      m: b.m && typeof b.m === 'object' ? b.m : {},
      quantity: b.quantity !== undefined ? Number(b.quantity) : 1,
      pieces: sanitizePieces(b.pieces),
      autres: typeof b.autres === 'string' ? b.autres : '',
      photo,
    };
    const err = validateOrderInput(payload, 'fr');
    if (err) {
      res.status(400).json({ error: err });
      return;
    }
    const created = await createOrderForUid(
      req.user!.uid,
      req.user!.email ?? '',
      payload,
      scopeEmployeeForReq(req),
    );
    res.status(201).json({ order: created });
  } catch (error) {
    console.error('POST /api/orders failed:', error);
    res.status(500).json({ error: 'Impossible d’enregistrer la commande.' });
  }
});

app.put('/api/orders/:id', requireAuth, async (req: AuthRequest, res) => {
  const orderId = Number(req.params.id);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    res.status(400).json({ error: 'Identifiant invalide.' });
    return;
  }
  try {
    if (!(await guardAccess(req, res))) return;

    const b = req.body ?? {};
    const hasPhoto = typeof b.photo === 'string';
    const photo = hasPhoto && isSafeImageDataUrl(b.photo) ? b.photo : '';
    const payload = {
      nom: typeof b.nom === 'string' ? b.nom : '',
      tel: typeof b.tel === 'string' ? b.tel : '',
      habit: typeof b.habit === 'string' ? b.habit : '',
      prix: Number(b.prix),
      paye: Number(b.paye ?? 0),
      date: typeof b.date === 'string' ? b.date : '',
      livre: typeof b.livre === 'boolean' ? b.livre : undefined,
      m: b.m && typeof b.m === 'object' ? b.m : {},
      ...(b.quantity !== undefined ? { quantity: Number(b.quantity) } : {}),
      ...(b.pieces !== undefined ? { pieces: sanitizePieces(b.pieces) } : {}),
      autres: typeof b.autres === 'string' ? b.autres : '',
      ...(hasPhoto ? { photo } : {}),
    };
    const err = validateOrderInput(payload, 'fr');
    if (err) {
      res.status(400).json({ error: err });
      return;
    }
    const updated = await updateOrderForUid(
      req.user!.uid,
      req.user!.email ?? '',
      orderId,
      payload,
      scopeEmployeeForReq(req),
    );
    if (!updated) {
      res.status(404).json({ error: 'Commande introuvable.' });
      return;
    }
    res.json({ order: updated });
  } catch (error) {
    console.error('PUT /api/orders/:id failed:', error);
    res.status(500).json({ error: 'Impossible de modifier la commande.' });
  }
});

app.post(
  '/api/orders/:id/payments',
  requireAuth,
  async (req: AuthRequest, res) => {
    const orderId = Number(req.params.id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      res.status(400).json({ error: 'Identifiant invalide.' });
      return;
    }
    const amount = Number(req.body?.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Vérifiez le montant.' });
      return;
    }
    try {
      if (!(await guardAccess(req, res))) return;

      const result = await recordPaymentForUid(
        req.user!.uid,
        req.user!.email ?? '',
        orderId,
        amount,
        scopeEmployeeForReq(req),
      );
      if (result.error === 'not_found') {
        res.status(404).json({ error: 'Commande introuvable.' });
        return;
      }
      if (result.error === 'invalid_amount') {
        res.status(400).json({ error: 'Vérifiez le montant.' });
        return;
      }
      res.json({ order: result.order });
    } catch (error) {
      console.error('POST /api/orders/:id/payments failed:', error);
      res.status(500).json({ error: 'Impossible d’enregistrer le paiement.' });
    }
  },
);

app.patch(
  '/api/orders/:id/delivered',
  requireAuth,
  async (req: AuthRequest, res) => {
    const orderId = Number(req.params.id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      res.status(400).json({ error: 'Identifiant invalide.' });
      return;
    }
    try {
      if (!(await guardAccess(req, res))) return;

      const updated = await setOrderDeliveredForUid(
        req.user!.uid,
        req.user!.email ?? '',
        orderId,
        Boolean(req.body?.livre),
        scopeEmployeeForReq(req),
      );
      if (!updated) {
        res.status(404).json({ error: 'Commande introuvable.' });
        return;
      }
      res.json({ order: updated });
    } catch (error) {
      console.error('PATCH /api/orders/:id/delivered failed:', error);
      res.status(500).json({ error: 'Impossible de mettre à jour la livraison.' });
    }
  },
);

app.delete('/api/orders/:id', requireAuth, async (req: AuthRequest, res) => {
  const orderId = Number(req.params.id);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    res.status(400).json({ error: 'Identifiant invalide.' });
    return;
  }
  try {
    if (!(await guardAccess(req, res))) return;

    const deleted = await deleteOrderForUid(
      req.user!.uid,
      req.user!.email ?? '',
      orderId,
      scopeEmployeeForReq(req),
    );
    if (!deleted) {
      res.status(404).json({ error: 'Commande introuvable.' });
      return;
    }
    res.json({ ok: true });
  } catch (error) {
    console.error('DELETE /api/orders/:id failed:', error);
    res.status(500).json({ error: 'Impossible de supprimer la commande.' });
  }
});

// Group / Event Lots (Mariage, Fête, Équipe, Uniformes)
app.get('/api/lots', requireAuth, async (req: AuthRequest, res) => {
  try {
    const lotsList = await listLotsForUid(
      req.user!.uid,
      req.user!.email ?? '',
      scopeEmployeeForReq(req),
    );
    res.json({ lots: lotsList });
  } catch (error) {
    console.error('GET /api/lots failed:', error);
    res.status(500).json({ error: 'Impossible de charger les lots.' });
  }
});

app.post('/api/lots', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!(await guardAccess(req, res))) return;
    const b = req.body ?? {};
    const payload = {
      title: typeof b.title === 'string' ? b.title : '',
      eventType: isValidLotEventType(b.eventType) ? b.eventType : ('mariage' as const),
      clientName: typeof b.clientName === 'string' ? b.clientName : '',
      clientPhone: typeof b.clientPhone === 'string' ? b.clientPhone : '',
      totalPieces: Number(b.totalPieces ?? 1),
      totalPrice: Number(b.totalPrice ?? 0),
      paidAmount: Number(b.paidAmount ?? 0),
      dueDate: typeof b.dueDate === 'string' ? b.dueDate : '',
      notes: typeof b.notes === 'string' ? b.notes : '',
      members: sanitizeLotMembers(b.members),
    };
    const err = validateLotInput(payload);
    if (err) {
      res.status(400).json({ error: err });
      return;
    }
    const created = await createLotForUid(
      req.user!.uid,
      req.user!.email ?? '',
      payload,
      scopeEmployeeForReq(req),
    );
    res.status(201).json({ lot: created });
  } catch (error) {
    console.error('POST /api/lots failed:', error);
    res.status(500).json({ error: 'Impossible de créer le lot.' });
  }
});

app.put('/api/lots/:id', requireAuth, async (req: AuthRequest, res) => {
  const lotId = Number(req.params.id);
  if (!Number.isInteger(lotId) || lotId <= 0) {
    res.status(400).json({ error: 'Identifiant de lot invalide.' });
    return;
  }
  try {
    if (!(await guardAccess(req, res))) return;
    const b = req.body ?? {};
    const patch: Record<string, unknown> = {};
    if (typeof b.title === 'string') patch.title = b.title;
    if (isValidLotEventType(b.eventType)) patch.eventType = b.eventType;
    if (typeof b.clientName === 'string') patch.clientName = b.clientName;
    if (typeof b.clientPhone === 'string') patch.clientPhone = b.clientPhone;
    if (b.totalPieces !== undefined) patch.totalPieces = Number(b.totalPieces);
    if (b.totalPrice !== undefined) patch.totalPrice = Number(b.totalPrice);
    if (b.paidAmount !== undefined) patch.paidAmount = Number(b.paidAmount);
    if (typeof b.dueDate === 'string') patch.dueDate = b.dueDate;
    if (typeof b.notes === 'string') patch.notes = b.notes;
    if (b.members !== undefined) patch.members = sanitizeLotMembers(b.members);

    if (
      patch.title !== undefined &&
      patch.clientName !== undefined &&
      patch.totalPieces !== undefined &&
      patch.totalPrice !== undefined &&
      patch.dueDate !== undefined
    ) {
      const err = validateLotInput({
        title: String(patch.title),
        clientName: String(patch.clientName),
        totalPieces: Number(patch.totalPieces),
        totalPrice: Number(patch.totalPrice),
        paidAmount: patch.paidAmount !== undefined ? Number(patch.paidAmount) : 0,
        dueDate: String(patch.dueDate),
      });
      if (err) {
        res.status(400).json({ error: err });
        return;
      }
    }

    const updated = await updateLotForUid(
      req.user!.uid,
      req.user!.email ?? '',
      lotId,
      patch as Parameters<typeof updateLotForUid>[3],
      scopeEmployeeForReq(req),
    );
    if (!updated) {
      res.status(404).json({ error: 'Lot introuvable.' });
      return;
    }
    res.json({ lot: updated });
  } catch (error) {
    console.error('PUT /api/lots/:id failed:', error);
    res.status(500).json({ error: 'Impossible de mettre à jour le lot.' });
  }
});

app.post('/api/lots/:id/payments', requireAuth, async (req: AuthRequest, res) => {
  const lotId = Number(req.params.id);
  if (!Number.isInteger(lotId) || lotId <= 0) {
    res.status(400).json({ error: 'Identifiant de lot invalide.' });
    return;
  }
  const amount = Number(req.body?.amount);
  const note = typeof req.body?.note === 'string' ? req.body.note : '';
  if (!Number.isFinite(amount) || amount <= 0) {
    res.status(400).json({ error: 'Vérifiez le montant.' });
    return;
  }
  try {
    if (!(await guardAccess(req, res))) return;
    const result = await recordLotPaymentForUid(
      req.user!.uid,
      req.user!.email ?? '',
      lotId,
      amount,
      note,
      scopeEmployeeForReq(req),
    );
    if (result.error === 'not_found') {
      res.status(404).json({ error: 'Lot introuvable.' });
      return;
    }
    if (result.error === 'invalid_amount') {
      res.status(400).json({ error: 'Vérifiez le montant.' });
      return;
    }
    res.json({ lot: result.lot });
  } catch (error) {
    console.error('POST /api/lots/:id/payments failed:', error);
    res.status(500).json({ error: 'Impossible d’enregistrer le paiement du lot.' });
  }
});

app.delete('/api/lots/:id', requireAuth, async (req: AuthRequest, res) => {
  const lotId = Number(req.params.id);
  if (!Number.isInteger(lotId) || lotId <= 0) {
    res.status(400).json({ error: 'Identifiant de lot invalide.' });
    return;
  }
  try {
    if (!(await guardAccess(req, res))) return;
    const deleted = await deleteLotForUid(
      req.user!.uid,
      req.user!.email ?? '',
      lotId,
      scopeEmployeeForReq(req),
    );
    if (!deleted) {
      res.status(404).json({ error: 'Lot introuvable.' });
      return;
    }
    res.json({ ok: true });
  } catch (error) {
    console.error('DELETE /api/lots/:id failed:', error);
    res.status(500).json({ error: 'Impossible de supprimer le lot.' });
  }
});

app.post('/api/import', requireAuth, requireOwner, async (req: AuthRequest, res) => {
  try {
    const parsed = parseBackupJson(JSON.stringify(req.body ?? {}));
    if (!parsed) {
      res.status(400).json({ error: 'Ce fichier n’est pas une sauvegarde.' });
      return;
    }
    const merged = await importOrdersForUid(
      req.user!.uid,
      req.user!.email ?? '',
      parsed.cmd,
      parsed.atelier,
      isValidLang(req.body?.lang) ? req.body.lang : undefined,
    );
    res.json(merged);
  } catch (error) {
    console.error('POST /api/import failed:', error);
    res.status(500).json({ error: 'Impossible d’importer la sauvegarde.' });
  }
});

async function startServer() {
  const isProd = process.env['NODE_ENV'] === 'production';

  if (isProd) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false, watch: null },
      appType: 'spa',
    });

    // Vite 8's /@vite/client still opens a WebSocket toward port 24678 even when
    // server.hmr and server.ws are false, which fails behind the reverse proxy
    // with "WebSocket closed without opened." Stub out wsTransport inside the
    // transformed client module so CSS injection, React refresh helpers, and
    // callers like vite-plugin-pwa's import.meta.hot.send() keep working cleanly
    // without opening a socket or throwing SendBeforeConnectError.
    app.get('/@vite/client', async (req, res, next) => {
      try {
        const transformed = await vite.transformRequest(req.originalUrl);
        if (!transformed) {
          next();
          return;
        }
        const patched = transformed.code
          .replace(
            'console.debug("[vite] connecting...");',
            '/* vite HMR disabled */',
          )
          .replace(
            /await wsTransport\.connect\(handlers\);/g,
            'return;',
          )
          .replace(
            /await wsTransport\.disconnect\(\);/,
            'return;',
          )
          .replace(
            /wsTransport\.send\(data\);/,
            'return Promise.resolve();',
          );
        res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.status(200).send(patched);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Cahier du tailleur running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
