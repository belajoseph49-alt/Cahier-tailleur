/**
 * Pure field-agent compensation, target tracking, and referral link logic.
 *
 * Rules (monthly):
 * - Monthly target: 120 accounts / month (5 / day)
 * - < 120 accounts: 0 FCFA unlocked yet (progress tracked toward 120)
 * - >= 120 accounts:
 *   - Base salary: 50,000 FCFA (configurable per agent)
 *   - Bonus: 5,000 FCFA per extra account above 120 (configurable per agent)
 *   - Total = baseSalary + (count - monthlyTarget) * bonusPerAccount
 */

export const DEFAULT_AGENT_MONTHLY_TARGET = 120;
export const DEFAULT_AGENT_DAILY_TARGET = 5;
export const DEFAULT_AGENT_BASE_SALARY = 50000;
export const DEFAULT_AGENT_BONUS_STEP = 5000;

export interface AgentCompensationConfig {
  monthlyTarget?: number;
  baseSalary?: number;
  bonusPerStep?: number;
}

export interface AgentCompensationBreakdown {
  count: number;
  monthlyTarget: number;
  extraAccounts: number;
  tier: 'en_cours' | 'objectif_120' | 'prime_active';
  tierLabel: string;
  baseSalary: number;
  bonus: number;
  totalPay: number;
  progressPercent: number;
  remainingForTarget: number;
  nextMilestoneCount: number | null;
  nextMilestoneLabel: string;
}

export function calculateAgentCompensation(
  rawCount: number,
  config: AgentCompensationConfig = {},
): AgentCompensationBreakdown {
  const count = Math.max(0, Math.floor(Number(rawCount) || 0));
  const monthlyTarget = Math.max(1, Math.floor(config.monthlyTarget ?? DEFAULT_AGENT_MONTHLY_TARGET));
  const baseUnit = Math.max(0, Math.floor(config.baseSalary ?? DEFAULT_AGENT_BASE_SALARY));
  const bonusPerAccount = Math.max(0, Math.floor(config.bonusPerStep ?? DEFAULT_AGENT_BONUS_STEP));

  const progressPercent = Math.min(100, Math.round((count / monthlyTarget) * 100));
  const remainingForTarget = Math.max(0, monthlyTarget - count);

  if (count < monthlyTarget) {
    return {
      count,
      monthlyTarget,
      extraAccounts: 0,
      tier: 'en_cours',
      tierLabel: 'Objectif en cours',
      baseSalary: 0,
      bonus: 0,
      totalPay: 0,
      progressPercent,
      remainingForTarget,
      nextMilestoneCount: monthlyTarget,
      nextMilestoneLabel: `${monthlyTarget} comptes (${baseUnit.toLocaleString('fr-FR')} F)`,
    };
  }

  const extraAccounts = Math.max(0, count - monthlyTarget);
  const bonus = extraAccounts * bonusPerAccount;

  return {
    count,
    monthlyTarget,
    extraAccounts,
    tier: extraAccounts > 0 ? 'prime_active' : 'objectif_120',
    tierLabel: extraAccounts > 0 ? `Prime active (+${extraAccounts})` : 'Objectif atteint',
    baseSalary: baseUnit,
    bonus,
    totalPay: baseUnit + bonus,
    progressPercent: 100,
    remainingForTarget: 0,
    nextMilestoneCount: count + 1,
    nextMilestoneLabel: `+${bonusPerAccount.toLocaleString('fr-FR')} F par compte supplémentaire`,
  };
}

export function normalizeAgentCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 32);
}

export function generateDefaultAgentCode(name: string): string {
  const clean = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
  const suffix = String(Math.floor(100 + Math.random() * 900));
  return `AG-${clean || 'TERRAIN'}${suffix}`;
}

export function buildAgentReferralUrl(origin: string, agentCode: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const code = normalizeAgentCode(agentCode);
  return `${cleanOrigin}/?install=1&ref=${encodeURIComponent(code)}`;
}

export function buildAgentPortalUrl(origin: string, agentCode?: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  if (!agentCode) return `${cleanOrigin}/agent`;
  return `${cleanOrigin}/agent?code=${encodeURIComponent(normalizeAgentCode(agentCode))}`;
}

export function buildAgentReferralShareMessage(
  origin: string,
  agentCode: string,
  agentName?: string,
): string {
  const url = buildAgentReferralUrl(origin, agentCode);
  const by = agentName ? ` (conseiller : ${agentName})` : '';
  return `Bonjour ! Installez Cahier du tailleur sur votre téléphone pour gérer vos mesures, commandes et encaissements — 1 mois d’essai offert après inscription${by} :\n${url}\nCode de parrainage : ${normalizeAgentCode(agentCode)}`;
}

export interface RecruitedAccountEntry {
  id: number;
  atelierName: string;
  email: string;
  atelierPhone: string;
  status: 'trial' | 'active' | 'expired' | 'suspended';
  createdAt: string;
}

export interface DateGroupedAccounts {
  dateKey: string; // YYYY-MM-DD
  dateLabel: string;
  count: number;
  dailyTarget: number;
  dailyTargetReached: boolean;
  accounts: RecruitedAccountEntry[];
}

export interface AgentMonthlyJournalSummary {
  monthKey: string;
  days: DateGroupedAccounts[];
  activeDaysCount: number;
  daysTargetReachedCount: number;
  monthCount: number;
  monthlyTarget: number;
  monthlyTargetReached: boolean;
  remainingForMonthlyTarget: number;
  todayKey: string;
  todayCount: number;
  dailyTarget: number;
  todayTargetReached: boolean;
  remainingForDailyTarget: number;
}

function toLocalDateKey(isoOrDate: string | Date): string {
  const dt = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(dt.getTime())) return '0000-00-00';
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatJournalDateLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map((n) => Number.parseInt(n, 10));
  if (!y || !m || !d) return dateKey;
  const dt = new Date(y, m - 1, d);
  if (Number.isNaN(dt.getTime())) return dateKey;
  const label = dt.toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function groupRecruitedAccountsByDate(
  accounts: RecruitedAccountEntry[],
  dailyTarget = DEFAULT_AGENT_DAILY_TARGET,
): DateGroupedAccounts[] {
  const safeTarget = Math.max(1, Math.floor(Number(dailyTarget) || DEFAULT_AGENT_DAILY_TARGET));
  const byDate = new Map<string, RecruitedAccountEntry[]>();

  const sorted = [...accounts].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );

  for (const acc of sorted) {
    const key = toLocalDateKey(acc.createdAt);
    const list = byDate.get(key) ?? [];
    list.push(acc);
    byDate.set(key, list);
  }

  return Array.from(byDate.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([dateKey, items]) => ({
      dateKey,
      dateLabel: formatJournalDateLabel(dateKey),
      count: items.length,
      dailyTarget: safeTarget,
      dailyTargetReached: items.length >= safeTarget,
      accounts: items,
    }));
}

export function computeAgentMonthlyJournal(
  accounts: RecruitedAccountEntry[],
  monthKey: string,
  dailyTarget = DEFAULT_AGENT_DAILY_TARGET,
  monthlyTarget = DEFAULT_AGENT_MONTHLY_TARGET,
  now: Date = new Date(),
): AgentMonthlyJournalSummary {
  const safeDaily = Math.max(1, Math.floor(Number(dailyTarget) || DEFAULT_AGENT_DAILY_TARGET));
  const safeMonthly = Math.max(
    1,
    Math.floor(Number(monthlyTarget) || DEFAULT_AGENT_MONTHLY_TARGET),
  );
  const days = groupRecruitedAccountsByDate(accounts, safeDaily);
  const daysTargetReachedCount = days.filter((d) => d.dailyTargetReached).length;
  const todayKey = toLocalDateKey(now);
  const todayEntry = days.find((d) => d.dateKey === todayKey);
  const todayCount = todayEntry?.count ?? 0;
  const monthCount = accounts.length;

  return {
    monthKey,
    days,
    activeDaysCount: days.length,
    daysTargetReachedCount,
    monthCount,
    monthlyTarget: safeMonthly,
    monthlyTargetReached: monthCount >= safeMonthly,
    remainingForMonthlyTarget: Math.max(0, safeMonthly - monthCount),
    todayKey,
    todayCount,
    dailyTarget: safeDaily,
    todayTargetReached: todayCount >= safeDaily,
    remainingForDailyTarget: Math.max(0, safeDaily - todayCount),
  };
}
