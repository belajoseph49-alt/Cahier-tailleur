import {
  ANNUAL_SUBSCRIPTION_PRICE,
  LEGACY_SIX_MONTH_PLAN,
  MONTHLY_SUBSCRIPTION_PRICE,
  REGISTRATION_FEE,
  type PaymentSettings,
  type SubscriptionPlanId,
} from './tailor';

export type MobileMoneyProvider = 'mtn_momo' | 'orange_money' | 'unknown';
export type MobileMoneyDirection = 'received' | 'sent' | 'unknown';

export interface ParsedMobileMoneySms {
  provider: MobileMoneyProvider;
  direction: MobileMoneyDirection;
  amount: number | null;
  currency: string;
  transactionId: string | null;
  counterpartyPhone: string;
  sender: string;
  rawBody: string;
  isPaymentSms: boolean;
}

const KNOWN_MTN_SENDERS = /(?:mtn|momo|mobile\s*money|67\d{7}|65[0-4]\d{6}|68\d{7})/i;
const KNOWN_ORANGE_SENDERS = /(?:orange|omoney|\bom\b|69\d{7}|65[5-9]\d{6}|640\d{6})/i;

export function normalizePhoneDigits(raw: string): string {
  return String(raw || '').replace(/\D/g, '');
}

export function phonesMatchSuffix(a: string, b: string, suffixLen = 8): boolean {
  const da = normalizePhoneDigits(a);
  const db = normalizePhoneDigits(b);
  if (da.length < suffixLen || db.length < suffixLen) return false;
  return da.slice(-suffixLen) === db.slice(-suffixLen);
}

export function detectMobileMoneyProvider(
  body: string,
  sender = '',
): MobileMoneyProvider {
  const text = `${sender} ${body}`;
  const hasOrange =
    /\borange\s*money\b/i.test(text) ||
    /\bom\s*pay\b/i.test(text) ||
    /\b(?:mp|ci|cm|sn|ml|bf|gn)\d{6}\.\d{4}\.[a-z]\d+/i.test(body) ||
    /\borange\b/i.test(sender) ||
    /\bom\b/i.test(sender);

  const hasMtn =
    /\bmtn\s*(?:mobile\s*money|momo)?\b/i.test(text) ||
    /\bmobile\s*money\b/i.test(text) ||
    /\bmomo\b/i.test(text) ||
    /\bfinancial\s+transaction\s+id\b/i.test(body);

  if (hasOrange && !hasMtn) return 'orange_money';
  if (hasMtn && !hasOrange) return 'mtn_momo';
  if (hasOrange) return 'orange_money';
  if (hasMtn) return 'mtn_momo';
  if (KNOWN_ORANGE_SENDERS.test(sender)) return 'orange_money';
  if (KNOWN_MTN_SENDERS.test(sender)) return 'mtn_momo';
  return 'unknown';
}

export function detectMobileMoneyDirection(body: string): MobileMoneyDirection {
  const lower = body.toLowerCase();
  const receivedPatterns = [
    /vous avez re[cç]u/,
    /you have received/,
    /have received/,
    /received\s+\d/,
    /depot\s+(?:de|recu|effectue)/,
    /d[ée]p[ôo]t\s+(?:de|re[cç]u)/,
    /transfert\s+re[cç]u/,
    /paiement\s+re[cç]u/,
    /re[cç]u\s+(?:un\s+)?(?:transfert|paiement|montant|depot|d[ée]p[ôo]t)/,
    /cr[ée]dit[ée]\s+de/,
    /has been credited/,
  ];
  const sentPatterns = [
    /vous avez envoy[ée]/,
    /vous avez transf[ée]r[ée]/,
    /vous avez pay[ée]/,
    /you have sent/,
    /you have paid/,
    /you have transferred/,
    /transfert\s+(?:de\s+[\d\s.,]+\s*(?:fcfa|xaf|xof|f)?\s*)?(?:effectu[ée]|vers|reussi|r[ée]ussi)/,
    /payment\s+(?:of|to)\b/,
    /paiement\s+(?:effectu[ée]|reussi|r[ée]ussi|de\s)/,
    /sent\s+\d/,
    /transferred\s+\d/,
    /transaction\s+(?:vers|to)\b/,
  ];

  const isReceived = receivedPatterns.some((rx) => rx.test(lower));
  const isSent = sentPatterns.some((rx) => rx.test(lower));

  if (isReceived && !isSent) return 'received';
  if (isSent && !isReceived) return 'sent';
  if (isReceived) return 'received';
  if (isSent) return 'sent';
  return 'unknown';
}

function parseAmountNumber(raw: string): number | null {
  const trimmed = raw.trim().replace(/\u00a0/g, ' ');
  if (!trimmed) return null;

  // Handle decimal suffix like ".00" or ",00"
  const withoutCents = trimmed.replace(/[.,]\d{1,2}$/, '');
  const digits = withoutCents.replace(/[^\d]/g, '');
  if (!digits) return null;
  const parsed = Number.parseInt(digits, 10);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 100_000_000) return null;
  return parsed;
}

export function extractMobileMoneyAmount(body: string): { amount: number | null; currency: string } {
  const patterns: RegExp[] = [
    /(?:re[cç]u|received|envoy[ée]|sent|transf[ée]r[ée]|transferred|pay[ée]|paid|montant|amount|d[ée]p[ôo]t|deposit|paiement|payment|cr[ée]dit[ée]|credited)\s*(?:de|of|:)?\s*([\d][\d\s.,]*)\s*(fcfa|xaf|xof|cfa|gnf|ghs|rwf|ugx|f\b)/i,
    /([\d][\d\s.,]*)\s*(fcfa|xaf|xof|cfa|gnf|ghs|rwf|ugx)/i,
    /(?:xaf|xof|fcfa|ghs|rwf|ugx)\s*([\d][\d\s.,]*)/i,
  ];

  for (let i = 0; i < patterns.length; i += 1) {
    const match = body.match(patterns[i]);
    if (!match) continue;
    const rawAmt = i === 2 ? match[1] : match[1];
    const rawCur = i === 2 ? 'XAF' : (match[2] || 'XAF');
    const amount = parseAmountNumber(rawAmt);
    if (amount !== null) {
      const normalizedCurrency =
        /^f$/i.test(rawCur) || /fcfa|cfa/i.test(rawCur) ? 'XAF' : rawCur.toUpperCase();
      return { amount, currency: normalizedCurrency };
    }
  }

  return { amount: null, currency: 'XAF' };
}

export function extractTransactionId(body: string): string | null {
  // Priority 1: Orange Money style IDs (e.g. MP261224.1234.A56789 / CI261224.1234.B12345 / CM...)
  const omRef = body.match(/\b((?:MP|CI|CM|SN|ML|BF|GN|OM|TX|PP|TR)\d{6}\.\d{3,6}\.[A-Z0-9]{4,10})\b/i);
  if (omRef) return omRef[1].toUpperCase();

  // Priority 2: Explicit labeled Transaction / Ref / Financial ID
  const labelPatterns: RegExp[] = [
    /(?:financial\s+transaction\s+id|transaction\s+id|id\s*(?:de\s*)?trans(?:action)?|id\s*txn|txn\s*id|tx\s*id|trans\s*id|n[°o]\s*(?:de\s*)?(?:transaction|ref)|ref(?:erence|[ée]rence)?\.?|code\s*(?:de\s*)?transaction)\s*[:#\-]?\s*([A-Z0-9][A-Z0-9.\-_]{4,36})/i,
  ];

  for (const rx of labelPatterns) {
    const m = body.match(rx);
    if (m && m[1]) {
      const cleaned = m[1].replace(/[.,;:]+$/, '').toUpperCase();
      // Guard against capturing generic words like "EST", "REUSSIE", "FCFA"
      if (/\d/.test(cleaned) && cleaned.length >= 5) {
        return cleaned;
      }
    }
  }

  return null;
}

export function extractCounterpartyPhone(body: string): string {
  // Look for phone right after from / de / par / to / vers / a / au / numero
  const patterns: RegExp[] = [
    /(?:from|de|du|par|to|vers|au|beneficiaire|b[ée]n[ée]ficiaire|recipient|sender|num[ée]ro|number)\s*[:#]?\s*(?:[a-z\s]{0,28}\()?\s*((?:\+?\d{1,3}[\s.-]?)?\d{8,12})\b/i,
    /\(((?:\+?\d{1,3}[\s.-]?)?\d{8,12})\)/,
  ];

  for (const rx of patterns) {
    const m = body.match(rx);
    if (m && m[1]) {
      const digits = normalizePhoneDigits(m[1]);
      if (digits.length >= 8 && digits.length <= 15) {
        return digits;
      }
    }
  }

  return '';
}

export function parseMobileMoneySms(rawBody: string, rawSender = ''): ParsedMobileMoneySms {
  const body = String(rawBody || '').trim().slice(0, 1200);
  const sender = String(rawSender || '').trim().slice(0, 64);

  const provider = detectMobileMoneyProvider(body, sender);
  const direction = detectMobileMoneyDirection(body);
  const { amount, currency } = extractMobileMoneyAmount(body);
  const transactionId = extractTransactionId(body);
  const counterpartyPhone = extractCounterpartyPhone(body);

  const isPaymentSms =
    provider !== 'unknown' &&
    amount !== null &&
    Boolean(transactionId) &&
    direction !== 'unknown';

  return {
    provider,
    direction,
    amount,
    currency,
    transactionId,
    counterpartyPhone,
    sender,
    rawBody: body,
    isPaymentSms,
  };
}

/**
 * Keeps only the messages that may be submitted without any tap, oldest first.
 * Personal messages and payments to other people never leave the phone.
 */
export function selectAutoPaymentSms<T extends { body: string; sender: string; timestamp: number }>(
  messages: readonly T[],
  direction: MobileMoneyDirection,
  settings: Pick<PaymentSettings, 'mtnNumber' | 'orangeNumber'>,
): { sms: T; parsed: ParsedMobileMoneySms }[] {
  return [...messages]
    .sort((a, b) => a.timestamp - b.timestamp)
    .map((sms) => ({ sms, parsed: parseMobileMoneySms(sms.body, sms.sender) }))
    .filter(
      ({ parsed }) =>
        parsed.provider !== 'unknown' &&
        Boolean(parsed.transactionId) &&
        parsed.direction === direction &&
        parsed.amount !== null &&
        (parsed.amount === REGISTRATION_FEE || matchPlanByAmount(parsed.amount) !== null) &&
        (direction !== 'sent' || smsMatchesConfiguredDepositNumber(parsed, settings)),
    );
}

/** Tailors often send the round figure instead of the exact monthly price. */
export const ROUNDED_MONTHLY_DEPOSIT = 5000;

/**
 * Maps an exact received Mobile Money deposit amount to the matching subscription plan.
 * Returns null if the amount does not cover any configured plan price exactly.
 */
export function matchPlanByAmount(amount: number): SubscriptionPlanId | null {
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const rounded = Math.round(amount);
  if (rounded === ANNUAL_SUBSCRIPTION_PRICE) return '1y';
  if (rounded === LEGACY_SIX_MONTH_PLAN.price) return '6m';
  if (rounded === MONTHLY_SUBSCRIPTION_PRICE || rounded === ROUNDED_MONTHLY_DEPOSIT) return '1m';
  return null;
}

/**
 * Checks whether an outgoing client SMS references one of the configured workshop deposit numbers.
 */
export function smsMatchesConfiguredDepositNumber(
  sms: ParsedMobileMoneySms,
  settings: Pick<PaymentSettings, 'mtnNumber' | 'orangeNumber'>,
): boolean {
  const expected =
    sms.provider === 'mtn_momo'
      ? settings.mtnNumber
      : sms.provider === 'orange_money'
        ? settings.orangeNumber
        : '';
  if (!expected) return false;
  if (sms.counterpartyPhone && phonesMatchSuffix(sms.counterpartyPhone, expected, 8)) {
    return true;
  }
  const expectedDigits = normalizePhoneDigits(expected);
  const bodyDigits = normalizePhoneDigits(sms.rawBody);
  if (expectedDigits.length >= 8) {
    return bodyDigits.includes(expectedDigits.slice(-8));
  }
  return false;
}

export function sanitizeTransactionCode(raw: string): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9.\-_]/g, '')
    .slice(0, 48);
}
