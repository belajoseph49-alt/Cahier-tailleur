import { UNPAID_TRIAL_START_MS } from '../utils/tailor';
import crypto from 'crypto';
import { and, desc, eq, gt, isNull, lte, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { agentSessions, fieldAgents, users } from './schema.ts';
import { INITIAL_ADMIN_EMAIL, getEnvAdminEmails, isEmailInAdminTable } from './atelier.ts';
import {
  PIN_LOCKOUT_MS,
  PIN_MAX_ATTEMPTS,
  SESSION_TTL_MS,
  generateSessionToken,
  hashPin,
  hashSessionToken,
  isValidPinFormat,
  verifyPin,
} from '../utils/authCrypto.ts';
import {
  DEFAULT_AGENT_BASE_SALARY,
  DEFAULT_AGENT_BONUS_STEP,
  DEFAULT_AGENT_DAILY_TARGET,
  DEFAULT_AGENT_MONTHLY_TARGET,
  calculateAgentCompensation,
  generateDefaultAgentCode,
  normalizeAgentCode,
  type AgentCompensationBreakdown,
} from '../utils/agentCompensation.ts';
import {
  computeSubscriptionStatus,
  currentMonthKey,
  isValidLang,
  isValidPlanId,
  normalizeAdminEmail,
  normalizeMonthKey,
} from '../utils/tailor.ts';

export interface RecruitedWorkshopSummary {
  id: number;
  atelierName: string;
  email: string;
  atelierPhone: string;
  status: 'trial' | 'active' | 'expired' | 'suspended';
  createdAt: string;
}

export interface FieldAgentAdminSummary {
  id: number;
  name: string;
  code: string;
  phone: string;
  zone: string;
  active: boolean;
  monthlyTarget: number;
  dailyTarget: number;
  baseSalary: number;
  bonusPerStep: number;
  todayCount: number;
  monthCount: number;
  totalCount: number;
  compensation: AgentCompensationBreakdown;
  monthAccounts: RecruitedWorkshopSummary[];
  createdAt: string;
}

export interface AgentSessionIdentity {
  agentId: number;
  name: string;
  code: string;
  phone: string;
  zone: string;
}

function sameUtcDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function monthKeyOfDate(dt: Date): string {
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

function workshopEffectiveStatus(u: {
  suspendedAt: Date | null;
  trialStartedAt: Date;
  subscriptionPlan: string | null;
  subscriptionExpiresAt: Date | null;
}): 'trial' | 'active' | 'expired' | 'suspended' {
  if (u.suspendedAt) return 'suspended';
  const st = computeSubscriptionStatus(u.trialStartedAt.toISOString(), {
    plan: isValidPlanId(u.subscriptionPlan) ? u.subscriptionPlan : null,
    expiresAt: u.subscriptionExpiresAt ? u.subscriptionExpiresAt.toISOString() : null,
    history: [],
  });
  return st.status;
}

export async function listFieldAgentsForAdmin(rawMonthKey?: string) {
  const monthKey = rawMonthKey ? normalizeMonthKey(rawMonthKey) : currentMonthKey();
  const now = new Date();

  const [agents, recruitedUsers] = await Promise.all([
    db.select().from(fieldAgents).orderBy(desc(fieldAgents.createdAt)),
    db
      .select({
        id: users.id,
        email: users.email,
        atelierName: users.atelierName,
        atelierPhone: users.atelierPhone,
        recruitedByAgentId: users.recruitedByAgentId,
        recruitedAt: users.recruitedAt,
        createdAt: users.createdAt,
        suspendedAt: users.suspendedAt,
        trialStartedAt: users.trialStartedAt,
        subscriptionPlan: users.subscriptionPlan,
        subscriptionExpiresAt: users.subscriptionExpiresAt,
      })
      .from(users)
      .where(sql`${users.recruitedByAgentId} IS NOT NULL`)
      .orderBy(desc(users.createdAt)),
  ]);

  const byAgent = new Map<number, typeof recruitedUsers>();
  for (const u of recruitedUsers) {
    if (!u.recruitedByAgentId) continue;
    const list = byAgent.get(u.recruitedByAgentId) ?? [];
    list.push(u);
    byAgent.set(u.recruitedByAgentId, list);
  }

  let activeAgentsCount = 0;
  let monthTotalAccounts = 0;
  let todayTotalAccounts = 0;
  let targetReachedCount = 0;
  let totalPayroll = 0;

  const items: FieldAgentAdminSummary[] = agents.map((a) => {
    if (a.active) activeAgentsCount += 1;
    const allRecruited = byAgent.get(a.id) ?? [];
    let todayCount = 0;
    const monthAccounts: RecruitedWorkshopSummary[] = [];

    for (const u of allRecruited) {
      const dt = u.recruitedAt ?? u.createdAt;
      if (sameUtcDay(dt, now)) {
        todayCount += 1;
      }
      if (monthKeyOfDate(dt) === monthKey) {
        monthAccounts.push({
          id: u.id,
          atelierName: u.atelierName,
          email: u.email,
          atelierPhone: u.atelierPhone ?? '',
          status: workshopEffectiveStatus(u),
          createdAt: dt.toISOString(),
        });
      }
    }

    const monthCount = monthAccounts.length;
    const compensation = calculateAgentCompensation(monthCount, {
      monthlyTarget: a.monthlyTarget,
      baseSalary: a.baseSalary,
      bonusPerStep: a.bonusPerStep,
    });

    todayTotalAccounts += todayCount;
    monthTotalAccounts += monthCount;
    if (monthCount >= a.monthlyTarget) targetReachedCount += 1;
    totalPayroll += compensation.totalPay;

    return {
      id: a.id,
      name: a.name,
      code: a.code,
      phone: a.phone,
      zone: a.zone,
      active: a.active,
      monthlyTarget: a.monthlyTarget,
      dailyTarget: a.dailyTarget,
      baseSalary: a.baseSalary,
      bonusPerStep: a.bonusPerStep,
      todayCount,
      monthCount,
      totalCount: allRecruited.length,
      compensation,
      monthAccounts,
      createdAt: a.createdAt.toISOString(),
    };
  });

  // Sort by highest monthly count first, then newest
  items.sort((a, b) => b.monthCount - a.monthCount || b.id - a.id);

  return {
    monthKey,
    stats: {
      totalAgents: agents.length,
      activeAgents: activeAgentsCount,
      todayTotalAccounts,
      monthTotalAccounts,
      targetReachedCount,
      totalPayroll,
    },
    agents: items,
  };
}

export async function createFieldAgent(
  input: {
    name: string;
    code?: string;
    phone?: string;
    zone?: string;
    pin: string;
    monthlyTarget?: number;
    dailyTarget?: number;
    baseSalary?: number;
    bonusPerStep?: number;
  },
  createdBy: string,
): Promise<{ status: 'created'; agentId: number; code: string } | { status: 'code_exists' }> {
  const name = input.name.trim().slice(0, 120);
  const rawCode = input.code?.trim()
    ? normalizeAgentCode(input.code)
    : generateDefaultAgentCode(name);
  const code = rawCode || generateDefaultAgentCode(name);

  const [existing] = await db
    .select({ id: fieldAgents.id })
    .from(fieldAgents)
    .where(sql`upper(${fieldAgents.code}) = ${code}`)
    .limit(1);
  if (existing) {
    return { status: 'code_exists' };
  }

  const pinHash = await hashPin(input.pin);
  const monthlyTarget = Math.max(
    1,
    Math.min(2000, Math.floor(input.monthlyTarget ?? DEFAULT_AGENT_MONTHLY_TARGET)),
  );
  const dailyTarget = Math.max(
    1,
    Math.min(200, Math.floor(input.dailyTarget ?? DEFAULT_AGENT_DAILY_TARGET)),
  );
  const baseSalary = Math.max(
    0,
    Math.min(5000000, Math.floor(input.baseSalary ?? DEFAULT_AGENT_BASE_SALARY)),
  );
  const bonusPerStep = Math.max(
    0,
    Math.min(500000, Math.floor(input.bonusPerStep ?? DEFAULT_AGENT_BONUS_STEP)),
  );

  const [created] = await db
    .insert(fieldAgents)
    .values({
      name,
      code,
      phone: (input.phone ?? '').trim().slice(0, 40),
      zone: (input.zone ?? '').trim().slice(0, 120),
      pinHash,
      active: true,
      monthlyTarget,
      dailyTarget,
      baseSalary,
      bonusPerStep,
      createdBy: normalizeAdminEmail(createdBy).slice(0, 160),
    })
    .returning({ id: fieldAgents.id, code: fieldAgents.code });

  return { status: 'created', agentId: created.id, code: created.code };
}

export async function updateFieldAgent(
  agentId: number,
  patch: {
    name?: string;
    phone?: string;
    zone?: string;
    active?: boolean;
    pin?: string;
    monthlyTarget?: number;
    dailyTarget?: number;
    baseSalary?: number;
    bonusPerStep?: number;
  },
): Promise<boolean> {
  const fields: Partial<typeof fieldAgents.$inferInsert> = {
    updatedAt: new Date(),
  };

  if (typeof patch.name === 'string' && patch.name.trim()) {
    fields.name = patch.name.trim().slice(0, 120);
  }
  if (typeof patch.phone === 'string') {
    fields.phone = patch.phone.trim().slice(0, 40);
  }
  if (typeof patch.zone === 'string') {
    fields.zone = patch.zone.trim().slice(0, 120);
  }
  if (typeof patch.active === 'boolean') {
    fields.active = patch.active;
  }
  if (typeof patch.monthlyTarget === 'number' && Number.isFinite(patch.monthlyTarget)) {
    fields.monthlyTarget = Math.max(1, Math.min(2000, Math.floor(patch.monthlyTarget)));
  }
  if (typeof patch.dailyTarget === 'number' && Number.isFinite(patch.dailyTarget)) {
    fields.dailyTarget = Math.max(1, Math.min(200, Math.floor(patch.dailyTarget)));
  }
  if (typeof patch.baseSalary === 'number' && Number.isFinite(patch.baseSalary)) {
    fields.baseSalary = Math.max(0, Math.min(5000000, Math.floor(patch.baseSalary)));
  }
  if (typeof patch.bonusPerStep === 'number' && Number.isFinite(patch.bonusPerStep)) {
    fields.bonusPerStep = Math.max(0, Math.min(500000, Math.floor(patch.bonusPerStep)));
  }
  if (patch.pin && isValidPinFormat(patch.pin)) {
    fields.pinHash = await hashPin(patch.pin);
    fields.pinFailedAttempts = 0;
    fields.pinLockedUntil = null;
  }

  return db.transaction(async (tx) => {
    const updated = await tx
      .update(fieldAgents)
      .set(fields)
      .where(eq(fieldAgents.id, agentId))
      .returning({ id: fieldAgents.id });
    if (updated.length === 0) return false;
    if (patch.active === false) {
      await tx.delete(agentSessions).where(eq(agentSessions.agentId, agentId));
    }
    return true;
  });
}

export async function deleteFieldAgent(agentId: number): Promise<boolean> {
  const deleted = await db
    .delete(fieldAgents)
    .where(eq(fieldAgents.id, agentId))
    .returning({ id: fieldAgents.id });
  return deleted.length > 0;
}

export async function verifyFieldAgentLogin(
  rawCode: string,
  pin: string,
): Promise<
  | {
      ok: true;
      token: string;
      expiresAt: string;
      agent: AgentSessionIdentity;
    }
  | {
      ok: false;
      error: 'invalid_credentials' | 'disabled' | 'locked';
      lockedUntil?: string;
    }
> {
  if (!isValidPinFormat(pin)) {
    return { ok: false, error: 'invalid_credentials' };
  }
  const code = normalizeAgentCode(rawCode);
  if (!code) {
    return { ok: false, error: 'invalid_credentials' };
  }

  const now = new Date();
  const [agent] = await db
    .select()
    .from(fieldAgents)
    .where(sql`upper(${fieldAgents.code}) = ${code}`)
    .limit(1);

  if (!agent) {
    return { ok: false, error: 'invalid_credentials' };
  }
  if (!agent.active) {
    return { ok: false, error: 'disabled' };
  }
  if (agent.pinLockedUntil && agent.pinLockedUntil.getTime() > now.getTime()) {
    return {
      ok: false,
      error: 'locked',
      lockedUntil: agent.pinLockedUntil.toISOString(),
    };
  }

  const valid = await verifyPin(pin, agent.pinHash);
  if (!valid) {
    const nextAttempts = (agent.pinFailedAttempts ?? 0) + 1;
    const lockedUntil =
      nextAttempts >= PIN_MAX_ATTEMPTS
        ? new Date(now.getTime() + PIN_LOCKOUT_MS)
        : null;
    await db
      .update(fieldAgents)
      .set({
        pinFailedAttempts: lockedUntil ? 0 : nextAttempts,
        pinLockedUntil: lockedUntil,
        updatedAt: now,
      })
      .where(eq(fieldAgents.id, agent.id));
    if (lockedUntil) {
      return { ok: false, error: 'locked', lockedUntil: lockedUntil.toISOString() };
    }
    return { ok: false, error: 'invalid_credentials' };
  }

  await db
    .update(fieldAgents)
    .set({ pinFailedAttempts: 0, pinLockedUntil: null, updatedAt: now })
    .where(eq(fieldAgents.id, agent.id));

  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await db.insert(agentSessions).values({
    agentId: agent.id,
    tokenHash,
    expiresAt,
  });

  return {
    ok: true,
    token,
    expiresAt: expiresAt.toISOString(),
    agent: {
      agentId: agent.id,
      name: agent.name,
      code: agent.code,
      phone: agent.phone,
      zone: agent.zone,
    },
  };
}

export async function verifyAgentSessionToken(
  token: string,
): Promise<AgentSessionIdentity | null> {
  const tokenHash = hashSessionToken(token);
  const now = new Date();
  const [row] = await db
    .select({
      sessionId: agentSessions.id,
      agentId: fieldAgents.id,
      name: fieldAgents.name,
      code: fieldAgents.code,
      phone: fieldAgents.phone,
      zone: fieldAgents.zone,
      active: fieldAgents.active,
    })
    .from(agentSessions)
    .innerJoin(fieldAgents, eq(agentSessions.agentId, fieldAgents.id))
    .where(and(eq(agentSessions.tokenHash, tokenHash), gt(agentSessions.expiresAt, now)))
    .limit(1);

  if (!row || !row.active) return null;

  void db
    .update(agentSessions)
    .set({ lastSeenAt: now })
    .where(eq(agentSessions.id, row.sessionId))
    .catch(() => {});

  return {
    agentId: row.agentId,
    name: row.name,
    code: row.code,
    phone: row.phone,
    zone: row.zone,
  };
}

export async function revokeAgentSessionToken(token: string): Promise<void> {
  const tokenHash = hashSessionToken(token);
  await db.delete(agentSessions).where(eq(agentSessions.tokenHash, tokenHash));
}

export async function getAgentDashboard(agentId: number, rawMonthKey?: string) {
  const monthKey = rawMonthKey ? normalizeMonthKey(rawMonthKey) : currentMonthKey();
  const now = new Date();

  const [agent] = await db
    .select()
    .from(fieldAgents)
    .where(eq(fieldAgents.id, agentId))
    .limit(1);
  if (!agent) return null;

  const recruited = await db
    .select({
      id: users.id,
      email: users.email,
      atelierName: users.atelierName,
      atelierPhone: users.atelierPhone,
      recruitedAt: users.recruitedAt,
      createdAt: users.createdAt,
      suspendedAt: users.suspendedAt,
      trialStartedAt: users.trialStartedAt,
      subscriptionPlan: users.subscriptionPlan,
      subscriptionExpiresAt: users.subscriptionExpiresAt,
    })
    .from(users)
    .where(eq(users.recruitedByAgentId, agentId))
    .orderBy(desc(users.createdAt));

  let todayCount = 0;
  const monthAccounts: RecruitedWorkshopSummary[] = [];
  for (const u of recruited) {
    const dt = u.recruitedAt ?? u.createdAt;
    if (sameUtcDay(dt, now)) todayCount += 1;
    if (monthKeyOfDate(dt) === monthKey) {
      monthAccounts.push({
        id: u.id,
        atelierName: u.atelierName,
        email: u.email,
        atelierPhone: u.atelierPhone ?? '',
        status: workshopEffectiveStatus(u),
        createdAt: dt.toISOString(),
      });
    }
  }

  const compensation = calculateAgentCompensation(monthAccounts.length, {
    monthlyTarget: agent.monthlyTarget,
    baseSalary: agent.baseSalary,
    bonusPerStep: agent.bonusPerStep,
  });

  return {
    monthKey,
    agent: {
      id: agent.id,
      name: agent.name,
      code: agent.code,
      phone: agent.phone,
      zone: agent.zone,
      monthlyTarget: agent.monthlyTarget,
      dailyTarget: agent.dailyTarget,
      baseSalary: agent.baseSalary,
      bonusPerStep: agent.bonusPerStep,
    },
    stats: {
      todayCount,
      monthCount: monthAccounts.length,
      totalCount: recruited.length,
    },
    compensation,
    accounts: monthAccounts,
  };
}

export async function agentCreateTailorWorkshop(
  agentId: number,
  input: {
    email: string;
    atelierName: string;
    atelierPhone?: string;
    lang?: string;
    pin?: string;
  },
): Promise<{ status: 'created'; email: string; atelierName: string } | { status: 'exists' | 'agent_inactive' }> {
  const [agent] = await db
    .select({ id: fieldAgents.id, active: fieldAgents.active })
    .from(fieldAgents)
    .where(eq(fieldAgents.id, agentId))
    .limit(1);
  if (!agent || !agent.active) {
    return { status: 'agent_inactive' };
  }

  const email = normalizeAdminEmail(input.email);
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(sql`lower(${users.email}) = ${email}`)
    .limit(1);
  // Un agent ne doit jamais pouvoir ouvrir un compte sur l'adresse d'un administrateur.
  const reservedForAdmin =
    email === INITIAL_ADMIN_EMAIL ||
    getEnvAdminEmails().has(email) ||
    (await isEmailInAdminTable(email));
  if (existing || reservedForAdmin) {
    return { status: 'exists' };
  }

  const now = new Date();
  const pinHash =
    input.pin && isValidPinFormat(input.pin) ? await hashPin(input.pin) : null;
  const atelierName = input.atelierName.trim().slice(0, 120);
  const atelierPhone = (input.atelierPhone ?? '').trim().slice(0, 40);
  const lang = input.lang && isValidLang(input.lang) ? input.lang : 'fr';

  await db.insert(users).values({
    uid: `agent:${crypto.randomUUID()}`,
    email,
    atelierName,
    atelierPhone,
    lang,
    pinHash,
    pinUpdatedAt: pinHash ? now : null,
    // L'agent saisit l'adresse : elle n'est pas prouvée tant que le titulaire
    // ne s'est pas connecté avec Google ou un code reçu par e-mail.
    emailVerifiedAt: null,
    trialStartedAt: new Date(UNPAID_TRIAL_START_MS),
    recruitedByAgentId: agentId,
    recruitedAt: now,
    createdAt: now,
    updatedAt: now,
  });

  return { status: 'created', email, atelierName };
}

const REFERRAL_ATTRIBUTION_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export async function attributeUserReferralDetailed(
  userId: number,
  rawAgentCode: string,
): Promise<
  | { status: 'linked'; agentId: number; agentName: string; agentCode: string }
  | { status: 'invalid_code' | 'already_linked' | 'window_expired' }
> {
  const code = normalizeAgentCode(rawAgentCode);
  if (!code) return { status: 'invalid_code' };

  const [agent] = await db
    .select({ id: fieldAgents.id, name: fieldAgents.name, code: fieldAgents.code, active: fieldAgents.active })
    .from(fieldAgents)
    .where(sql`upper(${fieldAgents.code}) = ${code}`)
    .limit(1);
  if (!agent || !agent.active) return { status: 'invalid_code' };

  const [targetUser] = await db
    .select({
      id: users.id,
      recruitedByAgentId: users.recruitedByAgentId,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!targetUser) return { status: 'invalid_code' };
  if (targetUser.recruitedByAgentId) return { status: 'already_linked' };

  const cutoff = new Date(Date.now() - REFERRAL_ATTRIBUTION_WINDOW_MS);
  if (targetUser.createdAt.getTime() < cutoff.getTime()) {
    return { status: 'window_expired' };
  }

  const updated = await db
    .update(users)
    .set({
      recruitedByAgentId: agent.id,
      recruitedAt: new Date(),
    })
    .where(and(eq(users.id, userId), isNull(users.recruitedByAgentId)))
    .returning({ id: users.id });

  if (updated.length === 0) return { status: 'already_linked' };
  return { status: 'linked', agentId: agent.id, agentName: agent.name, agentCode: agent.code };
}

export async function attributeUserReferralByCode(
  userId: number,
  rawAgentCode: string,
): Promise<boolean> {
  const res = await attributeUserReferralDetailed(userId, rawAgentCode);
  return res.status === 'linked';
}

export async function cleanupExpiredAgentSessions(): Promise<number> {
  const deleted = await db
    .delete(agentSessions)
    .where(lte(agentSessions.expiresAt, new Date()))
    .returning({ id: agentSessions.id });
  return deleted.length;
}
