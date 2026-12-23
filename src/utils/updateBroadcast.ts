export type BroadcastAudience = 'new_7d' | 'new_30d' | 'active' | 'all';

export interface BroadcastWorkshopCandidate {
  id: number;
  email: string;
  atelierName: string;
  atelierPhone: string;
  status: 'trial' | 'active' | 'expired' | 'suspended';
  createdAt: string;
}

export interface UpdateMessageParams {
  version: string;
  title: string;
  summary: string;
  atelierName?: string;
  appUrl?: string;
}

export function normalizeWhatsAppDigits(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return '';
  // Default Cameroon 9-digit local numbers starting with 6 or 2 -> prefix 237
  if (digits.length === 9 && (digits.startsWith('6') || digits.startsWith('2'))) {
    return `237${digits}`;
  }
  return digits;
}

export function buildWhatsAppLink(rawPhone: string, message: string): string {
  const digits = normalizeWhatsAppDigits(rawPhone);
  const encoded = encodeURIComponent(message);
  if (digits.length >= 8) {
    return `https://wa.me/${digits}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}

export function buildUpdateWhatsAppMessage(params: UpdateMessageParams): string {
  const greetingName = params.atelierName?.trim()
    ? `Bonjour ${params.atelierName.trim()},`
    : 'Bonjour cher partenaire couturier,';
  const versionTag = params.version.trim() ? ` (${params.version.trim()})` : '';
  const title = params.title.trim() || 'Nouvelles fonctionnalités disponibles';
  const summaryLines = params.summary
    .trim()
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => (line.startsWith('-') || line.startsWith('•') ? line : `• ${line}`));

  const parts: string[] = [
    greetingName,
    '',
    `✨ *Cahier du tailleur${versionTag} — ${title}*`,
    '',
    'Une nouvelle mise à jour professionnelle est disponible sur votre application :',
  ];

  if (summaryLines.length > 0) {
    parts.push(...summaryLines);
  }

  parts.push(
    '',
    'Ouvrez simplement votre application pour profiter immédiatement de ces nouveautés (mise à jour automatique).',
  );

  if (params.appUrl?.trim()) {
    parts.push(`👉 Accéder à l’application : ${params.appUrl.trim()}`);
  }

  parts.push('', 'L’équipe Cahier du tailleur — Toujours à vos côtés.');
  return parts.join('\n');
}

export function filterWorkshopsForBroadcast(
  workshops: BroadcastWorkshopCandidate[],
  audience: BroadcastAudience,
  nowMs = Date.now(),
): BroadcastWorkshopCandidate[] {
  const DAY_MS = 24 * 60 * 60 * 1000;
  return workshops.filter((w) => {
    if (normalizeWhatsAppDigits(w.atelierPhone).length < 8) return false;
    if (w.status === 'suspended') return false;
    const createdMs = Date.parse(w.createdAt);
    if (audience === 'new_7d') {
      return Number.isFinite(createdMs) && nowMs - createdMs <= 7 * DAY_MS;
    }
    if (audience === 'new_30d') {
      return Number.isFinite(createdMs) && nowMs - createdMs <= 30 * DAY_MS;
    }
    if (audience === 'active') {
      return w.status === 'active' || w.status === 'trial';
    }
    return true;
  });
}
