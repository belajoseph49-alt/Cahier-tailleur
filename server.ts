import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';
import { fileURLToPath } from 'url';
import {
  SESSION_COOKIE_NAME,
  extractCookieValue,
  isAdminUser,
  isAllowedCorsOrigin,
  requireAdmin,
  requireAuth,
  requireOwner,
  type AuthRequest,
} from './src/middleware/auth.ts';
import { GoogleGenAI } from '@google/genai';
import {
  TRY_ON_DAILY_PER_WORKSHOP,
  TRY_ON_DAILY_TOTAL,
  TRY_ON_DEFAULT_MODEL,
  buildTryOnParts,
  extractImageDataUrl,
  parseTryOnRequest,
} from './src/utils/tryOn.ts';
import { formatSseFrame, realtimeBus } from './src/lib/realtimeBus.ts';
import {
  addAdminEmail,
  adminApproveSubscriptionPayment,
  adminCreateWorkshop,
  adminDeleteWorkshop,
  adminExtendUserSubscription,
  adminRejectSubscriptionPayment,
  adminSetUserPin,
  adminSetUserSuspended,
  adminUnlockAndRevokeSessions,
  adminUpdateWorkshopProfile,
  checkUserAccessStatus,
  composeStructuredAddress,
  createAppAnnouncement,
  createLotForUid,
  createOrderForUid,
  deleteAppAnnouncement,
  deleteLotForUid,
  deleteOrderForUid,
  deleteSavedClientForUid,
  getAdminDiagnostics,
  getAdminOverview,
  getAppDistributionSettings,
  getAtelierDataForUid,
  getAtelierProStateForUid,
  getLatestAppAnnouncement,
  getPaymentSettings,
  getWorkshopById,
  importOrdersForUid,
  listAppAnnouncements,
  listLotsForUid,
  recordLotPaymentForUid,
  recordPaymentForUid,
  recordSubscriptionPaymentForUid,
  removeAdminEmailById,
  runAdminMaintenanceCleanup,
  saveAppDistributionSettings,
  saveAtelierProStateForUid,
  setOrderDeliveredForUid,
  updateLotForUid,
  updateOrderForUid,
  updateUserSettings,
  upsertPaymentSettings,
  upsertSavedClientForUid,
  type EmployeeScope,
} from './src/db/atelier.ts';
import {
  ingestAdminMobileMoneySms,
  paymentNotice,
  listMobileMoneyReceipts,
  verifyClientSubscriptionSms,
} from './src/db/mobileMoney.ts';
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
  verifyManualSessionToken,
  verifyUserPinLogin,
} from './src/db/authAccounts.ts';
import {
  SESSION_TTL_MS,
  isManualSessionToken,
  isValidAuthCodeFormat,
  isValidPinFormat,
} from './src/utils/authCrypto.ts';
import {
  agentCreateTailorWorkshop,
  attributeUserReferralByCode,
  attributeUserReferralDetailed,
  cleanupExpiredAgentSessions,
  createFieldAgent,
  deleteFieldAgent,
  getAgentDashboard,
  listFieldAgentsForAdmin,
  revokeAgentSessionToken,
  updateFieldAgent,
  verifyAgentSessionToken,
  verifyFieldAgentLogin,
  type AgentSessionIdentity,
} from './src/db/fieldAgents.ts';
import { addExpense, getMonthFinance, recordAgentPay } from './src/db/finance.ts';
import { disconnectDevice, listAdminActions, listConnectedDevices, logAdminAction } from './src/db/adminSecurity.ts';
import { isMonthKey, parseExpense } from './src/utils/finance.ts';
import {
  DEFAULT_APK_FILENAME,
  isSafePublicHttpsUrl,
  resolveApkDistributionInput,
  sanitizeApkDownloadUrl,
} from './src/utils/installLink.ts';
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
import {
  isAllowedModelImageHost,
  translateQueryForWebSearch,
  type ModelWebStyleId,
  type WebModelResult,
} from './src/utils/modelWebSearch.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
const PORT = Number(process.env['PORT'] || 3000);

function isSecureRequest(req: express.Request): boolean {
  if (req.secure) return true;
  const xfProto = req.headers['x-forwarded-proto'];
  if (typeof xfProto === 'string' && xfProto.split(',')[0].trim().toLowerCase() === 'https') {
    return true;
  }
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin.toLowerCase() : '';
  return origin.startsWith('https://');
}

function setManualSessionCookie(
  req: express.Request,
  res: express.Response,
  token: string,
): void {
  const secure = isSecureRequest(req);
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSec}`,
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) {
    parts.push('Secure');
  }
  res.append('Set-Cookie', parts.join('; '));
}

function clearManualSessionCookie(req: express.Request, res: express.Response): void {
  const secure = isSecureRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) {
    parts.push('Secure');
  }
  res.append('Set-Cookie', parts.join('; '));
}

// Strict origin-allowlisted CORS for installed Capacitor Android/iOS APKs (never wildcard *)
app.use('/api', (req, res, next) => {
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin : '';
  if (origin && isAllowedCorsOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader(
      'Access-Control-Allow-Methods',
      'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    );
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Authorization, Content-Type, X-Referral-Code, X-Requested-With, Cache-Control',
    );
    res.setHeader('Access-Control-Max-Age', '86400');
  }
  if (req.method === 'OPTIONS') {
    if (!origin || isAllowedCorsOrigin(origin)) {
      res.status(204).end();
      return;
    }
    res.status(403).end();
    return;
  }
  next();
});

app.use(express.json({ limit: '4mb' }));

// Journal: every change an administrator made successfully.
app.use('/api/admin', (req: AuthRequest, res, next) => {
  if (req.method === 'GET' || req.method === 'OPTIONS') return next();
  const action = `${req.method} ${req.path}`;
  res.on('finish', () => {
    const email = req.user?.email;
    if (!email || res.statusCode >= 400) return;
    logAdminAction(email, action).catch((error) => console.error('admin journal failed:', error));
  });
  next();
});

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

const APP_VERSION_NAME = (() => {
  try {
    const pkgPath = path.resolve(process.cwd(), 'package.json');
    if (fs.existsSync(pkgPath)) {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as { version?: unknown };
      if (typeof pkg.version === 'string' && pkg.version.trim()) {
        return pkg.version.trim();
      }
    }
  } catch {
    // ignore read failure
  }
  return '2.1.0';
})();

const APP_BUILD_VERSION = (() => {
  try {
    const distHtml = path.resolve(process.cwd(), 'dist', 'index.html');
    if (fs.existsSync(distHtml)) {
      const content = fs.readFileSync(distHtml);
      return `${APP_VERSION_NAME}-${crypto.createHash('sha256').update(content).digest('hex').slice(0, 12)}`;
    }
  } catch {
    // fallback to boot timestamp
  }
  return `${APP_VERSION_NAME}-dev-${Date.now()}`;
})();

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/app-version', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.json({ version: APP_BUILD_VERSION, versionName: APP_VERSION_NAME });
});

app.get('/api/announcements/latest', async (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  try {
    const announcement = await getLatestAppAnnouncement();
    res.json({ announcement });
  } catch (error) {
    console.error('GET /api/announcements/latest failed:', error);
    res.json({ announcement: null });
  }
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
      error: 'Votre essai gratuit d’un mois est terminé.',
      code: 'expired',
    });
    return false;
  }
  return true;
}

function getLocalApkFilePath(): string | null {
  const candidates = [
    path.resolve(__dirname, 'public', 'downloads', DEFAULT_APK_FILENAME),
    path.resolve(__dirname, 'dist', 'downloads', DEFAULT_APK_FILENAME),
  ];
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return candidate;
      }
    } catch {
      // ignore fs errors
    }
  }
  return null;
}

app.get('/downloads/cahier-du-tailleur.apk', (_req, res) => {
  const filePath = getLocalApkFilePath();
  if (!filePath) {
    res.status(404).json({ error: 'Fichier APK non encore placé sur le serveur.' });
    return;
  }
  res.setHeader('Content-Type', 'application/vnd.android.package-archive');
  res.setHeader('Content-Disposition', `attachment; filename="${DEFAULT_APK_FILENAME}"`);
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(filePath);
});

interface ApkAvailabilityCache {
  url: string;
  available: boolean;
  httpStatus: number;
  checkedAt: number;
}

const APK_AVAILABILITY_TTL_MS = 30_000;
let apkAvailabilityCache: ApkAvailabilityCache | null = null;

async function resolveCurrentApkConfig(): Promise<{
  apkUrl: string;
  githubRepo: string;
  source: 'local' | 'admin' | 'env' | 'none';
  updatedAt: string | null;
}> {
  const localApk = getLocalApkFilePath();
  const dbConfig = await getAppDistributionSettings();
  const envApk = sanitizeApkDownloadUrl(
    process.env['ANDROID_APK_URL'] || process.env['VITE_ANDROID_APK_URL'] || '',
  );

  if (localApk) {
    return {
      apkUrl: `/downloads/${DEFAULT_APK_FILENAME}`,
      githubRepo: dbConfig.githubRepo || '',
      source: 'local',
      updatedAt: dbConfig.updatedAt,
    };
  }

  const dbApk = sanitizeApkDownloadUrl(dbConfig.apkUrl);
  if (dbApk) {
    return {
      apkUrl: dbApk,
      githubRepo: dbConfig.githubRepo || '',
      source: 'admin',
      updatedAt: dbConfig.updatedAt,
    };
  }

  return {
    apkUrl: envApk || '',
    githubRepo: dbConfig.githubRepo || '',
    source: envApk ? 'env' : 'none',
    updatedAt: dbConfig.updatedAt,
  };
}

async function fetchSafePublicHttps(
  initialUrl: string,
  method: 'GET' | 'HEAD',
  signal: AbortSignal,
  maxHops = 4,
): Promise<Response | null> {
  let currentUrl = initialUrl;
  for (let hop = 0; hop <= maxHops; hop++) {
    if (!isSafePublicHttpsUrl(currentUrl)) {
      return null;
    }
    const response = await fetch(currentUrl, {
      method,
      redirect: 'manual',
      signal,
      headers: { 'User-Agent': 'cahier-du-tailleur' },
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) return null;
      currentUrl = new URL(location, currentUrl).toString();
      continue;
    }
    return response;
  }
  return null;
}

async function probeApkAvailability(
  apkUrl: string,
  forceRefresh = false,
): Promise<{ available: boolean; httpStatus: number }> {
  if (!apkUrl) return { available: false, httpStatus: 404 };
  if (apkUrl.startsWith('/downloads/')) {
    const exists = Boolean(getLocalApkFilePath());
    return { available: exists, httpStatus: exists ? 200 : 404 };
  }

  const now = Date.now();
  if (
    !forceRefresh &&
    apkAvailabilityCache &&
    apkAvailabilityCache.url === apkUrl &&
    now - apkAvailabilityCache.checkedAt < APK_AVAILABILITY_TTL_MS
  ) {
    return {
      available: apkAvailabilityCache.available,
      httpStatus: apkAvailabilityCache.httpStatus,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetchSafePublicHttps(apkUrl, 'HEAD', controller.signal);
    if (!res) {
      apkAvailabilityCache = { url: apkUrl, available: false, httpStatus: 0, checkedAt: now };
      return { available: false, httpStatus: 0 };
    }
    const available = res.ok;
    const httpStatus = res.status;
    apkAvailabilityCache = { url: apkUrl, available, httpStatus, checkedAt: now };
    return { available, httpStatus };
  } catch {
    apkAvailabilityCache = { url: apkUrl, available: false, httpStatus: 0, checkedAt: now };
    return { available: false, httpStatus: 0 };
  } finally {
    clearTimeout(timer);
  }
}

app.get('/api/app-distribution', async (req, res) => {
  try {
    const config = await resolveCurrentApkConfig();
    const fresh = req.query['fresh'] === '1' || req.query['fresh'] === 'true';
    const shouldCheck = req.query['check'] === '1' || req.query['check'] === 'true' || fresh;

    let available: boolean | undefined;
    let httpStatus: number | undefined;
    if (shouldCheck && config.apkUrl) {
      const probe = await probeApkAvailability(config.apkUrl, fresh);
      available = probe.available;
      httpStatus = probe.httpStatus;
    }

    res.json({
      apkUrl: config.apkUrl || null,
      downloadUrl: config.apkUrl ? '/api/app-distribution/download' : null,
      githubRepo: config.githubRepo,
      source: config.source,
      updatedAt: config.updatedAt,
      ...(available !== undefined ? { available, httpStatus } : {}),
    });
  } catch (error) {
    console.error('GET /api/app-distribution failed:', error);
    const fallback = sanitizeApkDownloadUrl(
      process.env['ANDROID_APK_URL'] || process.env['VITE_ANDROID_APK_URL'] || '',
    );
    res.json({
      apkUrl: fallback || null,
      downloadUrl: fallback ? '/api/app-distribution/download' : null,
      githubRepo: '',
      source: fallback ? 'env' : 'none',
    });
  }
});

app.get('/api/app-distribution/download', async (_req, res) => {
  try {
    const localApk = getLocalApkFilePath();
    if (localApk) {
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader('Content-Disposition', `attachment; filename="${DEFAULT_APK_FILENAME}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(localApk);
      return;
    }

    const config = await resolveCurrentApkConfig();
    const remoteUrl = sanitizeApkDownloadUrl(config.apkUrl);
    if (!remoteUrl || remoteUrl.startsWith('/downloads/')) {
      res.status(404).json({
        error: 'Aucun fichier APK Android n’est encore configuré.',
        code: 'apk_not_configured',
      });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30_000);
    try {
      const upstream = await fetchSafePublicHttps(remoteUrl, 'GET', controller.signal);
      if (!upstream) {
        res.status(400).json({
          error: 'Le lien APK redirige vers une adresse non autorisée.',
          code: 'apk_redirect_blocked',
        });
        return;
      }

      if (!upstream.ok || !upstream.body) {
        apkAvailabilityCache = {
          url: remoteUrl,
          available: false,
          httpStatus: upstream.status,
          checkedAt: Date.now(),
        };
        res.status(upstream.status === 404 ? 404 : 502).json({
          error:
            upstream.status === 404
              ? 'Le fichier APK n’est pas encore accessible sur GitHub (dépôt privé ou compilation en attente).'
              : 'Impossible de récupérer le fichier APK pour le moment.',
          code: 'apk_unavailable',
          httpStatus: upstream.status,
        });
        return;
      }

      apkAvailabilityCache = {
        url: remoteUrl,
        available: true,
        httpStatus: upstream.status,
        checkedAt: Date.now(),
      };

      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader('Content-Disposition', `attachment; filename="${DEFAULT_APK_FILENAME}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store');
      const contentLength = upstream.headers.get('content-length');
      if (contentLength) {
        res.setHeader('Content-Length', contentLength);
      }

      const nodeStream = Readable.fromWeb(
        upstream.body as unknown as import('stream/web').ReadableStream,
      );
      nodeStream.on('error', (streamErr) => {
        console.error('APK proxy stream error:', streamErr);
        if (!res.headersSent) {
          res.status(502).end();
        } else {
          res.destroy(streamErr);
        }
      });
      nodeStream.pipe(res);
    } finally {
      clearTimeout(timer);
    }
  } catch (error) {
    console.error('GET /api/app-distribution/download failed:', error);
    if (!res.headersSent) {
      res.status(502).json({
        error: 'Impossible de télécharger le fichier APK pour le moment.',
        code: 'apk_download_failed',
      });
    }
  }
});

app.put('/api/admin/app-distribution', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const rawGithubRepo =
      typeof req.body?.githubRepo === 'string' ? req.body.githubRepo.trim() : '';
    const rawApkUrl =
      typeof req.body?.apkUrl === 'string' ? req.body.apkUrl.trim() : '';

    apkAvailabilityCache = null;

    if (!rawGithubRepo && !rawApkUrl) {
      const cleared = await saveAppDistributionSettings({
        apkUrl: '',
        githubRepo: '',
        updatedBy: req.user!.email || req.user!.uid,
      });
      realtimeBus.publish(
        {
          type: 'distribution:updated',
          actor: 'admin',
          message: 'Configuration APK mise à jour.',
        },
        { admin: true, allUsers: true },
      );
      res.json({
        apkUrl: null,
        downloadUrl: null,
        githubRepo: cleared.githubRepo,
        updatedAt: cleared.updatedAt,
      });
      return;
    }

    const resolved = resolveApkDistributionInput({
      githubRepo: rawGithubRepo,
      apkUrl: rawApkUrl,
    });

    if (!resolved.apkUrl) {
      res.status(400).json({
        error:
          'Indiquez un dépôt GitHub valide (ex. moncompte/cahier-du-tailleur) ou un lien HTTPS vers le fichier .apk.',
      });
      return;
    }

    const saved = await saveAppDistributionSettings({
      apkUrl: resolved.apkUrl,
      githubRepo: resolved.githubRepo,
      updatedBy: req.user!.email || req.user!.uid,
    });

    const probe = await probeApkAvailability(saved.apkUrl, true);

    realtimeBus.publish(
      {
        type: 'distribution:updated',
        actor: 'admin',
        message: 'Lien APK Android mis à jour instantanément.',
      },
      { admin: true, allUsers: true },
    );

    res.json({
      apkUrl: saved.apkUrl,
      downloadUrl: '/api/app-distribution/download',
      githubRepo: saved.githubRepo,
      updatedAt: saved.updatedAt,
      available: probe.available,
      httpStatus: probe.httpStatus,
    });
  } catch (error) {
    console.error('PUT /api/admin/app-distribution failed:', error);
    res.status(500).json({ error: 'Impossible d’enregistrer le lien APK Android.' });
  }
});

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

    const referralCode =
      typeof req.body?.referralCode === 'string'
        ? req.body.referralCode
        : typeof req.headers['x-referral-code'] === 'string'
          ? req.headers['x-referral-code']
          : '';
    if (result.role !== 'employee' && referralCode) {
      const ownerRow = await findUserByEmail(result.email);
      if (ownerRow) {
        const linked = await attributeUserReferralDetailed(ownerRow.id, referralCode).catch(
          () => null,
        );
        if (linked && linked.status === 'linked') {
          realtimeBus.publish(
            {
              type: 'referral:linked',
              actor: 'user',
              agentId: linked.agentId,
              userEmail: result.email,
            },
            { admin: true, agentId: linked.agentId, userEmail: result.email },
          );
        }
      }
    }

    // Même identité que celle que verront les routes protégées (e-mail vérifié ou non).
    const identity =
      result.role === 'employee' ? null : await verifyManualSessionToken(result.token);
    const admin = identity ? await isAdminUser(identity) : false;

    setManualSessionCookie(req, res, result.token);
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

    const referralCode =
      typeof req.body?.referralCode === 'string'
        ? req.body.referralCode
        : typeof req.headers['x-referral-code'] === 'string'
          ? req.headers['x-referral-code']
          : '';
    const rawSignupPhone =
      typeof req.body?.atelierPhone === 'string' ? req.body.atelierPhone.trim() : '';
    if (referralCode || rawSignupPhone) {
      const createdUser = await findUserByEmail(result.email);
      if (createdUser) {
        if (referralCode) {
          await attributeUserReferralByCode(createdUser.id, referralCode).catch(() => {});
        }
        if (rawSignupPhone && !createdUser.atelierPhone) {
          await updateUserSettings(result.uid, result.email, {
            atelierPhone: rawSignupPhone,
          }).catch(() => {});
        }
      }
    }

    const admin = await isAdminUser({
      uid: result.uid,
      email: result.email,
      email_verified: true,
      authMethod: 'code',
      role: 'owner',
    });

    setManualSessionCookie(req, res, result.token);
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

app.post('/api/auth/logout', async (req: AuthRequest, res) => {
  try {
    const authHeader = req.headers.authorization;
    const bearer =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice('Bearer '.length).trim()
        : '';
    const cookieToken = extractCookieValue(req.headers.cookie, SESSION_COOKIE_NAME) ?? '';
    const manualToken = isManualSessionToken(bearer)
      ? bearer
      : isManualSessionToken(cookieToken)
        ? cookieToken
        : '';
    if (manualToken) {
      await revokeManualSessionToken(manualToken).catch(() => {});
    }
    clearManualSessionCookie(req, res);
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
    const referralCode =
      typeof req.headers['x-referral-code'] === 'string'
        ? req.headers['x-referral-code']
        : '';
    if (!isEmployee && referralCode && req.user?.email) {
      const ownerRow = await findUserByEmail(req.user.email);
      if (ownerRow) {
        const linked = await attributeUserReferralDetailed(ownerRow.id, referralCode).catch(
          () => null,
        );
        if (linked && linked.status === 'linked') {
          realtimeBus.publish(
            {
              type: 'referral:linked',
              actor: 'user',
              agentId: linked.agentId,
              userEmail: req.user.email,
            },
            { admin: true, agentId: linked.agentId, userUid: req.user!.uid },
          );
        }
      }
    }
    const security = isEmployee
      ? { hasPin: true, pinUpdatedAt: null, emailDeliveryConfigured: false }
      : await getUserSecurityStatus(req.user!.uid);
    const [employees, lotsList, atelierPro] = await Promise.all([
      isEmployee ? Promise.resolve([]) : listEmployeesForOwnerUid(req.user!.uid),
      listLotsForUid(req.user!.uid, req.user!.email ?? '', scopeEmployee),
      getAtelierProStateForUid(req.user!.uid, req.user!.email ?? ''),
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
      atelierPro,
    });
  } catch (error) {
    console.error('GET /api/atelier failed:', error);
    res.status(500).json({ error: 'Impossible de charger vos commandes.' });
  }
});

app.get('/api/atelier-pro', requireAuth, async (req: AuthRequest, res) => {
  try {
    const atelierPro = await getAtelierProStateForUid(req.user!.uid, req.user!.email ?? '');
    res.json({ atelierPro });
  } catch (error) {
    console.error('GET /api/atelier-pro failed:', error);
    res.status(500).json({ error: 'Impossible de charger les données Atelier Pro.' });
  }
});

app.put('/api/atelier-pro', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!(await guardAccess(req, res))) return;
    const isEmployee = req.user!.role === 'employee';
    const b = req.body && typeof req.body === 'object' ? req.body : {};
    const saved = await saveAtelierProStateForUid(
      req.user!.uid,
      req.user!.email ?? '',
      {
        currency: b.currency,
        orderMeta: b.orderMeta,
        expenses: b.expenses,
        stockItems: b.stockItems,
        workerAdvances: b.workerAdvances,
        measurementHistory: b.measurementHistory,
      },
      { employeeOnlyOrderMeta: isEmployee },
    );
    realtimeBus.publish(
      {
        type: 'atelier-pro:updated',
        actor: isEmployee ? 'employee' : 'user',
      },
      { userUid: req.user!.uid },
    );
    res.json({ atelierPro: saved });
  } catch (error) {
    console.error('PUT /api/atelier-pro failed:', error);
    res.status(500).json({ error: 'Impossible d’enregistrer les données Atelier Pro.' });
  }
});

// Authenticated live SSE stream for users and admins (instant system updates)
app.get('/api/realtime/stream', requireAuth, async (req: AuthRequest, res) => {
  try {
    const isAdmin = req.user?.role !== 'employee' && (await isAdminUser(req.user));
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    res.write(formatSseFrame('ready', { ok: true, isAdmin }));

    const unsubscribe = realtimeBus.subscribe({
      kind: 'user',
      uid: req.user!.uid,
      email: req.user!.email ?? '',
      isAdmin,
      send: (chunk) => {
        res.write(chunk);
      },
    });
    const keepalive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepalive);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(keepalive);
      unsubscribe();
    });
  } catch (error) {
    console.error('GET /api/realtime/stream failed:', error);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Flux temps réel indisponible.' });
    }
  }
});

app.post('/api/referral/apply', requireAuth, requireOwner, async (req: AuthRequest, res) => {
  try {
    const rawCode = typeof req.body?.referralCode === 'string' ? req.body.referralCode : '';
    if (!rawCode.trim()) {
      res.status(400).json({ error: 'Saisissez un code de parrainage agent.' });
      return;
    }
    const ownerRow = req.user?.email ? await findUserByEmail(req.user.email) : null;
    if (!ownerRow) {
      res.status(404).json({ error: 'Compte introuvable.' });
      return;
    }
    const result = await attributeUserReferralDetailed(ownerRow.id, rawCode);
    if (result.status === 'linked') {
      realtimeBus.publish(
        {
          type: 'referral:linked',
          actor: 'user',
          agentId: result.agentId,
          userEmail: req.user?.email ?? '',
        },
        { admin: true, agentId: result.agentId, userUid: req.user!.uid },
      );
      res.json({
        ok: true,
        agentName: result.agentName,
        agentCode: result.agentCode,
        message: `Compte rattaché au code agent ${result.agentCode} (${result.agentName}).`,
      });
      return;
    }
    if (result.status === 'already_linked') {
      res.status(409).json({ error: 'Ce compte est déjà rattaché à un agent terrain.' });
      return;
    }
    if (result.status === 'window_expired') {
      res.status(400).json({
        error: 'Le délai de rattachement (7 jours après inscription) est dépassé.',
      });
      return;
    }
    res.status(404).json({ error: 'Code agent introuvable ou inactif.' });
  } catch (error) {
    console.error('POST /api/referral/apply failed:', error);
    res.status(500).json({ error: 'Impossible d’enregistrer le code de parrainage.' });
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
    const atelierCountry =
      typeof body.atelierCountry === 'string' ? body.atelierCountry : undefined;
    const atelierCity =
      typeof body.atelierCity === 'string' ? body.atelierCity : undefined;
    const atelierNeighborhood =
      typeof body.atelierNeighborhood === 'string'
        ? body.atelierNeighborhood
        : undefined;
    const atelierStreet =
      typeof body.atelierStreet === 'string' ? body.atelierStreet : undefined;
    const atelierLat =
      typeof body.atelierLat === 'string' ? body.atelierLat : undefined;
    const atelierLng =
      typeof body.atelierLng === 'string' ? body.atelierLng : undefined;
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
        atelierCountry,
        atelierCity,
        atelierNeighborhood,
        atelierStreet,
        atelierLat,
        atelierLng,
        lang,
      },
    );
    const ownerRow = req.user?.email
      ? await findUserByEmail(req.user.email).catch(() => null)
      : null;
    realtimeBus.publish(
      {
        type: 'workshop:updated',
        actor: 'user',
        userEmail: req.user?.email ?? '',
      },
      {
        admin: true,
        userUid: req.user!.uid,
        agentId: ownerRow?.recruitedByAgentId ?? null,
      },
    );
    res.json(updated);
  } catch (error) {
    console.error('PUT /api/settings failed:', error);
    res.status(500).json({ error: 'Impossible d’enregistrer les paramètres.' });
  }
});

// Server-side Google Maps Geocoding helper (avoids browser CORS issues and keeps REST key server-side)
interface ParsedGeoComponents {
  country: string;
  city: string;
  neighborhood: string;
  street: string;
  formattedAddress: string;
  lat: string;
  lng: string;
}

function parseGoogleGeocodeResult(result: {
  formatted_address?: string;
  geometry?: { location?: { lat?: number; lng?: number } };
  address_components?: Array<{ long_name?: string; types?: string[] }>;
}): ParsedGeoComponents {
  const comps = Array.isArray(result.address_components) ? result.address_components : [];
  const pick = (...types: string[]) => {
    for (const t of types) {
      const found = comps.find((c) => Array.isArray(c.types) && c.types.includes(t));
      if (found?.long_name) return found.long_name;
    }
    return '';
  };
  const country = pick('country');
  const city = pick('locality', 'administrative_area_level_2', 'administrative_area_level_1');
  const neighborhood = pick(
    'sublocality_level_1',
    'sublocality',
    'neighborhood',
    'administrative_area_level_3',
  );
  const route = pick('route');
  const streetNumber = pick('street_number');
  const street = [streetNumber, route].filter(Boolean).join(' ').trim();
  const latNum = result.geometry?.location?.lat;
  const lngNum = result.geometry?.location?.lng;
  return {
    country,
    city,
    neighborhood,
    street,
    formattedAddress: result.formatted_address ?? '',
    lat: typeof latNum === 'number' && Number.isFinite(latNum) ? String(Number(latNum.toFixed(6))) : '',
    lng: typeof lngNum === 'number' && Number.isFinite(lngNum) ? String(Number(lngNum.toFixed(6))) : '',
  };
}

function getServerMapsApiKey(): string {
  return (
    process.env['GOOGLE_MAPS_API_KEY'] ||
    process.env['VITE_GOOGLE_MAPS_API_KEY'] ||
    ''
  ).trim();
}

// Essayage sur photo : les photos sont transmises à Gemini, jamais enregistrées ni journalisées.
app.post('/api/try-on', requireAuth, async (req: AuthRequest, res) => {
  if (!(await guardAccess(req, res))) return;
  const parsed = parseTryOnRequest(req.body);
  if ('error' in parsed) {
    res.status(400).json({ error: parsed.error });
    return;
  }
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(503).json({ error: 'L’essayage n’est pas encore activé.' });
    return;
  }
  const day = 24 * 60 * 60 * 1000;
  // Chaque image est payante : plafond par compte puis plafond global.
  if (
    !checkRateLimit(`tryon:${req.user!.uid}`, TRY_ON_DAILY_PER_WORKSHOP, day) ||
    !checkRateLimit('tryon:total', TRY_ON_DAILY_TOTAL, day)
  ) {
    res.status(429).json({ error: 'Limite d’essayages du jour atteinte. Revenez demain.' });
    return;
  }
  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: process.env.TRYON_MODEL || TRY_ON_DEFAULT_MODEL,
      contents: [{ role: 'user', parts: buildTryOnParts(parsed.input) }],
      config: { responseModalities: ['IMAGE'] },
    });
    const image = extractImageDataUrl(response);
    if (!image) {
      res.status(422).json({ error: 'L’IA n’a pas pu habiller cette photo. Essayez une autre photo.' });
      return;
    }
    res.json({ image });
  } catch (error) {
    console.error('POST /api/try-on failed:', error instanceof Error ? error.message : 'unknown');
    res.status(502).json({ error: 'Le service d’essayage de Google est indisponible pour le moment.' });
  }
});

app.post('/api/geocode/reverse', requireAuth, async (req: AuthRequest, res) => {
  const lat = Number(req.body?.lat);
  const lng = Number(req.body?.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    res.status(400).json({ error: 'Coordonnées géographiques invalides.' });
    return;
  }
  const apiKey = getServerMapsApiKey();
  if (!apiKey) {
    res.status(503).json({ error: 'Service de géolocalisation indisponible.' });
    return;
  }
  try {
    const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${encodeURIComponent(
      `${lat},${lng}`,
    )}&language=fr&key=${encodeURIComponent(apiKey)}`;
    const upstream = await fetch(url);
    if (upstream.status === 429) {
      res.status(429).json({
        error: 'Quota Google Maps atteint temporairement.',
        code: 'OVER_QUERY_LIMIT',
      });
      return;
    }
    const payload = (await upstream.json()) as {
      status?: string;
      results?: Array<{
        formatted_address?: string;
        geometry?: { location?: { lat?: number; lng?: number } };
        address_components?: Array<{ long_name?: string; types?: string[] }>;
      }>;
    };
    if (payload.status === 'OVER_QUERY_LIMIT' || payload.status === 'OVER_DAILY_LIMIT') {
      res.status(429).json({
        error: 'Quota Google Maps atteint temporairement.',
        code: 'OVER_QUERY_LIMIT',
      });
      return;
    }
    if (payload.status !== 'OK' || !payload.results || payload.results.length === 0) {
      res.json({
        country: '',
        city: '',
        neighborhood: '',
        street: '',
        formattedAddress: '',
        lat: String(Number(lat.toFixed(6))),
        lng: String(Number(lng.toFixed(6))),
      });
      return;
    }
    const parsed = parseGoogleGeocodeResult(payload.results[0]);
    res.json({
      ...parsed,
      lat: parsed.lat || String(Number(lat.toFixed(6))),
      lng: parsed.lng || String(Number(lng.toFixed(6))),
    });
  } catch (error) {
    console.error('POST /api/geocode/reverse failed:', error);
    res.status(500).json({ error: 'Impossible d’identifier cette adresse.' });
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

app.post('/api/admin/users', requireAuth, requireAdmin, async (req, res) => {
  const b = req.body ?? {};
  const rawEmail = typeof b.email === 'string' ? b.email : '';
  const emailErr = validateAdminEmail(rawEmail, 'fr');
  if (emailErr) {
    res.status(400).json({ error: emailErr });
    return;
  }
  const atelierName = typeof b.atelierName === 'string' ? b.atelierName.trim() : '';
  if (!atelierName) {
    res.status(400).json({ error: 'Indiquez le nom de l’atelier.' });
    return;
  }
  const atelierPhone = typeof b.atelierPhone === 'string' ? b.atelierPhone.trim() : '';
  const lang = typeof b.lang === 'string' && isValidLang(b.lang) ? b.lang : 'fr';
  const pin = typeof b.pin === 'string' ? b.pin.trim() : '';
  if (pin && !isValidPinFormat(pin)) {
    res.status(400).json({ error: 'Le code PIN doit contenir exactement 4 chiffres.' });
    return;
  }
  const initialPlan =
    b.initialPlan === 'trial' || isValidPlanId(b.initialPlan)
      ? b.initialPlan
      : 'trial';

  try {
    const result = await adminCreateWorkshop({
      email: rawEmail,
      atelierName,
      atelierPhone,
      lang,
      pin: pin || undefined,
      initialPlan,
    });
    if (result.status === 'exists') {
      res.status(409).json({ error: 'Un atelier existe déjà avec cette adresse e-mail.' });
      return;
    }
    const overview = await getAdminOverview();
    realtimeBus.publish(
      { type: 'workshop:created', actor: 'admin', userEmail: rawEmail },
      { admin: true },
    );
    res.status(201).json(overview);
  } catch (error) {
    console.error('POST /api/admin/users failed:', error);
    res.status(500).json({ error: 'Impossible de créer cet atelier.' });
  }
});

app.patch(
  '/api/admin/users/:id/profile',
  requireAuth,
  requireAdmin,
  async (req, res) => {
    const targetId = Number(req.params.id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      res.status(400).json({ error: 'Identifiant invalide.' });
      return;
    }
    const b = req.body ?? {};
    const atelierName = typeof b.atelierName === 'string' ? b.atelierName.trim() : undefined;
    const atelierPhone = typeof b.atelierPhone === 'string' ? b.atelierPhone.trim() : undefined;
    const atelierCountry = typeof b.atelierCountry === 'string' ? b.atelierCountry.trim() : undefined;
    const atelierCity = typeof b.atelierCity === 'string' ? b.atelierCity.trim() : undefined;
    const atelierNeighborhood =
      typeof b.atelierNeighborhood === 'string' ? b.atelierNeighborhood.trim() : undefined;
    const atelierStreet = typeof b.atelierStreet === 'string' ? b.atelierStreet.trim() : undefined;
    const atelierLat = typeof b.atelierLat === 'string' ? b.atelierLat.trim() : undefined;
    const atelierLng = typeof b.atelierLng === 'string' ? b.atelierLng.trim() : undefined;
    const lang = typeof b.lang === 'string' && isValidLang(b.lang) ? b.lang : undefined;
    try {
      const updated = await adminUpdateWorkshopProfile(targetId, {
        atelierName,
        atelierPhone,
        atelierCountry,
        atelierCity,
        atelierNeighborhood,
        atelierStreet,
        atelierLat,
        atelierLng,
        lang,
      });
      if (!updated) {
        res.status(404).json({ error: 'Atelier introuvable.' });
        return;
      }
      const overview = await getAdminOverview();
      res.json(overview);
    } catch (error) {
      console.error('PATCH /api/admin/users/:id/profile failed:', error);
      res.status(500).json({ error: 'Impossible de modifier les informations de l’atelier.' });
    }
  },
);

app.post(
  '/api/admin/users/:id/geocode',
  requireAuth,
  requireAdmin,
  async (req, res) => {
    const targetId = Number(req.params.id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      res.status(400).json({ error: 'Identifiant invalide.' });
      return;
    }
    const apiKey = getServerMapsApiKey();
    if (!apiKey) {
      res.status(503).json({ error: 'Clé Google Maps non configurée sur le serveur.' });
      return;
    }
    try {
      const workshop = await getWorkshopById(targetId);
      if (!workshop) {
        res.status(404).json({ error: 'Atelier introuvable.' });
        return;
      }
      const rawQuery =
        typeof req.body?.query === 'string' && req.body.query.trim()
          ? req.body.query.trim()
          : composeStructuredAddress({
              street: workshop.atelierStreet,
              neighborhood: workshop.atelierNeighborhood,
              city: workshop.atelierCity,
              country: workshop.atelierCountry,
            }) || workshop.atelierAddress;
      if (!rawQuery) {
        res.status(400).json({
          error: 'Renseignez au moins la ville ou le quartier de cet atelier avant de le localiser.',
        });
        return;
      }
      const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
        rawQuery,
      )}&region=cm&language=fr&key=${encodeURIComponent(apiKey)}`;
      const upstream = await fetch(url);
      if (upstream.status === 429) {
        res.status(429).json({
          error: 'Quota Google Maps atteint temporairement.',
          code: 'OVER_QUERY_LIMIT',
        });
        return;
      }
      const payload = (await upstream.json()) as {
        status?: string;
        results?: Array<{
          formatted_address?: string;
          geometry?: { location?: { lat?: number; lng?: number } };
          address_components?: Array<{ long_name?: string; types?: string[] }>;
        }>;
      };
      if (payload.status === 'OVER_QUERY_LIMIT' || payload.status === 'OVER_DAILY_LIMIT') {
        res.status(429).json({
          error: 'Quota Google Maps atteint temporairement.',
          code: 'OVER_QUERY_LIMIT',
        });
        return;
      }
      if (payload.status !== 'OK' || !payload.results || payload.results.length === 0) {
        res.status(404).json({
          error: `Aucun point trouvé sur la carte pour « ${rawQuery} ». Précisez la ville et le pays.`,
        });
        return;
      }
      const parsed = parseGoogleGeocodeResult(payload.results[0]);
      await adminUpdateWorkshopProfile(targetId, {
        atelierCountry: workshop.atelierCountry || parsed.country,
        atelierCity: workshop.atelierCity || parsed.city,
        atelierNeighborhood: workshop.atelierNeighborhood || parsed.neighborhood,
        atelierStreet: workshop.atelierStreet || parsed.street,
        atelierLat: parsed.lat,
        atelierLng: parsed.lng,
      });
      const overview = await getAdminOverview();
      res.json({ overview, geocoded: parsed });
    } catch (error) {
      console.error('POST /api/admin/users/:id/geocode failed:', error);
      res.status(500).json({ error: 'Impossible de géolocaliser cet atelier.' });
    }
  },
);

// Admin App Announcements (Mises à jour & diffusion WhatsApp)
app.get('/api/admin/announcements', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const announcements = await listAppAnnouncements();
    res.json({ announcements });
  } catch (error) {
    console.error('GET /api/admin/announcements failed:', error);
    res.status(500).json({ error: 'Impossible de charger les mises à jour.' });
  }
});

app.post('/api/admin/announcements', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  const b = req.body ?? {};
  const version = typeof b.version === 'string' ? b.version.trim() : '';
  const title = typeof b.title === 'string' ? b.title.trim() : '';
  const summary = typeof b.summary === 'string' ? b.summary.trim() : '';
  if (!title || !summary) {
    res.status(400).json({ error: 'Indiquez le titre et le détail de la mise à jour.' });
    return;
  }
  try {
    const created = await createAppAnnouncement({
      version: version || 'v2.0',
      title,
      summary,
      createdBy: req.user?.email ?? '',
    });
    const announcements = await listAppAnnouncements();
    res.status(201).json({ created, announcements });
  } catch (error) {
    console.error('POST /api/admin/announcements failed:', error);
    res.status(500).json({ error: 'Impossible de publier la mise à jour.' });
  }
});

app.delete(
  '/api/admin/announcements/:id',
  requireAuth,
  requireAdmin,
  async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Identifiant invalide.' });
      return;
    }
    try {
      const ok = await deleteAppAnnouncement(id);
      if (!ok) {
        res.status(404).json({ error: 'Annonce introuvable.' });
        return;
      }
      const announcements = await listAppAnnouncements();
      res.json({ announcements });
    } catch (error) {
      console.error('DELETE /api/admin/announcements/:id failed:', error);
      res.status(500).json({ error: 'Impossible de supprimer cette annonce.' });
    }
  },
);

app.put(
  '/api/admin/users/:id/pin',
  requireAuth,
  requireAdmin,
  async (req, res) => {
    const targetId = Number(req.params.id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      res.status(400).json({ error: 'Identifiant invalide.' });
      return;
    }
    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    if (!isValidPinFormat(pin)) {
      res.status(400).json({ error: 'Le code PIN doit contenir exactement 4 chiffres.' });
      return;
    }
    try {
      const ok = await adminSetUserPin(targetId, pin);
      if (!ok) {
        res.status(404).json({ error: 'Atelier introuvable.' });
        return;
      }
      const overview = await getAdminOverview();
      res.json(overview);
    } catch (error) {
      console.error('PUT /api/admin/users/:id/pin failed:', error);
      res.status(500).json({ error: 'Impossible de définir le code PIN.' });
    }
  },
);

app.post(
  '/api/admin/users/:id/unlock',
  requireAuth,
  requireAdmin,
  async (req, res) => {
    const targetId = Number(req.params.id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      res.status(400).json({ error: 'Identifiant invalide.' });
      return;
    }
    const revokeSessions = Boolean(req.body?.revokeSessions);
    try {
      const result = await adminUnlockAndRevokeSessions(targetId, revokeSessions);
      if (!result.found) {
        res.status(404).json({ error: 'Atelier introuvable.' });
        return;
      }
      const overview = await getAdminOverview();
      res.json({ overview, revokedCount: result.revokedCount });
    } catch (error) {
      console.error('POST /api/admin/users/:id/unlock failed:', error);
      res.status(500).json({ error: 'Impossible de débloquer ce compte.' });
    }
  },
);

app.delete(
  '/api/admin/users/:id',
  requireAuth,
  requireAdmin,
  async (req: AuthRequest, res) => {
    const targetId = Number(req.params.id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      res.status(400).json({ error: 'Identifiant invalide.' });
      return;
    }
    try {
      const result = await adminDeleteWorkshop(targetId, req.user?.email ?? '');
      if (result.status === 'not_found') {
        res.status(404).json({ error: 'Atelier introuvable.' });
        return;
      }
      if (result.status === 'cannot_delete_self') {
        res.status(400).json({ error: 'Impossible de supprimer votre propre compte.' });
        return;
      }
      if (result.status === 'cannot_delete_admin') {
        res.status(403).json({ error: 'Impossible de supprimer le compte administrateur principal.' });
        return;
      }
      const overview = await getAdminOverview();
      res.json(overview);
    } catch (error) {
      console.error('DELETE /api/admin/users/:id failed:', error);
      res.status(500).json({ error: 'Impossible de supprimer cet atelier.' });
    }
  },
);

app.get('/api/admin/diagnostics', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const diagnostics = await getAdminDiagnostics();
    res.json(diagnostics);
  } catch (error) {
    console.error('GET /api/admin/diagnostics failed:', error);
    res.status(500).json({ error: 'Impossible d’exécuter le diagnostic.' });
  }
});

app.post('/api/admin/maintenance/cleanup', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const [result, deletedAgentSessions] = await Promise.all([
      runAdminMaintenanceCleanup(),
      cleanupExpiredAgentSessions(),
    ]);
    const [overview, diagnostics] = await Promise.all([
      getAdminOverview(),
      getAdminDiagnostics(),
    ]);
    res.json({
      deletedSessions: result.deletedSessions + deletedAgentSessions,
      deletedCodes: result.deletedCodes,
      overview,
      diagnostics,
    });
  } catch (error) {
    console.error('POST /api/admin/maintenance/cleanup failed:', error);
    res.status(500).json({ error: 'Impossible de nettoyer les sessions et codes expirés.' });
  }
});

// ---------- Admin security: journal and signed-in devices ----------

app.get('/api/admin/security/journal', requireAuth, requireAdmin, async (_req, res) => {
  try {
    res.json({ items: await listAdminActions() });
  } catch (error) {
    console.error('GET /api/admin/security/journal failed:', error);
    res.status(500).json({ error: 'Impossible de lire le journal.' });
  }
});

app.get('/api/admin/security/devices', requireAuth, requireAdmin, async (_req, res) => {
  try {
    res.json({ items: await listConnectedDevices() });
  } catch (error) {
    console.error('GET /api/admin/security/devices failed:', error);
    res.status(500).json({ error: 'Impossible de lire les appareils.' });
  }
});

app.delete('/api/admin/security/devices/:id', requireAuth, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Appareil invalide.' });
  try {
    if (!(await disconnectDevice(id))) return res.status(404).json({ error: 'Appareil déjà déconnecté.' });
    res.json({ ok: true });
  } catch (error) {
    console.error('DELETE /api/admin/security/devices failed:', error);
    res.status(500).json({ error: 'Impossible de déconnecter cet appareil.' });
  }
});

// ---------- Admin monthly accounts ----------

app.get('/api/admin/finance', requireAuth, requireAdmin, async (req, res) => {
  const month = req.query.month;
  if (!isMonthKey(month)) return res.status(400).json({ error: 'Mois invalide.' });
  try {
    res.json(await getMonthFinance(month));
  } catch (error) {
    console.error('GET /api/admin/finance failed:', error);
    res.status(500).json({ error: 'Impossible de charger les comptes.' });
  }
});

app.post('/api/admin/finance/expenses', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  const parsed = parseExpense(req.body);
  if (parsed.ok === false) return res.status(400).json({ error: parsed.error });
  try {
    await addExpense(parsed.value, req.user?.email ?? '');
    res.status(201).json({ ok: true });
  } catch (error) {
    console.error('POST /api/admin/finance/expenses failed:', error);
    res.status(500).json({ error: 'Impossible d’enregistrer la dépense.' });
  }
});

app.post('/api/admin/finance/agent-pay', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  const { agentId, month } = req.body ?? {};
  if (!Number.isInteger(agentId) || !isMonthKey(month)) {
    return res.status(400).json({ error: 'Demande invalide.' });
  }
  try {
    const outcome = await recordAgentPay(agentId, month, req.user?.email ?? '');
    if (outcome === 'recorded') return res.status(201).json({ ok: true });
    res.status(409).json({
      error: outcome === 'already_paid' ? 'Cet agent est déjà noté comme payé.' : 'Rien à payer pour ce mois.',
    });
  } catch (error) {
    console.error('POST /api/admin/finance/agent-pay failed:', error);
    res.status(500).json({ error: 'Impossible de noter la paie.' });
  }
});

// ---------- Admin Field Agents (Commerciaux terrain) ----------

app.get('/api/admin/agents', requireAuth, requireAdmin, async (req, res) => {
  const month = typeof req.query.month === 'string' ? req.query.month : undefined;
  try {
    const data = await listFieldAgentsForAdmin(month);
    res.json(data);
  } catch (error) {
    console.error('GET /api/admin/agents failed:', error);
    res.status(500).json({ error: 'Impossible de charger les agents terrain.' });
  }
});

app.post('/api/admin/agents', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  const b = req.body ?? {};
  const name = typeof b.name === 'string' ? b.name.trim() : '';
  const pin = typeof b.pin === 'string' ? b.pin.trim() : '';
  const code = typeof b.code === 'string' ? b.code.trim() : '';
  const phone = typeof b.phone === 'string' ? b.phone.trim() : '';
  const zone = typeof b.zone === 'string' ? b.zone.trim() : '';
  const month = typeof b.month === 'string' ? b.month : undefined;

  if (!name) {
    res.status(400).json({ error: 'Indiquez le nom complet de l’agent.' });
    return;
  }
  if (!isValidPinFormat(pin)) {
    res.status(400).json({ error: 'Le code PIN de l’agent doit contenir exactement 4 chiffres.' });
    return;
  }

  try {
    const result = await createFieldAgent(
      {
        name,
        code: code || undefined,
        phone,
        zone,
        pin,
        monthlyTarget: typeof b.monthlyTarget === 'number' ? b.monthlyTarget : Number(b.monthlyTarget) || undefined,
        dailyTarget: typeof b.dailyTarget === 'number' ? b.dailyTarget : Number(b.dailyTarget) || undefined,
        baseSalary: typeof b.baseSalary === 'number' ? b.baseSalary : Number(b.baseSalary) || undefined,
        bonusPerStep: typeof b.bonusPerStep === 'number' ? b.bonusPerStep : Number(b.bonusPerStep) || undefined,
      },
      req.user?.email ?? '',
    );
    if (result.status === 'code_exists') {
      res.status(409).json({ error: 'Ce code agent est déjà utilisé. Choisissez un autre code.' });
      return;
    }
    const data = await listFieldAgentsForAdmin(month);
    realtimeBus.publish(
      { type: 'agent:updated', actor: 'admin' },
      { admin: true },
    );
    res.status(201).json({ ...data, createdCode: result.code });
  } catch (error) {
    console.error('POST /api/admin/agents failed:', error);
    res.status(500).json({ error: 'Impossible de créer cet agent terrain.' });
  }
});

app.patch('/api/admin/agents/:id', requireAuth, requireAdmin, async (req, res) => {
  const agentId = Number(req.params.id);
  if (!Number.isInteger(agentId) || agentId <= 0) {
    res.status(400).json({ error: 'Identifiant invalide.' });
    return;
  }
  const b = req.body ?? {};
  const pin = typeof b.pin === 'string' ? b.pin.trim() : '';
  if (pin && !isValidPinFormat(pin)) {
    res.status(400).json({ error: 'Le code PIN doit contenir exactement 4 chiffres.' });
    return;
  }
  const month = typeof b.month === 'string' ? b.month : undefined;

  try {
    const ok = await updateFieldAgent(agentId, {
      name: typeof b.name === 'string' ? b.name : undefined,
      phone: typeof b.phone === 'string' ? b.phone : undefined,
      zone: typeof b.zone === 'string' ? b.zone : undefined,
      active: typeof b.active === 'boolean' ? b.active : undefined,
      pin: pin || undefined,
      monthlyTarget:
        b.monthlyTarget !== undefined ? Number(b.monthlyTarget) : undefined,
      dailyTarget: b.dailyTarget !== undefined ? Number(b.dailyTarget) : undefined,
      baseSalary: b.baseSalary !== undefined ? Number(b.baseSalary) : undefined,
      bonusPerStep:
        b.bonusPerStep !== undefined ? Number(b.bonusPerStep) : undefined,
    });
    if (!ok) {
      res.status(404).json({ error: 'Agent introuvable.' });
      return;
    }
    const data = await listFieldAgentsForAdmin(month);
    realtimeBus.publish(
      { type: 'agent:updated', actor: 'admin', agentId },
      { admin: true, agentId },
    );
    res.json(data);
  } catch (error) {
    console.error('PATCH /api/admin/agents/:id failed:', error);
    res.status(500).json({ error: 'Impossible de modifier cet agent.' });
  }
});

app.delete('/api/admin/agents/:id', requireAuth, requireAdmin, async (req, res) => {
  const agentId = Number(req.params.id);
  if (!Number.isInteger(agentId) || agentId <= 0) {
    res.status(400).json({ error: 'Identifiant invalide.' });
    return;
  }
  const month = typeof req.query.month === 'string' ? req.query.month : undefined;
  try {
    const ok = await deleteFieldAgent(agentId);
    if (!ok) {
      res.status(404).json({ error: 'Agent introuvable.' });
      return;
    }
    const data = await listFieldAgentsForAdmin(month);
    realtimeBus.publish(
      { type: 'agent:updated', actor: 'admin', agentId },
      { admin: true, agentId },
    );
    res.json(data);
  } catch (error) {
    console.error('DELETE /api/admin/agents/:id failed:', error);
    res.status(500).json({ error: 'Impossible de supprimer cet agent.' });
  }
});

// ---------- Field Agent Self-Service Portal (/api/agent/*) ----------

interface AgentAuthRequest extends express.Request {
  agent?: AgentSessionIdentity;
  agentToken?: string;
}

async function requireAgentAuth(
  req: AgentAuthRequest,
  res: express.Response,
  next: express.NextFunction,
) {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    res.status(401).json({ error: 'Connexion agent requise.' });
    return;
  }
  const token = match[1].trim();
  try {
    const identity = await verifyAgentSessionToken(token);
    if (!identity) {
      res.status(401).json({ error: 'Session agent expirée ou invalide.' });
      return;
    }
    req.agent = identity;
    req.agentToken = token;
    next();
  } catch (error) {
    console.error('requireAgentAuth failed:', error);
    res.status(500).json({ error: 'Erreur de vérification de session.' });
  }
}

app.post('/api/agent/login', async (req, res) => {
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
  const ip = req.ip || 'unknown';

  if (!checkRateLimit(`agent-pin:${ip}:${code.toUpperCase()}`, 12, 10 * 60 * 1000)) {
    res.status(429).json({ error: 'Trop de tentatives. Patientez quelques minutes.' });
    return;
  }
  if (!code || !isValidPinFormat(pin)) {
    res.status(400).json({ error: 'Indiquez votre code agent et votre PIN à 4 chiffres.' });
    return;
  }

  try {
    const result = await verifyFieldAgentLogin(code, pin);
    if (!result.ok) {
      if (result.error === 'disabled') {
        res.status(403).json({ error: 'Votre compte agent a été suspendu par l’administrateur.' });
        return;
      }
      if (result.error === 'locked') {
        res.status(423).json({
          error: 'Compte temporairement verrouillé après plusieurs essais. Réessayez dans 15 minutes ou contactez l’administrateur.',
        });
        return;
      }
      res.status(401).json({ error: 'Code agent ou PIN incorrect.' });
      return;
    }
    res.json(result);
  } catch (error) {
    console.error('POST /api/agent/login failed:', error);
    res.status(500).json({ error: 'Impossible de se connecter.' });
  }
});

app.post('/api/agent/logout', requireAgentAuth, async (req: AgentAuthRequest, res) => {
  try {
    if (req.agentToken) {
      await revokeAgentSessionToken(req.agentToken);
    }
    res.json({ ok: true });
  } catch (error) {
    console.error('POST /api/agent/logout failed:', error);
    res.status(500).json({ error: 'Impossible de fermer la session.' });
  }
});

app.get('/api/agent/realtime/stream', requireAgentAuth, (req: AgentAuthRequest, res) => {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();
  res.write(formatSseFrame('ready', { ok: true, agentId: req.agent!.agentId }));

  const unsubscribe = realtimeBus.subscribe({
    kind: 'agent',
    agentId: req.agent!.agentId,
    send: (chunk) => {
      res.write(chunk);
    },
  });
  const keepalive = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(keepalive);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(keepalive);
    unsubscribe();
  });
});

app.get('/api/agent/dashboard', requireAgentAuth, async (req: AgentAuthRequest, res) => {
  const month = typeof req.query.month === 'string' ? req.query.month : undefined;
  try {
    const dashboard = await getAgentDashboard(req.agent!.agentId, month);
    if (!dashboard) {
      res.status(404).json({ error: 'Agent introuvable.' });
      return;
    }
    res.json(dashboard);
  } catch (error) {
    console.error('GET /api/agent/dashboard failed:', error);
    res.status(500).json({ error: 'Impossible de charger votre tableau de bord.' });
  }
});

app.post('/api/agent/workshops', requireAgentAuth, async (req: AgentAuthRequest, res) => {
  const b = req.body ?? {};
  const rawEmail = typeof b.email === 'string' ? b.email : '';
  const emailErr = validateAdminEmail(rawEmail, 'fr');
  if (emailErr) {
    res.status(400).json({ error: emailErr });
    return;
  }
  const atelierName = typeof b.atelierName === 'string' ? b.atelierName.trim() : '';
  if (!atelierName) {
    res.status(400).json({ error: 'Indiquez le nom de l’atelier du tailleur.' });
    return;
  }
  const atelierPhone = typeof b.atelierPhone === 'string' ? b.atelierPhone.trim() : '';
  const lang = typeof b.lang === 'string' && isValidLang(b.lang) ? b.lang : 'fr';
  const pin = typeof b.pin === 'string' ? b.pin.trim() : '';
  if (pin && !isValidPinFormat(pin)) {
    res.status(400).json({ error: 'Le code PIN du tailleur doit contenir exactement 4 chiffres.' });
    return;
  }

  try {
    const result = await agentCreateTailorWorkshop(req.agent!.agentId, {
      email: rawEmail,
      atelierName,
      atelierPhone,
      lang,
      pin: pin || undefined,
    });
    if (result.status !== 'created') {
      if (result.status === 'agent_inactive') {
        res.status(403).json({ error: 'Votre compte agent n’est plus actif.' });
      } else {
        res.status(409).json({ error: 'Un atelier existe déjà avec cette adresse e-mail.' });
      }
      return;
    }
    const dashboard = await getAgentDashboard(req.agent!.agentId);
    realtimeBus.publish(
      {
        type: 'workshop:created',
        actor: 'agent',
        agentId: req.agent!.agentId,
        userEmail: result.email,
      },
      { admin: true, agentId: req.agent!.agentId },
    );
    res.status(201).json({
      created: {
        email: result.email,
        atelierName: result.atelierName,
      },
      dashboard,
    });
  } catch (error) {
    console.error('POST /api/agent/workshops failed:', error);
    res.status(500).json({ error: 'Impossible de créer le compte tailleur.' });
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
    if (
      action !== 'trial_reset' &&
      action !== 'expire' &&
      action !== 'custom_days' &&
      !isValidPlanId(action)
    ) {
      res.status(400).json({ error: 'Action invalide.' });
      return;
    }
    let customDays: number | undefined;
    if (action === 'custom_days') {
      const parsedDays = Number(req.body?.days);
      if (!Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 730) {
        res.status(400).json({ error: 'Indiquez un nombre de jours entre 1 et 730.' });
        return;
      }
      customDays = parsedDays;
    }
    try {
      const updated = await adminExtendUserSubscription(targetId, action, customDays);
      if (!updated) {
        res.status(404).json({ error: 'Atelier introuvable.' });
        return;
      }
      const overview = await getAdminOverview();
      const targetWorkshop = overview.workshops.find((w) => w.id === targetId);
      realtimeBus.publish(
        {
          type: 'subscription:updated',
          actor: 'admin',
          workshopId: targetId,
          userEmail: targetWorkshop?.email,
          message: 'Votre abonnement a été mis à jour instantanément.',
        },
        { admin: true, userEmail: targetWorkshop?.email },
      );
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

app.get(
  '/api/admin/mobile-money/receipts',
  requireAuth,
  requireAdmin,
  async (_req, res) => {
    try {
      const receipts = await listMobileMoneyReceipts(100);
      res.json({ receipts });
    } catch (error) {
      console.error('GET /api/admin/mobile-money/receipts failed:', error);
      res.status(500).json({ error: 'Impossible de charger les reçus SMS.' });
    }
  },
);

app.post(
  '/api/admin/mobile-money/ingest-sms',
  requireAuth,
  requireAdmin,
  async (req: AuthRequest, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`mm-ingest:${ip}:${req.user?.uid ?? ''}`, 60, 60 * 1000)) {
      res.status(429).json({ error: 'Trop de requêtes SMS. Patientez un instant.' });
      return;
    }
    const b = req.body ?? {};
    const rawBody = typeof b.rawBody === 'string' ? b.rawBody : typeof b.smsText === 'string' ? b.smsText : '';
    const smsSender = typeof b.smsSender === 'string' ? b.smsSender : typeof b.sender === 'string' ? b.sender : '';
    const receiverPhone = typeof b.receiverPhone === 'string' ? b.receiverPhone : '';

    if (!rawBody.trim()) {
      res.status(400).json({ error: 'Texte du SMS requis.' });
      return;
    }

    try {
      const result = await ingestAdminMobileMoneySms({
        rawBody,
        smsSender,
        receiverPhone,
        ingestedByEmail: req.user?.email ?? '',
      });

      if (result.status === 'stored' && result.matched && result.activatedUserUid) {
        realtimeBus.publish(
          {
            type: 'payment:reviewed',
            actor: 'admin',
            status: 'approved',
            userEmail: result.activatedUserEmail,
            message: paymentNotice(result.receipt.amount),
          },
          {
            admin: true,
            userUid: result.activatedUserUid,
            userEmail: result.activatedUserEmail,
          },
        );
      }

      const receipts = await listMobileMoneyReceipts(100);
      res.json({ result, receipts });
    } catch (error) {
      console.error('POST /api/admin/mobile-money/ingest-sms failed:', error);
      res.status(500).json({ error: 'Impossible de traiter le SMS Mobile Money.' });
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
      const approvedPayment = overview.recentPayments.find(
        (p) => String(p.id) === String(paymentId),
      );
      realtimeBus.publish(
        {
          type: 'payment:reviewed',
          actor: 'admin',
          status: 'approved',
          userEmail: approvedPayment?.userEmail,
          message: 'Votre paiement a été validé. Votre abonnement est actif.',
        },
        { admin: true, userEmail: approvedPayment?.userEmail },
      );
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
      const rejectedPayment = overview.recentPayments.find(
        (p) => String(p.id) === String(paymentId),
      );
      realtimeBus.publish(
        {
          type: 'payment:reviewed',
          actor: 'admin',
          status: 'rejected',
          userEmail: rejectedPayment?.userEmail,
          message: 'Votre demande de paiement a été refusée. Contactez le support.',
        },
        { admin: true, userEmail: rejectedPayment?.userEmail },
      );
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
      const targetWorkshop = overview.workshops.find((w) => w.id === targetId);
      realtimeBus.publish(
        {
          type: 'workshop:updated',
          actor: 'admin',
          workshopId: targetId,
          userEmail: targetWorkshop?.email,
        },
        { admin: true, userEmail: targetWorkshop?.email },
      );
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
    realtimeBus.publish(
      {
        type: 'payment:submitted',
        actor: 'user',
        userEmail: req.user?.email ?? '',
      },
      { admin: true, userUid: req.user!.uid },
    );
    res.status(201).json(result);
  } catch (error) {
    console.error('POST /api/subscription/pay failed:', error);
    res.status(500).json({ error: 'Impossible d’activer l’abonnement.' });
  }
});

app.post(
  '/api/subscription/verify-sms',
  requireAuth,
  requireOwner,
  async (req: AuthRequest, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`mm-verify:${ip}:${req.user!.uid}`, 20, 10 * 60 * 1000)) {
      res.status(429).json({
        error: 'Trop de tentatives de vérification. Réessayez dans quelques minutes.',
      });
      return;
    }

    try {
      const b = req.body ?? {};
      const planId = isValidPlanId(b.plan) ? b.plan : '1m';
      const methodId = isValidPaymentMethodId(b.method) ? b.method : 'orange_money';
      const phone = typeof b.phone === 'string' ? b.phone : '';
      const transactionCode =
        typeof b.transactionCode === 'string' ? b.transactionCode : '';
      const smsText = typeof b.smsText === 'string' ? b.smsText : '';

      const result = await verifyClientSubscriptionSms({
        uid: req.user!.uid,
        email: req.user!.email ?? '',
        planId,
        methodId,
        phone,
        transactionCode,
        smsText,
      });

      if (result.status === 'invalid_input' || result.status === 'wrong_recipient' || result.status === 'invalid_amount') {
        res.status(400).json({ error: result.error, code: result.status });
        return;
      }
      if (result.status === 'already_used' || result.status === 'already_claimed') {
        res.status(409).json({ error: result.error, code: result.status });
        return;
      }

      if (result.status === 'confirmed_auto') {
        realtimeBus.publish(
          {
            type: 'payment:reviewed',
            actor: 'admin',
            status: 'approved',
            userEmail: req.user?.email ?? '',
            message: paymentNotice(result.amount),
          },
          { admin: true, userUid: req.user!.uid, userEmail: req.user?.email ?? '' },
        );
        res.status(200).json(result);
        return;
      }

      realtimeBus.publish(
        {
          type: 'payment:submitted',
          actor: 'user',
          userEmail: req.user?.email ?? '',
        },
        { admin: true, userUid: req.user!.uid },
      );
      res.status(202).json(result);
    } catch (error) {
      console.error('POST /api/subscription/verify-sms failed:', error);
      res.status(500).json({
        error: 'Impossible de vérifier ce paiement Mobile Money.',
      });
    }
  },
);

app.post('/api/orders', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!(await guardAccess(req, res))) return;

    const b = req.body ?? {};
    const rawPhoto = typeof b.photo === 'string' ? b.photo : '';
    const photo = isSafeImageDataUrl(rawPhoto) ? rawPhoto : '';
    const rawModelPhoto = typeof b.modelPhoto === 'string' ? b.modelPhoto : '';
    const modelPhoto = isSafeImageDataUrl(rawModelPhoto) ? rawModelPhoto : '';
    const payload = {
      nom: typeof b.nom === 'string' ? b.nom : '',
      tel: typeof b.tel === 'string' ? b.tel : '',
      habit: typeof b.habit === 'string' ? b.habit : '',
      prix: Number(b.prix),
      paye: Number(b.paye ?? 0),
      date: typeof b.date === 'string' ? b.date : '',
      dateReception: typeof b.dateReception === 'string' ? b.dateReception.trim() : '',
      livre: Boolean(b.livre),
      m: b.m && typeof b.m === 'object' ? b.m : {},
      quantity: b.quantity !== undefined ? Number(b.quantity) : 1,
      pieces: sanitizePieces(b.pieces),
      autres: typeof b.autres === 'string' ? b.autres : '',
      photo,
      modelPhoto,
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
    const hasModelPhoto = typeof b.modelPhoto === 'string';
    const modelPhoto = hasModelPhoto && isSafeImageDataUrl(b.modelPhoto) ? b.modelPhoto : '';
    const payload = {
      nom: typeof b.nom === 'string' ? b.nom : '',
      tel: typeof b.tel === 'string' ? b.tel : '',
      habit: typeof b.habit === 'string' ? b.habit : '',
      prix: Number(b.prix),
      paye: Number(b.paye ?? 0),
      date: typeof b.date === 'string' ? b.date : '',
      ...(b.dateReception !== undefined
        ? { dateReception: typeof b.dateReception === 'string' ? b.dateReception.trim() : '' }
        : {}),
      livre: typeof b.livre === 'boolean' ? b.livre : undefined,
      m: b.m && typeof b.m === 'object' ? b.m : {},
      ...(b.quantity !== undefined ? { quantity: Number(b.quantity) } : {}),
      ...(b.pieces !== undefined ? { pieces: sanitizePieces(b.pieces) } : {}),
      autres: typeof b.autres === 'string' ? b.autres : '',
      ...(hasPhoto ? { photo } : {}),
      ...(hasModelPhoto ? { modelPhoto } : {}),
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

// Permanent Client Directory routes (Clients à vie)
app.post('/api/clients', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!(await guardAccess(req, res))) return;
    const b = req.body ?? {};
    const nom = typeof b.nom === 'string' ? b.nom.trim() : '';
    if (!nom) {
      res.status(400).json({ error: 'Indiquez le nom du client.' });
      return;
    }
    const saved = await upsertSavedClientForUid(req.user!.uid, req.user!.email ?? '', {
      nom,
      tel: typeof b.tel === 'string' ? b.tel : '',
      m: b.m && typeof b.m === 'object' ? b.m : {},
      autres: typeof b.autres === 'string' ? b.autres : '',
    });
    res.status(201).json({ client: saved });
  } catch (error) {
    console.error('POST /api/clients failed:', error);
    res.status(500).json({ error: 'Impossible d’enregistrer ce client.' });
  }
});

app.delete('/api/clients/:key', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!(await guardAccess(req, res))) return;
    const key = decodeURIComponent(String(req.params.key || '')).trim();
    if (!key) {
      res.status(400).json({ error: 'Client invalide.' });
      return;
    }
    await deleteSavedClientForUid(req.user!.uid, req.user!.email ?? '', key);
    res.json({ ok: true });
  } catch (error) {
    console.error('DELETE /api/clients/:key failed:', error);
    res.status(500).json({ error: 'Impossible de supprimer ce client.' });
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

// Cached real fashion model search from public Internet sources (Openverse + Wikimedia Commons fallback)
interface CachedWebModelSearch {
  items: WebModelResult[];
  sourceUsed: string;
  expiresAt: number;
}
const modelSearchCache = new Map<string, CachedWebModelSearch>();
const MODEL_SEARCH_CACHE_TTL_MS = 30 * 60 * 1000;
const MODEL_SEARCH_MAX_BYTES = 5 * 1024 * 1024;

function sanitizeWebStyle(raw: unknown): ModelWebStyleId {
  const valid: ModelWebStyleId[] = [
    'all',
    'africain',
    'europeen',
    'tendance',
    'mariage',
    'homme',
    'femme',
    'enfant',
  ];
  return typeof raw === 'string' && (valid as string[]).includes(raw)
    ? (raw as ModelWebStyleId)
    : 'all';
}

function cleanWebTitle(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, '')
    .replace(/^File:/i, '')
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 72);
}

app.get('/api/models/search', async (req, res) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(`models-search:${ip}`, 30, 60 * 1000)) {
    res.status(429).json({
      items: [],
      query: '',
      sourceUsed: 'rate-limited',
      rateLimited: true,
    });
    return;
  }

  const rawQuery = typeof req.query['q'] === 'string' ? req.query['q'].slice(0, 80) : '';
  const style = sanitizeWebStyle(req.query['style']);
  const searchQuery = translateQueryForWebSearch(rawQuery, style);
  const cacheKey = `${style}:${searchQuery.toLowerCase()}`;

  const cached = modelSearchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now() && cached.items.length > 0) {
    res.json({
      items: cached.items,
      query: searchQuery,
      sourceUsed: cached.sourceUsed,
      cached: true,
    });
    return;
  }

  let items: WebModelResult[] = [];
  let sourceUsed = 'none';
  let rateLimited = false;

  // 1) Try Openverse public API (real CC-licensed photography)
  try {
    const ovUrl = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(
      searchQuery,
    )}&page_size=20&mature=false`;
    const ovRes = await fetch(ovUrl, {
      headers: { 'User-Agent': 'CahierDuTailleur/2.0 (tailor fashion catalog)' },
      signal: AbortSignal.timeout(7000),
    });
    if (ovRes.status === 429) {
      rateLimited = true;
    } else if (ovRes.ok) {
      const payload = (await ovRes.json()) as {
        results?: Array<{
          id?: string;
          title?: string;
          url?: string;
          thumbnail?: string;
          source?: string;
          width?: number | null;
          height?: number | null;
          creator?: string;
        }>;
      };
      const results = Array.isArray(payload.results) ? payload.results : [];
      items = results
        .map((r): WebModelResult | null => {
          const fullUrl = typeof r.url === 'string' && isAllowedModelImageHost(r.url) ? r.url : '';
          const thumbUrl =
            typeof r.thumbnail === 'string' && isAllowedModelImageHost(r.thumbnail)
              ? r.thumbnail
              : fullUrl;
          if (!fullUrl && !thumbUrl) return null;
          if (typeof r.width === 'number' && r.width < 240) return null;
          if (typeof r.height === 'number' && r.height < 240) return null;
          const title = cleanWebTitle(typeof r.title === 'string' ? r.title : searchQuery);
          return {
            id: `ov-${String(r.id || Math.random().toString(36).slice(2, 9))}`,
            title: title || 'Modèle mode',
            thumbUrl: thumbUrl || fullUrl,
            fullUrl: fullUrl || thumbUrl,
            source: typeof r.source === 'string' ? r.source : 'Openverse',
            width: typeof r.width === 'number' ? r.width : null,
            height: typeof r.height === 'number' ? r.height : null,
            attribution: typeof r.creator === 'string' ? r.creator.slice(0, 50) : '',
          };
        })
        .filter((x): x is WebModelResult => x !== null)
        .slice(0, 16);
      if (items.length > 0) sourceUsed = 'openverse';
    }
  } catch {
    // Fall through to Wikimedia Commons
  }

  // 2) Fallback: Wikimedia Commons bitmap search
  if (items.length === 0) {
    try {
      const wmUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
        `${searchQuery} filetype:bitmap`,
      )}&gsrlimit=16&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=520&format=json`;
      const wmRes = await fetch(wmUrl, {
        headers: { 'User-Agent': 'CahierDuTailleur/2.0 (tailor fashion catalog)' },
        signal: AbortSignal.timeout(7000),
      });
      if (wmRes.ok) {
        const wmPayload = (await wmRes.json()) as {
          query?: {
            pages?: Record<
              string,
              {
                pageid?: number;
                title?: string;
                imageinfo?: Array<{
                  url?: string;
                  thumburl?: string;
                  mime?: string;
                  width?: number;
                  height?: number;
                }>;
              }
            >;
          };
        };
        const pages = Object.values(wmPayload?.query?.pages || {});
        items = pages
          .map((p): WebModelResult | null => {
            const info = p.imageinfo?.[0];
            if (!info || !info.mime?.startsWith('image/')) return null;
            if (info.mime.includes('svg') || info.mime.includes('gif')) return null;
            const fullUrl =
              typeof info.url === 'string' && isAllowedModelImageHost(info.url) ? info.url : '';
            const thumbUrl =
              typeof info.thumburl === 'string' && isAllowedModelImageHost(info.thumburl)
                ? info.thumburl
                : fullUrl;
            if (!fullUrl && !thumbUrl) return null;
            return {
              id: `wm-${p.pageid ?? Math.random().toString(36).slice(2, 9)}`,
              title: cleanWebTitle(p.title || searchQuery) || 'Modèle mode',
              thumbUrl: thumbUrl || fullUrl,
              fullUrl: fullUrl || thumbUrl,
              source: 'Wikimedia',
              width: typeof info.width === 'number' ? info.width : null,
              height: typeof info.height === 'number' ? info.height : null,
              attribution: 'Wikimedia Commons',
            };
          })
          .filter((x): x is WebModelResult => x !== null)
          .slice(0, 16);
        if (items.length > 0) {
          sourceUsed = 'wikimedia';
          rateLimited = false;
        }
      } else if (wmRes.status === 429) {
        rateLimited = true;
      }
    } catch {
      // ignore fallback errors
    }
  }

  if (items.length > 0) {
    // Keep cache bounded
    if (modelSearchCache.size > 120) {
      const oldestKey = modelSearchCache.keys().next().value;
      if (oldestKey) modelSearchCache.delete(oldestKey);
    }
    modelSearchCache.set(cacheKey, {
      items,
      sourceUsed,
      expiresAt: Date.now() + MODEL_SEARCH_CACHE_TTL_MS,
    });
  }

  res.json({
    items,
    query: searchQuery,
    sourceUsed,
    ...(rateLimited ? { rateLimited: true } : {}),
  });
});

app.post('/api/models/import', async (req, res) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(`models-import:${ip}`, 30, 60 * 1000)) {
    res.status(429).json({ error: 'Trop de requêtes. Réessayez dans un instant.' });
    return;
  }

  const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
  if (!rawUrl || !isAllowedModelImageHost(rawUrl)) {
    res.status(400).json({ error: 'Source d’image non autorisée.' });
    return;
  }

  try {
    let currentUrl = rawUrl;
    let upstream: Response | null = null;
    // Follow up to 3 redirects manually, validating every hop against the allowlist (SSRF protection)
    for (let hop = 0; hop < 4; hop++) {
      if (!isAllowedModelImageHost(currentUrl)) {
        res.status(400).json({ error: 'Redirection d’image non autorisée.' });
        return;
      }
      const response = await fetch(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        headers: { 'User-Agent': 'CahierDuTailleur/2.0 (tailor fashion catalog)' },
        signal: AbortSignal.timeout(8000),
      });
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) break;
        currentUrl = new URL(location, currentUrl).toString();
        continue;
      }
      upstream = response;
      break;
    }

    if (!upstream || !upstream.ok) {
      res.status(502).json({ error: 'Impossible de charger cette image depuis Internet.' });
      return;
    }

    const contentType = (upstream.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    const allowedImageTypes = new Set([
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
      'image/gif',
    ]);
    if (!allowedImageTypes.has(contentType)) {
      res.status(400).json({ error: 'Le lien ne pointe pas vers une photo valide.' });
      return;
    }

    const contentLength = Number(upstream.headers.get('content-length') || 0);
    if (contentLength > MODEL_SEARCH_MAX_BYTES) {
      res.status(413).json({ error: 'Image trop volumineuse (max 5 Mo).' });
      return;
    }

    const arrayBuffer = await upstream.arrayBuffer();
    if (arrayBuffer.byteLength === 0 || arrayBuffer.byteLength > MODEL_SEARCH_MAX_BYTES) {
      res.status(413).json({ error: 'Image invalide ou trop volumineuse.' });
      return;
    }

    const base64 = Buffer.from(arrayBuffer).toString('base64');
    res.json({
      dataUrl: `data:${contentType};base64,${base64}`,
    });
  } catch (error) {
    console.error('POST /api/models/import failed:', error);
    res.status(502).json({ error: 'Impossible d’importer cette image pour le moment.' });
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
