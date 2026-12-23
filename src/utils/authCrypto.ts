import crypto from 'crypto';

export const SESSION_TOKEN_PREFIX = 'ct_sess_';
export const PIN_MAX_ATTEMPTS = 5;
export const PIN_LOCKOUT_MS = 15 * 60 * 1000;
export const AUTH_CODE_TTL_MS = 15 * 60 * 1000;
export const AUTH_CODE_MAX_ATTEMPTS = 5;
export const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000;

const CODE_SECRET =
  process.env['SESSION_SECRET']?.trim() ||
  crypto.randomBytes(32).toString('hex');

export function isValidPinFormat(pin: unknown): pin is string {
  return typeof pin === 'string' && /^\d{4}$/.test(pin);
}

export function isValidAuthCodeFormat(code: unknown): code is string {
  return typeof code === 'string' && /^\d{6}$/.test(code.trim());
}

export async function hashPin(pin: string): Promise<string> {
  if (!isValidPinFormat(pin)) {
    throw new Error('Le code PIN doit contenir exactement 4 chiffres.');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(pin, salt, 64, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  return `scrypt$${salt}$${derived.toString('hex')}`;
}

export async function verifyPin(
  pin: string,
  storedHash: string | null | undefined,
): Promise<boolean> {
  if (!isValidPinFormat(pin) || !storedHash) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  const expected = Buffer.from(expectedHex, 'hex');
  if (expected.length !== 64) return false;

  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(pin, salt, 64, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });

  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function generateAuthCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashAuthCode(email: string, code: string): string {
  const normalized = email.trim().toLowerCase();
  const cleanCode = code.trim();
  const salt = crypto.randomBytes(12).toString('hex');
  const digest = crypto
    .createHmac('sha256', CODE_SECRET)
    .update(`${salt}:${normalized}:${cleanCode}`)
    .digest('hex');
  return `hmac$${salt}$${digest}`;
}

export function verifyAuthCode(
  email: string,
  code: string,
  storedHash: string | null | undefined,
): boolean {
  if (!isValidAuthCodeFormat(code) || !storedHash) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'hmac') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  const normalized = email.trim().toLowerCase();
  const cleanCode = code.trim();
  const computed = crypto
    .createHmac('sha256', CODE_SECRET)
    .update(`${salt}:${normalized}:${cleanCode}`)
    .digest();
  const expected = Buffer.from(expectedHex, 'hex');
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

export function generateSessionToken(): string {
  return `${SESSION_TOKEN_PREFIX}${crypto.randomBytes(32).toString('base64url')}`;
}

export function isManualSessionToken(token: string): boolean {
  return token.startsWith(SESSION_TOKEN_PREFIX) && token.length > SESSION_TOKEN_PREFIX.length + 20;
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}
