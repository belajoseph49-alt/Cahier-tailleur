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
  return `Bonjour ! Installez Cahier du tailleur sur votre téléphone pour gérer vos mesures, commandes et paiements${by} :\n${url}`;
}
