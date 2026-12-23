export interface InstallIntent {
  wantsInstall: boolean;
  wantsLogin: boolean;
  prefillEmail: string;
}

const MAX_PREFILL_LENGTH = 160;

export function sanitizePrefillEmail(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw.trim().slice(0, MAX_PREFILL_LENGTH);
}

export function parseInstallIntent(pathname: string, search: string): InstallIntent {
  const cleanPath = (pathname || '/').toLowerCase().replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search || '');

  const installParam = (params.get('install') || params.get('installer') || '').toLowerCase();
  const loginParam = (params.get('login') || params.get('connexion') || '').toLowerCase();

  const wantsInstall =
    cleanPath === '/install' ||
    cleanPath === '/installer' ||
    installParam === '1' ||
    installParam === 'true' ||
    installParam === 'yes';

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
  };
}

export function buildInstallUrl(origin: string, email?: string): string {
  const base = (origin || '').replace(/\/+$/, '');
  const params = new URLSearchParams();
  params.set('install', '1');
  const cleanEmail = sanitizePrefillEmail(email);
  if (cleanEmail) {
    params.set('email', cleanEmail);
  }
  return `${base}/?${params.toString()}`;
}

export function buildInstallShareMessage(
  origin: string,
  recipientName?: string,
  email?: string,
): string {
  const url = buildInstallUrl(origin, email);
  const cleanName = recipientName?.trim();
  const cleanEmail = sanitizePrefillEmail(email);
  const greeting = cleanName ? `Bonjour ${cleanName},` : 'Bonjour,';
  const idLine = cleanEmail
    ? `\nIdentifiant de connexion : ${cleanEmail}`
    : '';

  return (
    `${greeting}\n` +
    `Ouvrez ce lien dans Chrome sur votre téléphone pour installer Cahier du tailleur et vous connecter :` +
    `\n${url}${idLine}`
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
