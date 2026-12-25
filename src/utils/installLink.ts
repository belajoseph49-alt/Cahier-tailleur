export interface InstallIntent {
  wantsInstall: boolean;
  wantsLogin: boolean;
  prefillEmail: string;
  referralCode: string;
}

const MAX_PREFILL_LENGTH = 160;

export function sanitizePrefillEmail(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw.trim().slice(0, MAX_PREFILL_LENGTH);
}

export function sanitizeReferralCodeParam(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 32);
}

export const DEFAULT_APK_FILENAME = 'cahier-du-tailleur.apk';

export function isPrivateOrLocalHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal' ||
    host === '0.0.0.0' ||
    host === '::' ||
    host === '::1' ||
    host.startsWith('fe80:') ||
    host.startsWith('fc') ||
    host.startsWith('fd')
  ) {
    return true;
  }
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  // Reject IPv4-mapped IPv6 addresses pointing to internal networks
  if (host.startsWith('::ffff:')) {
    const mapped = host.slice('::ffff:'.length);
    return isPrivateOrLocalHostname(mapped);
  }
  // Reject plain integer/hex IP aliases
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) {
    return true;
  }
  return false;
}

export function isSafePublicHttpsUrl(raw: string | null | undefined): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    if (isPrivateOrLocalHostname(parsed.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

export function sanitizeApkDownloadUrl(raw: string | null | undefined): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/downloads/')) {
    if (trimmed.includes('..') || /[\s<>'"\\]/.test(trimmed)) {
      return '';
    }
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return '';
    }
    if (parsed.username || parsed.password) {
      return '';
    }
    if (isPrivateOrLocalHostname(parsed.hostname)) {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

export function normalizeGithubRepoSlug(raw: string | null | undefined): string {
  if (!raw) return '';
  let cleaned = raw.trim();
  if (!cleaned) return '';
  cleaned = cleaned
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/^(www\.)?github\.com\//i, '')
    .replace(/^\/+/, '');
  const segments = cleaned.split('/').filter(Boolean);
  if (segments.length < 2) return '';
  const owner = segments[0];
  const repo = segments[1].replace(/\.git$/i, '');
  if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/.test(owner)) return '';
  if (!/^[A-Za-z0-9_.-]{1,100}$/.test(repo)) return '';
  if (owner === '.' || owner === '..' || repo === '.' || repo === '..') return '';
  return `${owner}/${repo}`;
}

export function buildGithubLatestApkUrl(
  repoOrUrl: string | null | undefined,
  filename: string = DEFAULT_APK_FILENAME,
): string {
  const slug = normalizeGithubRepoSlug(repoOrUrl);
  if (!slug) return '';
  const safeFile = filename.replace(/[^A-Za-z0-9_.-]/g, '') || DEFAULT_APK_FILENAME;
  return `https://github.com/${slug}/releases/latest/download/${safeFile}`;
}

export function resolveApkDistributionInput(input: {
  githubRepo?: string | null;
  apkUrl?: string | null;
}): { apkUrl: string; githubRepo: string } {
  const rawRepo = (input.githubRepo ?? '').trim();
  const rawUrl = (input.apkUrl ?? '').trim();

  let githubRepo = normalizeGithubRepoSlug(rawRepo);
  let apkUrl = sanitizeApkDownloadUrl(rawUrl);

  // If the user pasted a GitHub repository URL into the APK URL field (not an .apk download URL)
  if (apkUrl && /^https?:\/\/(www\.)?github\.com\/[^/]+\/[^/]+\/?$/i.test(apkUrl)) {
    const inferred = normalizeGithubRepoSlug(apkUrl);
    if (inferred) {
      githubRepo = githubRepo || inferred;
      apkUrl = buildGithubLatestApkUrl(inferred);
    }
  }

  // If the user typed "owner/repo" into the APK URL field directly
  if (!apkUrl && rawUrl) {
    const inferred = normalizeGithubRepoSlug(rawUrl);
    if (inferred) {
      githubRepo = githubRepo || inferred;
      apkUrl = buildGithubLatestApkUrl(inferred);
    }
  }

  // If a GitHub repo is given and no custom direct APK URL is set, generate the latest release APK URL
  if (!apkUrl && githubRepo) {
    apkUrl = buildGithubLatestApkUrl(githubRepo);
  }

  // Extract githubRepo from an explicit GitHub release APK URL if not separately provided
  if (!githubRepo && apkUrl && /github\.com\//i.test(apkUrl)) {
    githubRepo = normalizeGithubRepoSlug(apkUrl);
  }

  return { apkUrl, githubRepo };
}

export function parseInstallIntent(pathname: string, search: string): InstallIntent {
  const cleanPath = (pathname || '/').toLowerCase().replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search || '');

  const installParam = (params.get('install') || params.get('installer') || '').toLowerCase();
  const loginParam = (params.get('login') || params.get('connexion') || '').toLowerCase();
  const referralCode = sanitizeReferralCodeParam(
    params.get('ref') || params.get('parrain') || params.get('agent'),
  );

  const wantsInstall =
    cleanPath === '/install' ||
    cleanPath === '/installer' ||
    installParam === '1' ||
    installParam === 'true' ||
    installParam === 'yes' ||
    Boolean(referralCode);

  const wantsLogin =
    wantsInstall ||
    cleanPath === '/login' ||
    cleanPath === '/connexion' ||
    loginParam === '1' ||
    loginParam === 'true' ||
    loginParam === 'yes';

  const prefillEmail = sanitizePrefillEmail(params.get('email') || params.get('id'));

  return {
    wantsInstall,
    wantsLogin,
    prefillEmail,
    referralCode,
  };
}

export function buildInstallUrl(
  origin: string,
  email?: string,
  referralCode?: string,
): string {
  const base = (origin || '').replace(/\/+$/, '');
  const params = new URLSearchParams();
  params.set('install', '1');
  const cleanEmail = sanitizePrefillEmail(email);
  if (cleanEmail) {
    params.set('email', cleanEmail);
  }
  const cleanRef = sanitizeReferralCodeParam(referralCode);
  if (cleanRef) {
    params.set('ref', cleanRef);
  }
  return `${base}/?${params.toString()}`;
}

export function buildInstallShareMessage(
  origin: string,
  recipientName?: string,
  email?: string,
  referralCode?: string,
): string {
  const url = buildInstallUrl(origin, email, referralCode);
  const cleanName = recipientName?.trim();
  const cleanEmail = sanitizePrefillEmail(email);
  const cleanRef = sanitizeReferralCodeParam(referralCode);
  const greeting = cleanName ? `Bonjour ${cleanName},` : 'Bonjour,';
  const idLine = cleanEmail ? `\nIdentifiant de connexion : ${cleanEmail}` : '';
  const refLine = cleanRef ? `\nCode de parrainage : ${cleanRef}` : '';

  return (
    `${greeting}\n` +
    `Ouvrez ce lien sur votre téléphone pour installer Cahier du tailleur (1 mois d’essai offert après inscription) :` +
    `\n${url}${idLine}${refLine}`
  );
}

export function detectInAppBrowser(userAgent: string): boolean {
  if (!userAgent) return false;
  return /FBAN|FBAV|Instagram|WhatsApp|Line\/|MicroMessenger|;\s*wv\)/i.test(userAgent);
}

export function isIOSUserAgent(userAgent: string): boolean {
  if (!userAgent) return false;
  return /iphone|ipad|ipod/i.test(userAgent);
}
