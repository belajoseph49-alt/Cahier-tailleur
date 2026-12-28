import { UNPAID_TRIAL_START_MS } from '../utils/tailor';
import { and, asc, desc, eq, gt, isNull, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { appSessions, authCodes, employees, orders, users } from './schema.ts';
import {
  AUTH_CODE_MAX_ATTEMPTS,
  AUTH_CODE_TTL_MS,
  PIN_LOCKOUT_MS,
  PIN_MAX_ATTEMPTS,
  SESSION_TTL_MS,
  generateAuthCode,
  generateSessionToken,
  hashAuthCode,
  hashPin,
  hashSessionToken,
  isValidAuthCodeFormat,
  isValidPinFormat,
  verifyAuthCode,
  verifyPin,
} from '../utils/authCrypto.ts';
import {
  currentMonthKey,
  normalizeAdminEmail,
  normalizeEmployeeIdentifier,
} from '../utils/tailor.ts';
import { isEmailDeliveryConfigured } from '../lib/mailer.ts';

export interface SessionIdentity {
  uid: string;
  email: string;
  email_verified: boolean;
  authMethod: 'firebase' | 'pin' | 'code';
  role: 'owner' | 'employee';
  employeeId?: number;
  employeeName?: string;
  userId?: number;
}

export interface AuthCodeAuditRow {
  id: number;
  email: string;
  purpose: 'login' | 'pin_reset';
  issuedBy: string;
  deliveryMethod: 'email' | 'admin';
  status: 'active' | 'used' | 'expired' | 'locked';
  attempts: number;
  expiresAt: string;
  usedAt: string | null;
  createdAt: string;
}

export interface EmployeeSummaryRow {
  id: number;
  name: string;
  identifier: string;
  phone: string;
  active: boolean;
  ordersCount: number;
  totalCollected: number;
  monthCollected: number;
  createdAt: string;
}

function normalizeEmail(raw: string): string {
  return normalizeAdminEmail(raw);
}

export async function findUserByEmail(rawEmail: string) {
  const email = normalizeEmail(rawEmail);
  if (!email) return null;
  const [row] = await db
    .select()
    .from(users)
    .where(sql`lower(${users.email}) = ${email}`)
    .orderBy(sql`(${users.pinHash} IS NOT NULL) DESC`, desc(users.updatedAt))
    .limit(1);
  return row ?? null;
}

export async function findEmployeeByIdentifier(rawIdentifier: string) {
  const id = normalizeEmployeeIdentifier(rawIdentifier);
  if (!id) return null;
  const [row] = await db
    .select({
      employee: employees,
      ownerUid: users.uid,
      ownerEmail: users.email,
      ownerSuspendedAt: users.suspendedAt,
    })
    .from(employees)
    .innerJoin(users, eq(employees.ownerUserId, users.id))
    .where(sql`lower(${employees.identifier}) = ${id}`)
    .limit(1);
  return row ?? null;
}

export async function getUserSecurityStatus(uid: string) {
  const [row] = await db
    .select({
      id: users.id,
      email: users.email,
      hasPin: sql<boolean>`${users.pinHash} IS NOT NULL`,
      pinUpdatedAt: users.pinUpdatedAt,
      emailVerifiedAt: users.emailVerifiedAt,
    })
    .from(users)
    .where(eq(users.uid, uid))
    .limit(1);
  if (!row) {
    return {
      hasPin: false,
      pinUpdatedAt: null,
      emailDeliveryConfigured: isEmailDeliveryConfigured(),
    };
  }
  return {
    hasPin: Boolean(row.hasPin),
    pinUpdatedAt: row.pinUpdatedAt ? row.pinUpdatedAt.toISOString() : null,
    emailDeliveryConfigured: isEmailDeliveryConfigured(),
  };
}

export async function setPinForUserByUid(
  uid: string,
  newPin: string,
  currentPin?: string,
): Promise<
  | { ok: true; pinUpdatedAt: string }
  | { ok: false; error: 'invalid_pin' | 'wrong_current_pin' | 'not_found' }
> {
  if (!isValidPinFormat(newPin)) {
    return { ok: false, error: 'invalid_pin' };
  }
  const [existing] = await db
    .select()
    .from(users)
    .where(eq(users.uid, uid))
    .limit(1);
  if (!existing) {
    return { ok: false, error: 'not_found' };
  }
  if (existing.pinHash && currentPin !== undefined) {
    const valid = await verifyPin(currentPin, existing.pinHash);
    if (!valid) {
      return { ok: false, error: 'wrong_current_pin' };
    }
  }
  const hashed = await hashPin(newPin);
  const now = new Date();
  await db
    .update(users)
    .set({
      pinHash: hashed,
      pinUpdatedAt: now,
      pinFailedAttempts: 0,
      pinLockedUntil: null,
      updatedAt: now,
    })
    .where(eq(users.id, existing.id));

  return { ok: true, pinUpdatedAt: now.toISOString() };
}

export async function clearPinForUserById(userId: number): Promise<boolean> {
  return db.transaction(async (tx) => {
    const updated = await tx
      .update(users)
      .set({
        pinHash: null,
        pinUpdatedAt: null,
        pinFailedAttempts: 0,
        pinLockedUntil: null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning({ id: users.id });
    if (updated.length === 0) return false;
    await tx
      .delete(appSessions)
      .where(and(eq(appSessions.userId, userId), eq(appSessions.role, 'owner')));
    return true;
  });
}

export async function createManualSession(
  userId: number,
  authMethod: 'pin' | 'code',
  role: 'owner' | 'employee' = 'owner',
  employeeId?: number,
): Promise<{ token: string; expiresAt: string }> {
  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await db.insert(appSessions).values({
    userId,
    role,
    employeeId: role === 'employee' ? employeeId ?? null : null,
    tokenHash,
    authMethod,
    expiresAt,
  });

  return { token, expiresAt: expiresAt.toISOString() };
}

export async function verifyManualSessionToken(
  token: string,
): Promise<SessionIdentity | null> {
  const tokenHash = hashSessionToken(token);
  const now = new Date();

  const [row] = await db
    .select({
      sessionId: appSessions.id,
      authMethod: appSessions.authMethod,
      role: appSessions.role,
      employeeId: appSessions.employeeId,
      userId: users.id,
      uid: users.uid,
      email: users.email,
      emailVerifiedAt: users.emailVerifiedAt,
    })
    .from(appSessions)
    .innerJoin(users, eq(appSessions.userId, users.id))
    .where(and(eq(appSessions.tokenHash, tokenHash), gt(appSessions.expiresAt, now)))
    .limit(1);

  if (!row) return null;

  void db
    .update(appSessions)
    .set({ lastSeenAt: now })
    .where(eq(appSessions.id, row.sessionId))
    .catch(() => {});

  if (row.role === 'employee' && row.employeeId) {
    const [emp] = await db
      .select({
        id: employees.id,
        name: employees.name,
        identifier: employees.identifier,
        active: employees.active,
      })
      .from(employees)
      .where(eq(employees.id, row.employeeId))
      .limit(1);
    if (!emp || !emp.active) {
      return null;
    }
    return {
      uid: row.uid,
      email: emp.identifier,
      email_verified: false,
      authMethod: 'pin',
      role: 'employee',
      employeeId: emp.id,
      employeeName: emp.name,
      userId: row.userId,
    };
  }

  return {
    uid: row.uid,
    email: row.email,
    email_verified: Boolean(row.emailVerifiedAt),
    authMethod: row.authMethod === 'code' ? 'code' : 'pin',
    role: 'owner',
    userId: row.userId,
  };
}

export async function revokeManualSessionToken(token: string): Promise<void> {
  const tokenHash = hashSessionToken(token);
  await db.delete(appSessions).where(eq(appSessions.tokenHash, tokenHash));
}

export async function verifyUserPinLogin(
  rawIdentifier: string,
  pin: string,
): Promise<
  | {
      ok: true;
      token: string;
      expiresAt: string;
      email: string;
      uid: string;
      role: 'owner' | 'employee';
      employeeId?: number;
      employeeName?: string;
    }
  | {
      ok: false;
      error: 'invalid_credentials' | 'no_pin_set' | 'locked' | 'employee_disabled';
      lockedUntil?: string;
    }
> {
  if (!isValidPinFormat(pin)) {
    return { ok: false, error: 'invalid_credentials' };
  }

  const normalized = normalizeEmployeeIdentifier(rawIdentifier);
  const now = new Date();

  // 1. Check owner account first
  const user = await findUserByEmail(normalized);
  if (user) {
    if (!user.pinHash) {
      return { ok: false, error: 'no_pin_set' };
    }
    if (user.pinLockedUntil && user.pinLockedUntil.getTime() > now.getTime()) {
      return {
        ok: false,
        error: 'locked',
        lockedUntil: user.pinLockedUntil.toISOString(),
      };
    }

    const match = await verifyPin(pin, user.pinHash);
    if (!match) {
      const nextAttempts = (user.pinFailedAttempts ?? 0) + 1;
      const lockedUntil =
        nextAttempts >= PIN_MAX_ATTEMPTS
          ? new Date(now.getTime() + PIN_LOCKOUT_MS)
          : null;
      await db
        .update(users)
        .set({
          pinFailedAttempts: lockedUntil ? 0 : nextAttempts,
          pinLockedUntil: lockedUntil,
          updatedAt: now,
        })
        .where(eq(users.id, user.id));
      if (lockedUntil) {
        return {
          ok: false,
          error: 'locked',
          lockedUntil: lockedUntil.toISOString(),
        };
      }
      return { ok: false, error: 'invalid_credentials' };
    }

    await db
      .update(users)
      .set({
        pinFailedAttempts: 0,
        pinLockedUntil: null,
        // Un PIN ne prouve pas la possession de l'adresse e-mail.
        updatedAt: now,
      })
      .where(eq(users.id, user.id));

    const session = await createManualSession(user.id, 'pin', 'owner');
    return {
      ok: true,
      token: session.token,
      expiresAt: session.expiresAt,
      email: user.email,
      uid: user.uid,
      role: 'owner',
    };
  }

  // 2. Otherwise check employee account
  const empRow = await findEmployeeByIdentifier(normalized);
  if (!empRow) {
    return { ok: false, error: 'invalid_credentials' };
  }
  const emp = empRow.employee;
  if (!emp.active) {
    return { ok: false, error: 'employee_disabled' };
  }
  if (emp.pinLockedUntil && emp.pinLockedUntil.getTime() > now.getTime()) {
    return {
      ok: false,
      error: 'locked',
      lockedUntil: emp.pinLockedUntil.toISOString(),
    };
  }

  const empMatch = await verifyPin(pin, emp.pinHash);
  if (!empMatch) {
    const nextAttempts = (emp.pinFailedAttempts ?? 0) + 1;
    const lockedUntil =
      nextAttempts >= PIN_MAX_ATTEMPTS
        ? new Date(now.getTime() + PIN_LOCKOUT_MS)
        : null;
    await db
      .update(employees)
      .set({
        pinFailedAttempts: lockedUntil ? 0 : nextAttempts,
        pinLockedUntil: lockedUntil,
        updatedAt: now,
      })
      .where(eq(employees.id, emp.id));
    if (lockedUntil) {
      return {
        ok: false,
        error: 'locked',
        lockedUntil: lockedUntil.toISOString(),
      };
    }
    return { ok: false, error: 'invalid_credentials' };
  }

  await db
    .update(employees)
    .set({
      pinFailedAttempts: 0,
      pinLockedUntil: null,
      updatedAt: now,
    })
    .where(eq(employees.id, emp.id));

  const session = await createManualSession(emp.ownerUserId, 'pin', 'employee', emp.id);
  return {
    ok: true,
    token: session.token,
    expiresAt: session.expiresAt,
    email: emp.identifier,
    uid: empRow.ownerUid,
    role: 'employee',
    employeeId: emp.id,
    employeeName: emp.name,
  };
}

export async function issueAuthCode(input: {
  email: string;
  purpose: 'login' | 'pin_reset';
  issuedBy: string;
  deliveryMethod: 'email' | 'admin';
}): Promise<{ code: string; expiresAt: string; email: string }> {
  const email = normalizeEmail(input.email);
  const code = generateAuthCode();
  const codeHash = hashAuthCode(email, code);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + AUTH_CODE_TTL_MS);

  await db.transaction(async (tx) => {
    await tx
      .update(authCodes)
      .set({ usedAt: now })
      .where(
        and(
          eq(authCodes.email, email),
          eq(authCodes.purpose, input.purpose),
          isNull(authCodes.usedAt),
        ),
      );
    await tx.insert(authCodes).values({
      email,
      purpose: input.purpose,
      codeHash,
      issuedBy: normalizeEmail(input.issuedBy || 'self').slice(0, 160),
      deliveryMethod: input.deliveryMethod,
      expiresAt,
    });
  });

  return { code, expiresAt: expiresAt.toISOString(), email };
}

export async function consumeAuthCodeAndLogin(input: {
  email: string;
  code: string;
  newPin?: string;
}): Promise<
  | {
      ok: true;
      token: string;
      expiresAt: string;
      email: string;
      uid: string;
      pinUpdated: boolean;
    }
  | {
      ok: false;
      error: 'invalid_code' | 'expired_or_missing' | 'locked' | 'invalid_pin';
    }
> {
  const email = normalizeEmail(input.email);
  if (!isValidAuthCodeFormat(input.code)) {
    return { ok: false, error: 'invalid_code' };
  }
  if (input.newPin !== undefined && input.newPin !== '' && !isValidPinFormat(input.newPin)) {
    return { ok: false, error: 'invalid_pin' };
  }

  const now = new Date();
  const [record] = await db
    .select()
    .from(authCodes)
    .where(and(eq(authCodes.email, email), isNull(authCodes.usedAt)))
    .orderBy(desc(authCodes.createdAt))
    .limit(1);

  if (!record || record.expiresAt.getTime() <= now.getTime()) {
    return { ok: false, error: 'expired_or_missing' };
  }
  if (record.attempts >= AUTH_CODE_MAX_ATTEMPTS) {
    return { ok: false, error: 'locked' };
  }

  const valid = verifyAuthCode(email, input.code, record.codeHash);
  if (!valid) {
    await db
      .update(authCodes)
      .set({ attempts: record.attempts + 1 })
      .where(eq(authCodes.id, record.id));
    if (record.attempts + 1 >= AUTH_CODE_MAX_ATTEMPTS) {
      return { ok: false, error: 'locked' };
    }
    return { ok: false, error: 'invalid_code' };
  }

  const [marked] = await db
    .update(authCodes)
    .set({ usedAt: now })
    .where(and(eq(authCodes.id, record.id), isNull(authCodes.usedAt)))
    .returning({ id: authCodes.id });
  if (!marked) {
    return { ok: false, error: 'expired_or_missing' };
  }

  let user = await findUserByEmail(email);
  if (!user) {
    const manualUid = `pin:${hashSessionToken(email).slice(0, 28)}`;
    const [created] = await db
      .insert(users)
      .values({
        uid: manualUid,
        email,
        emailVerifiedAt: now,
        trialStartedAt: new Date(UNPAID_TRIAL_START_MS),
      })
      .returning();
    user = created;
  } else if (!user.emailVerifiedAt) {
    await db
      .update(users)
      .set({ emailVerifiedAt: now, updatedAt: now })
      .where(eq(users.id, user.id));
  }

  let pinUpdated = false;
  if (input.newPin && isValidPinFormat(input.newPin)) {
    const hashed = await hashPin(input.newPin);
    await db
      .update(users)
      .set({
        pinHash: hashed,
        pinUpdatedAt: now,
        pinFailedAttempts: 0,
        pinLockedUntil: null,
        updatedAt: now,
      })
      .where(eq(users.id, user.id));
    pinUpdated = true;
  }

  const session = await createManualSession(user.id, 'code', 'owner');
  return {
    ok: true,
    token: session.token,
    expiresAt: session.expiresAt,
    email: user.email,
    uid: user.uid,
    pinUpdated,
  };
}

export async function getRecentAuthCodesForAdmin(): Promise<AuthCodeAuditRow[]> {
  const now = Date.now();
  const rows = await db
    .select({
      id: authCodes.id,
      email: authCodes.email,
      purpose: authCodes.purpose,
      issuedBy: authCodes.issuedBy,
      deliveryMethod: authCodes.deliveryMethod,
      attempts: authCodes.attempts,
      expiresAt: authCodes.expiresAt,
      usedAt: authCodes.usedAt,
      createdAt: authCodes.createdAt,
    })
    .from(authCodes)
    .orderBy(desc(authCodes.createdAt))
    .limit(40);

  return rows.map((row) => {
    let status: AuthCodeAuditRow['status'] = 'active';
    if (row.usedAt) {
      status = 'used';
    } else if (row.attempts >= AUTH_CODE_MAX_ATTEMPTS) {
      status = 'locked';
    } else if (row.expiresAt.getTime() <= now) {
      status = 'expired';
    }
    return {
      id: row.id,
      email: row.email,
      purpose: row.purpose === 'pin_reset' ? 'pin_reset' : 'login',
      issuedBy: row.issuedBy,
      deliveryMethod: row.deliveryMethod === 'email' ? 'email' : 'admin',
      status,
      attempts: row.attempts,
      expiresAt: row.expiresAt.toISOString(),
      usedAt: row.usedAt ? row.usedAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    };
  });
}

export async function markFirebaseUserEmailVerified(uid: string, verified: boolean) {
  if (!verified) return;
  await db
    .update(users)
    .set({ emailVerifiedAt: new Date() })
    .where(and(eq(users.uid, uid), isNull(users.emailVerifiedAt)))
    .catch(() => {});
}

// ---------- Employee Management (Owner only) ----------

export async function listEmployeesForOwnerUid(
  ownerUid: string,
): Promise<EmployeeSummaryRow[]> {
  const [owner] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.uid, ownerUid))
    .limit(1);
  if (!owner) return [];

  const [empRows, ownerOrders] = await Promise.all([
    db
      .select({
        id: employees.id,
        name: employees.name,
        identifier: employees.identifier,
        phone: employees.phone,
        active: employees.active,
        createdAt: employees.createdAt,
      })
      .from(employees)
      .where(eq(employees.ownerUserId, owner.id))
      .orderBy(asc(employees.createdAt)),
    db
      .select({
        id: orders.id,
        paye: orders.paye,
        createdByEmployeeId: orders.createdByEmployeeId,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .where(eq(orders.userId, owner.id)),
  ]);

  // Also pull payments in current month for accurate monthly employee stats
  const mk = currentMonthKey();
  const monthlyRows = await db.execute<{
    employee_id: number | null;
    total: string | number;
  }>(sql`
    SELECT o.created_by_employee_id AS employee_id, COALESCE(SUM(p.amount), 0) AS total
    FROM payments p
    INNER JOIN orders o ON o.id = p.order_id
    WHERE p.user_id = ${owner.id}
      AND p.month_key = ${mk}
      AND o.created_by_employee_id IS NOT NULL
    GROUP BY o.created_by_employee_id
  `);

  const monthlyMap = new Map<number, number>();
  for (const r of monthlyRows.rows ?? []) {
    if (r.employee_id !== null) {
      monthlyMap.set(Number(r.employee_id), Math.round(Number(r.total) || 0));
    }
  }

  const aggMap = new Map<number, { count: number; total: number }>();
  for (const o of ownerOrders) {
    if (o.createdByEmployeeId === null) continue;
    const prev = aggMap.get(o.createdByEmployeeId) ?? { count: 0, total: 0 };
    prev.count += 1;
    prev.total += o.paye;
    aggMap.set(o.createdByEmployeeId, prev);
  }

  return empRows.map((e) => {
    const agg = aggMap.get(e.id) ?? { count: 0, total: 0 };
    return {
      id: e.id,
      name: e.name,
      identifier: e.identifier,
      phone: e.phone,
      active: e.active,
      ordersCount: agg.count,
      totalCollected: agg.total,
      monthCollected: monthlyMap.get(e.id) ?? 0,
      createdAt: e.createdAt.toISOString(),
    };
  });
}

export async function createEmployeeForOwnerUid(
  ownerUid: string,
  input: { name: string; identifier: string; phone?: string; pin: string },
): Promise<{ status: 'created' } | { status: 'exists' | 'owner_not_found' }> {
  const [owner] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.uid, ownerUid))
    .limit(1);
  if (!owner) return { status: 'owner_not_found' };

  const identifier = normalizeEmployeeIdentifier(input.identifier);
  // Prevent collision with an existing owner email or employee identifier
  const existingUser = await findUserByEmail(identifier);
  if (existingUser) return { status: 'exists' };
  const [existingEmp] = await db
    .select({ id: employees.id })
    .from(employees)
    .where(sql`lower(${employees.identifier}) = ${identifier}`)
    .limit(1);
  if (existingEmp) return { status: 'exists' };

  const pinHash = await hashPin(input.pin);
  await db.insert(employees).values({
    ownerUserId: owner.id,
    name: input.name.trim().slice(0, 120),
    identifier: identifier.slice(0, 160),
    phone: (input.phone ?? '').trim().slice(0, 40),
    pinHash,
    active: true,
  });

  return { status: 'created' };
}

export async function updateEmployeeForOwnerUid(
  ownerUid: string,
  employeeId: number,
  patch: {
    name?: string;
    phone?: string;
    active?: boolean;
    pin?: string;
  },
): Promise<boolean> {
  const [owner] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.uid, ownerUid))
    .limit(1);
  if (!owner) return false;

  const updateFields: {
    name?: string;
    phone?: string;
    active?: boolean;
    pinHash?: string;
    pinFailedAttempts?: number;
    pinLockedUntil?: Date | null;
    updatedAt: Date;
  } = { updatedAt: new Date() };

  if (typeof patch.name === 'string' && patch.name.trim()) {
    updateFields.name = patch.name.trim().slice(0, 120);
  }
  if (typeof patch.phone === 'string') {
    updateFields.phone = patch.phone.trim().slice(0, 40);
  }
  if (typeof patch.active === 'boolean') {
    updateFields.active = patch.active;
  }
  if (patch.pin && isValidPinFormat(patch.pin)) {
    updateFields.pinHash = await hashPin(patch.pin);
    updateFields.pinFailedAttempts = 0;
    updateFields.pinLockedUntil = null;
  }

  return db.transaction(async (tx) => {
    const updated = await tx
      .update(employees)
      .set(updateFields)
      .where(
        and(eq(employees.id, employeeId), eq(employees.ownerUserId, owner.id)),
      )
      .returning({ id: employees.id });
    if (updated.length === 0) return false;
    if (patch.active === false) {
      await tx
        .delete(appSessions)
        .where(eq(appSessions.employeeId, employeeId));
    }
    return true;
  });
}

export async function deleteEmployeeForOwnerUid(
  ownerUid: string,
  employeeId: number,
): Promise<boolean> {
  const [owner] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.uid, ownerUid))
    .limit(1);
  if (!owner) return false;

  const deleted = await db
    .delete(employees)
    .where(
      and(eq(employees.id, employeeId), eq(employees.ownerUserId, owner.id)),
    )
    .returning({ id: employees.id });
  return deleted.length > 0;
}
