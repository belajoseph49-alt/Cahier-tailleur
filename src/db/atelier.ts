import crypto from 'crypto';
import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  admins,
  lotPayments,
  lots,
  orders,
  paymentSettings,
  payments,
  subscriptionPayments,
  users,
} from './schema.ts';
import { getRecentAuthCodesForAdmin } from './authAccounts.ts';
import { isEmailDeliveryConfigured } from '../lib/mailer.ts';
import {
  DEFAULT_PAYMENT_SETTINGS,
  calculateSubscriptionExpiry,
  computeSubscriptionStatus,
  currentMonthKey,
  isSafeImageDataUrl,
  isValidLang,
  isValidLotEventType,
  isValidPaymentMethodId,
  isValidPlanId,
  normalizeAdminEmail,
  normalizeMonthKey,
  orderSignature,
  sanitizeLotMembers,
  sanitizeMeasurements,
  sanitizePieces,
  type AtelierData,
  type GarmentPiece,
  type Lang,
  type LotEventType,
  type LotMember,
  type LotOrder,
  type LotPaymentEntry,
  type PaymentHistoryEntry,
  type PaymentMethodId,
  type PaymentSettings,
  type SubscriptionPaymentRecord,
  type SubscriptionPlanId,
  type TailorOrder,
} from '../utils/tailor.ts';

export const INITIAL_ADMIN_EMAIL = 'belajoseph49@gmail.com';

export function getEnvAdminEmails(): Set<string> {
  const configured = (process.env['ADMIN_EMAILS'] ?? '')
    .split(',')
    .map((e) => normalizeAdminEmail(e))
    .filter(Boolean);
  return new Set<string>(configured);
}

export interface AdminEntry {
  id: number | null;
  email: string;
  source: 'owner' | 'env' | 'db';
  addedBy: string;
  createdAt: string | null;
}

function dbError(label: string, error: unknown): never {
  console.error(`${label}:`, error);
  throw new Error('Database operation failed. Please try again later.', {
    cause: error,
  });
}

export interface EmployeeScope {
  employeeId: number;
  name: string;
}

function rowToPaymentHistory(
  histRows: (typeof payments.$inferSelect)[],
): PaymentHistoryEntry[] {
  return histRows.map((p) => ({
    v: p.amount,
    m: p.monthKey ? normalizeMonthKey(p.monthKey) : currentMonthKey(p.createdAt),
    d: p.paidOn,
    ...(p.collectedByName ? { par: p.collectedByName } : {}),
  }));
}

function rowToTailorOrder(
  row: typeof orders.$inferSelect,
  hist: PaymentHistoryEntry[] = [],
): TailorOrder {
  const latestWithCollector =
    hist.length > 0 ? [...hist].reverse().find((h) => h.v > 0) : undefined;
  const pieces = Array.isArray(row.pieces)
    ? sanitizePieces(row.pieces)
    : [];
  const quantity =
    typeof row.quantity === 'number' && Number.isFinite(row.quantity) && row.quantity >= 1
      ? Math.round(row.quantity)
      : 1;
  return {
    id: String(row.id),
    nom: row.nom,
    tel: row.tel,
    habit: row.habit,
    prix: row.prix,
    paye: row.paye,
    date: row.date,
    livre: row.livre,
    m: row.m ?? {},
    quantity,
    pieces,
    autres: row.autres ?? '',
    photo: isSafeImageDataUrl(row.photo) ? row.photo : '',
    hist,
    dernier:
      row.dernierMontant !== null && row.dernierDate
        ? {
            v: row.dernierMontant,
            j: row.dernierDate,
            ...(latestWithCollector?.par ? { par: latestWithCollector.par } : {}),
          }
        : null,
    createdByEmployeeId: row.createdByEmployeeId ?? null,
    createdByName: row.createdByName ?? '',
  };
}

function rowToSubscriptionRecord(
  row: typeof subscriptionPayments.$inferSelect,
): SubscriptionPaymentRecord {
  return {
    id: String(row.id),
    plan: isValidPlanId(row.plan) ? row.plan : '1m',
    method: isValidPaymentMethodId(row.method) ? row.method : 'tap_pay',
    amount: row.amount,
    durationDays: row.durationDays,
    phone: row.phone,
    reference: row.reference,
    status: row.status,
    periodStart: row.periodStart.toISOString(),
    periodEnd: row.periodEnd.toISOString(),
    createdAt: row.createdAt.toISOString(),
  };
}

export async function getOrCreateUser(uid: string, email: string) {
  try {
    const [user] = await db
      .insert(users)
      .values({ uid, email })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email, updatedAt: new Date() },
      })
      .returning();
    return user;
  } catch (error) {
    dbError('Database user upsert failed', error);
  }
}

export async function checkUserAccessStatus(
  uid: string,
  email: string,
): Promise<{
  allowed: boolean;
  reason?: 'suspended' | 'expired';
  suspendedReason?: string;
}> {
  const user = await getOrCreateUser(uid, email);
  if (user.suspendedAt) {
    return {
      allowed: false,
      reason: 'suspended',
      suspendedReason: user.suspendedReason || '',
    };
  }
  const status = computeSubscriptionStatus(user.trialStartedAt.toISOString(), {
    plan: isValidPlanId(user.subscriptionPlan) ? user.subscriptionPlan : null,
    expiresAt: user.subscriptionExpiresAt
      ? user.subscriptionExpiresAt.toISOString()
      : null,
    history: [],
  });
  if (!status.isAccessAllowed) {
    return { allowed: false, reason: 'expired' };
  }
  return { allowed: true };
}

export async function isUserAccessAllowed(uid: string, email: string): Promise<boolean> {
  const check = await checkUserAccessStatus(uid, email);
  return check.allowed;
}

export async function getAtelierDataForUid(
  uid: string,
  email: string,
  scopeEmployee?: EmployeeScope,
): Promise<AtelierData> {
  const user = await getOrCreateUser(uid, email);
  try {
    const orderWhere = scopeEmployee
      ? and(
          eq(orders.userId, user.id),
          eq(orders.createdByEmployeeId, scopeEmployee.employeeId),
        )
      : eq(orders.userId, user.id);

    const [orderRows, paymentRows, subRows] = await Promise.all([
      db
        .select()
        .from(orders)
        .where(orderWhere)
        .orderBy(asc(orders.livre), asc(orders.date), desc(orders.id)),
      db
        .select()
        .from(payments)
        .where(eq(payments.userId, user.id))
        .orderBy(asc(payments.createdAt)),
      scopeEmployee
        ? Promise.resolve([])
        : db
            .select()
            .from(subscriptionPayments)
            .where(eq(subscriptionPayments.userId, user.id))
            .orderBy(desc(subscriptionPayments.createdAt)),
    ]);

    const visibleOrderIds = new Set(orderRows.map((o) => o.id));
    const histMap = new Map<number, PaymentHistoryEntry[]>();
    for (const p of paymentRows) {
      if (!visibleOrderIds.has(p.orderId)) continue;
      const m = p.monthKey
        ? normalizeMonthKey(p.monthKey)
        : currentMonthKey(p.createdAt);
      const list = histMap.get(p.orderId) ?? [];
      list.push({
        v: p.amount,
        m,
        d: p.paidOn,
        ...(p.collectedByName ? { par: p.collectedByName } : {}),
      });
      histMap.set(p.orderId, list);
    }

    return {
      atelier: user.atelierName,
      atelierLogo: isSafeImageDataUrl(user.atelierLogo) ? user.atelierLogo : '',
      atelierPhone: user.atelierPhone ?? '',
      atelierEmail: user.atelierEmail ?? '',
      atelierAddress: user.atelierAddress ?? '',
      lang: isValidLang(user.lang) ? user.lang : 'fr',
      trialStartedAt: user.trialStartedAt.toISOString(),
      suspendedAt: user.suspendedAt ? user.suspendedAt.toISOString() : null,
      suspendedReason: user.suspendedReason ?? '',
      subscription: {
        plan: isValidPlanId(user.subscriptionPlan) ? user.subscriptionPlan : null,
        expiresAt: user.subscriptionExpiresAt
          ? user.subscriptionExpiresAt.toISOString()
          : null,
        history: subRows.map(rowToSubscriptionRecord),
      },
      cmd: orderRows.map((row) => rowToTailorOrder(row, histMap.get(row.id) ?? [])),
    };
  } catch (error) {
    dbError('Failed to fetch atelier data', error);
  }
}

export interface UpdateSettingsInput {
  atelier?: string;
  atelierLogo?: string;
  atelierPhone?: string;
  atelierEmail?: string;
  atelierAddress?: string;
  lang?: Lang;
}

export async function updateUserSettings(
  uid: string,
  email: string,
  settings: UpdateSettingsInput,
) {
  const user = await getOrCreateUser(uid, email);
  try {
    const patch: {
      atelierName?: string;
      atelierLogo?: string;
      atelierPhone?: string;
      atelierEmail?: string;
      atelierAddress?: string;
      lang?: string;
      updatedAt: Date;
    } = {
      updatedAt: new Date(),
    };
    if (typeof settings.atelier === 'string') {
      patch.atelierName = settings.atelier.trim().slice(0, 120);
    }
    if (typeof settings.atelierLogo === 'string') {
      patch.atelierLogo = isSafeImageDataUrl(settings.atelierLogo) ? settings.atelierLogo : '';
    }
    if (typeof settings.atelierPhone === 'string') {
      patch.atelierPhone = settings.atelierPhone.trim().slice(0, 40);
    }
    if (typeof settings.atelierEmail === 'string') {
      patch.atelierEmail = settings.atelierEmail.trim().slice(0, 160);
    }
    if (typeof settings.atelierAddress === 'string') {
      patch.atelierAddress = settings.atelierAddress.trim().slice(0, 240);
    }
    if (settings.lang && isValidLang(settings.lang)) {
      patch.lang = settings.lang;
    }
    const [updated] = await db
      .update(users)
      .set(patch)
      .where(eq(users.id, user.id))
      .returning();
    return {
      atelier: updated.atelierName,
      atelierLogo: isSafeImageDataUrl(updated.atelierLogo) ? updated.atelierLogo : '',
      atelierPhone: updated.atelierPhone ?? '',
      atelierEmail: updated.atelierEmail ?? '',
      atelierAddress: updated.atelierAddress ?? '',
      lang: isValidLang(updated.lang) ? updated.lang : 'fr',
    };
  } catch (error) {
    dbError('Failed to update settings', error);
  }
}

export interface SaveOrderPayload {
  nom: string;
  tel: string;
  habit: string;
  prix: number;
  paye: number;
  date: string;
  livre?: boolean;
  m: Record<string, string>;
  quantity?: number;
  pieces?: GarmentPiece[];
  autres: string;
  photo?: string;
}

export async function createOrderForUid(
  uid: string,
  email: string,
  payload: SaveOrderPayload,
  scopeEmployee?: EmployeeScope,
): Promise<TailorOrder> {
  const user = await getOrCreateUser(uid, email);
  try {
    const nom = payload.nom.trim().slice(0, 160);
    const paye = Math.max(0, Math.round(payload.paye));
    const prix = Math.max(0, Math.round(payload.prix));
    const photo = isSafeImageDataUrl(payload.photo) ? payload.photo : '';
    const pieces = sanitizePieces(payload.pieces);
    const quantityRaw = Number(payload.quantity ?? 1);
    const quantity =
      Number.isFinite(quantityRaw) && quantityRaw >= 1
        ? Math.min(10000, Math.round(quantityRaw))
        : 1;
    const todayDisplay = new Date().toLocaleDateString('fr-FR');
    const mk = currentMonthKey();
    const actorName = scopeEmployee ? scopeEmployee.name.slice(0, 120) : '';
    const created = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(orders)
        .values({
          userId: user.id,
          clientKey: nom.toLowerCase(),
          nom,
          tel: payload.tel.trim().slice(0, 40),
          habit: payload.habit.trim().slice(0, 160),
          prix,
          paye,
          date: payload.date,
          livre: Boolean(payload.livre),
          m: sanitizeMeasurements(payload.m ?? {}),
          quantity,
          pieces,
          autres: payload.autres.trim().slice(0, 1500),
          photo,
          dernierMontant: paye > 0 ? paye : null,
          dernierDate: paye > 0 ? todayDisplay : null,
          createdByEmployeeId: scopeEmployee ? scopeEmployee.employeeId : null,
          createdByName: actorName,
        })
        .returning();
      if (paye > 0) {
        await tx.insert(payments).values({
          userId: user.id,
          orderId: row.id,
          amount: paye,
          paidOn: todayDisplay,
          monthKey: mk,
          note: 'Avance initiale',
          collectedByEmployeeId: scopeEmployee ? scopeEmployee.employeeId : null,
          collectedByName: actorName,
        });
      }
      return row;
    });
    return rowToTailorOrder(
      created,
      paye > 0
        ? [{ v: paye, m: mk, d: todayDisplay, ...(actorName ? { par: actorName } : {}) }]
        : [],
    );
  } catch (error) {
    dbError('Failed to create order', error);
  }
}

export async function updateOrderForUid(
  uid: string,
  email: string,
  orderId: number,
  payload: SaveOrderPayload,
  scopeEmployee?: EmployeeScope,
): Promise<TailorOrder | null> {
  const user = await getOrCreateUser(uid, email);
  try {
    const nom = payload.nom.trim().slice(0, 160);
    const prix = Math.max(0, Math.round(payload.prix));
    const paye = Math.max(0, Math.min(Math.round(payload.paye), prix));
    const photo = isSafeImageDataUrl(payload.photo) ? payload.photo : '';
    const mk = currentMonthKey();
    const todayDisplay = new Date().toLocaleDateString('fr-FR');
    const whereClause = scopeEmployee
      ? and(
          eq(orders.id, orderId),
          eq(orders.userId, user.id),
          eq(orders.createdByEmployeeId, scopeEmployee.employeeId),
        )
      : and(eq(orders.id, orderId), eq(orders.userId, user.id));

    const pieces =
      payload.pieces !== undefined ? sanitizePieces(payload.pieces) : undefined;
    const quantityRaw = Number(payload.quantity);
    const quantity =
      payload.quantity !== undefined && Number.isFinite(quantityRaw) && quantityRaw >= 1
        ? Math.min(10000, Math.round(quantityRaw))
        : undefined;
    const actorName = scopeEmployee ? scopeEmployee.name.slice(0, 120) : '';

    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(orders)
        .where(whereClause);
      if (!existing) return null;

      const diff = paye - existing.paye;
      const [updated] = await tx
        .update(orders)
        .set({
          clientKey: nom.toLowerCase(),
          nom,
          tel: payload.tel.trim().slice(0, 40),
          habit: payload.habit.trim().slice(0, 160),
          prix,
          paye,
          date: payload.date,
          ...(typeof payload.livre === 'boolean' ? { livre: payload.livre } : {}),
          m: sanitizeMeasurements(payload.m ?? {}),
          ...(quantity !== undefined ? { quantity } : {}),
          ...(pieces !== undefined ? { pieces } : {}),
          autres: payload.autres.trim().slice(0, 1500),
          ...(payload.photo !== undefined ? { photo } : {}),
          ...(diff > 0 ? { dernierMontant: diff, dernierDate: todayDisplay } : {}),
          updatedAt: new Date(),
        })
        .where(whereClause)
        .returning();

      if (diff !== 0) {
        await tx.insert(payments).values({
          userId: user.id,
          orderId: existing.id,
          amount: diff,
          paidOn: todayDisplay,
          monthKey: mk,
          note: 'Ajustement',
          collectedByEmployeeId: scopeEmployee ? scopeEmployee.employeeId : null,
          collectedByName: actorName,
        });
      }

      const histRows = await tx
        .select()
        .from(payments)
        .where(and(eq(payments.orderId, existing.id), eq(payments.userId, user.id)))
        .orderBy(asc(payments.createdAt));

      return rowToTailorOrder(updated, rowToPaymentHistory(histRows));
    });
    return result;
  } catch (error) {
    dbError('Failed to update order', error);
  }
}

export async function recordPaymentForUid(
  uid: string,
  email: string,
  orderId: number,
  amount: number,
  scopeEmployee?: EmployeeScope,
): Promise<{ order?: TailorOrder; error?: 'not_found' | 'invalid_amount' }> {
  const user = await getOrCreateUser(uid, email);
  try {
    const whereClause = scopeEmployee
      ? and(
          eq(orders.id, orderId),
          eq(orders.userId, user.id),
          eq(orders.createdByEmployeeId, scopeEmployee.employeeId),
        )
      : and(eq(orders.id, orderId), eq(orders.userId, user.id));

    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(orders)
        .where(whereClause);
      if (!existing) return { error: 'not_found' as const };
      const balance = Math.max(0, existing.prix - existing.paye);
      const rounded = Math.round(amount);
      if (!Number.isFinite(rounded) || rounded <= 0 || rounded > balance) {
        return { error: 'invalid_amount' as const };
      }
      const paidOn = new Date().toLocaleDateString('fr-FR');
      const mk = currentMonthKey();
      const [updated] = await tx
        .update(orders)
        .set({
          paye: existing.paye + rounded,
          dernierMontant: rounded,
          dernierDate: paidOn,
          updatedAt: new Date(),
        })
        .where(whereClause)
        .returning();
      const actorName = scopeEmployee ? scopeEmployee.name.slice(0, 120) : '';
      await tx.insert(payments).values({
        userId: user.id,
        orderId: existing.id,
        amount: rounded,
        paidOn,
        monthKey: mk,
        note: 'Paiement',
        collectedByEmployeeId: scopeEmployee ? scopeEmployee.employeeId : null,
        collectedByName: actorName,
      });
      const histRows = await tx
        .select()
        .from(payments)
        .where(and(eq(payments.orderId, existing.id), eq(payments.userId, user.id)))
        .orderBy(asc(payments.createdAt));
      return {
        order: rowToTailorOrder(updated, rowToPaymentHistory(histRows)),
      };
    });
    return result;
  } catch (error) {
    dbError('Failed to record payment', error);
  }
}

export async function setOrderDeliveredForUid(
  uid: string,
  email: string,
  orderId: number,
  livre: boolean,
  scopeEmployee?: EmployeeScope,
): Promise<TailorOrder | null> {
  const user = await getOrCreateUser(uid, email);
  try {
    const whereClause = scopeEmployee
      ? and(
          eq(orders.id, orderId),
          eq(orders.userId, user.id),
          eq(orders.createdByEmployeeId, scopeEmployee.employeeId),
        )
      : and(eq(orders.id, orderId), eq(orders.userId, user.id));

    const [updated] = await db
      .update(orders)
      .set({ livre, updatedAt: new Date() })
      .where(whereClause)
      .returning();
    if (!updated) return null;
    const histRows = await db
      .select()
      .from(payments)
      .where(and(eq(payments.orderId, updated.id), eq(payments.userId, user.id)))
      .orderBy(asc(payments.createdAt));
    return rowToTailorOrder(updated, rowToPaymentHistory(histRows));
  } catch (error) {
    dbError('Failed to toggle delivered status', error);
  }
}

export async function deleteOrderForUid(
  uid: string,
  email: string,
  orderId: number,
  scopeEmployee?: EmployeeScope,
): Promise<boolean> {
  const user = await getOrCreateUser(uid, email);
  try {
    const whereClause = scopeEmployee
      ? and(
          eq(orders.id, orderId),
          eq(orders.userId, user.id),
          eq(orders.createdByEmployeeId, scopeEmployee.employeeId),
        )
      : and(eq(orders.id, orderId), eq(orders.userId, user.id));

    const deleted = await db
      .delete(orders)
      .where(whereClause)
      .returning({ id: orders.id });
    return deleted.length > 0;
  } catch (error) {
    dbError('Failed to delete order', error);
  }
}

export async function getPaymentSettings(): Promise<PaymentSettings> {
  try {
    const [existing] = await db
      .select()
      .from(paymentSettings)
      .where(eq(paymentSettings.singletonKey, 'default'))
      .limit(1);

    if (existing) {
      return {
        mtnNumber: existing.mtnNumber || DEFAULT_PAYMENT_SETTINGS.mtnNumber,
        mtnName: existing.mtnName || DEFAULT_PAYMENT_SETTINGS.mtnName,
        orangeNumber: existing.orangeNumber || DEFAULT_PAYMENT_SETTINGS.orangeNumber,
        orangeName: existing.orangeName || DEFAULT_PAYMENT_SETTINGS.orangeName,
        whatsappNumber: existing.whatsappNumber ?? '',
        note: existing.note ?? '',
        updatedAt: existing.updatedAt ? existing.updatedAt.toISOString() : undefined,
      };
    }

    const [inserted] = await db
      .insert(paymentSettings)
      .values({
        singletonKey: 'default',
        mtnNumber: DEFAULT_PAYMENT_SETTINGS.mtnNumber,
        mtnName: DEFAULT_PAYMENT_SETTINGS.mtnName,
        orangeNumber: DEFAULT_PAYMENT_SETTINGS.orangeNumber,
        orangeName: DEFAULT_PAYMENT_SETTINGS.orangeName,
        whatsappNumber: DEFAULT_PAYMENT_SETTINGS.whatsappNumber,
        note: DEFAULT_PAYMENT_SETTINGS.note,
      })
      .onConflictDoNothing({ target: paymentSettings.singletonKey })
      .returning();

    const row = inserted;
    if (row) {
      return {
        mtnNumber: row.mtnNumber,
        mtnName: row.mtnName,
        orangeNumber: row.orangeNumber,
        orangeName: row.orangeName,
        whatsappNumber: row.whatsappNumber ?? '',
        note: row.note ?? '',
        updatedAt: row.updatedAt ? row.updatedAt.toISOString() : undefined,
      };
    }
    return { ...DEFAULT_PAYMENT_SETTINGS };
  } catch (error) {
    console.error('Failed to load payment settings, using defaults:', error);
    return { ...DEFAULT_PAYMENT_SETTINGS };
  }
}

export async function upsertPaymentSettings(
  input: Partial<PaymentSettings>,
  adminEmail: string,
): Promise<PaymentSettings> {
  const cleanPhone = (val: unknown, fallback: string) =>
    typeof val === 'string'
      ? val.replace(/[^\d+\s-]/g, '').trim().slice(0, 32) || fallback
      : fallback;
  const cleanText = (val: unknown, max: number) =>
    typeof val === 'string' ? val.trim().slice(0, max) : '';

  const mtnNumber = cleanPhone(input.mtnNumber, DEFAULT_PAYMENT_SETTINGS.mtnNumber);
  const mtnName = cleanText(input.mtnName, 120) || DEFAULT_PAYMENT_SETTINGS.mtnName;
  const orangeNumber = cleanPhone(input.orangeNumber, DEFAULT_PAYMENT_SETTINGS.orangeNumber);
  const orangeName = cleanText(input.orangeName, 120) || DEFAULT_PAYMENT_SETTINGS.orangeName;
  const whatsappNumber =
    typeof input.whatsappNumber === 'string'
      ? input.whatsappNumber.replace(/[^\d+\s-]/g, '').trim().slice(0, 32)
      : '';
  const note = cleanText(input.note, 300);
  const updatedBy = normalizeAdminEmail(adminEmail).slice(0, 160);

  try {
    const [existing] = await db
      .select({ id: paymentSettings.id })
      .from(paymentSettings)
      .where(eq(paymentSettings.singletonKey, 'default'))
      .limit(1);

    let saved: typeof paymentSettings.$inferSelect;
    if (existing) {
      const [updated] = await db
        .update(paymentSettings)
        .set({
          mtnNumber,
          mtnName,
          orangeNumber,
          orangeName,
          whatsappNumber,
          note,
          updatedBy,
          updatedAt: new Date(),
        })
        .where(eq(paymentSettings.singletonKey, 'default'))
        .returning();
      saved = updated;
    } else {
      const [inserted] = await db
        .insert(paymentSettings)
        .values({
          singletonKey: 'default',
          mtnNumber,
          mtnName,
          orangeNumber,
          orangeName,
          whatsappNumber,
          note,
          updatedBy,
        })
        .returning();
      saved = inserted;
    }

    return {
      mtnNumber: saved.mtnNumber,
      mtnName: saved.mtnName,
      orangeNumber: saved.orangeNumber,
      orangeName: saved.orangeName,
      whatsappNumber: saved.whatsappNumber ?? '',
      note: saved.note ?? '',
      updatedAt: saved.updatedAt ? saved.updatedAt.toISOString() : undefined,
    };
  } catch (error) {
    dbError('Failed to save payment settings', error);
  }
}

export async function recordSubscriptionPaymentForUid(
  uid: string,
  email: string,
  planId: SubscriptionPlanId,
  methodId: PaymentMethodId,
  phone: string,
) {
  const user = await getOrCreateUser(uid, email);
  try {
    const cleanPhone = phone.replace(/[^\d+\s-]/g, '').trim().slice(0, 32);
    const reference = `CT-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    await db.transaction(async (tx) => {
      const [current] = await tx.select().from(users).where(eq(users.id, user.id));
      const { periodStart, periodEnd, plan } = calculateSubscriptionExpiry(
        current?.subscriptionExpiresAt?.toISOString() ?? null,
        planId,
      );

      // Admin-only activation: keep request pending until an administrator verifies & approves
      await tx.insert(subscriptionPayments).values({
        userId: user.id,
        plan: plan.id,
        method: methodId,
        amount: plan.price,
        durationDays: plan.durationDays,
        phone: cleanPhone,
        reference,
        status: 'pending',
        periodStart: new Date(periodStart),
        periodEnd: new Date(periodEnd),
      });
    });

    const data = await getAtelierDataForUid(uid, email);
    return { subscription: data.subscription!, reference, status: 'pending' as const };
  } catch (error) {
    dbError('Failed to record subscription payment request', error);
  }
}

export async function adminApproveSubscriptionPayment(paymentId: number): Promise<
  | { status: 'approved' }
  | { status: 'not_found' }
  | { status: 'already_processed' }
> {
  try {
    return await db.transaction(async (tx) => {
      const [payment] = await tx
        .select()
        .from(subscriptionPayments)
        .where(eq(subscriptionPayments.id, paymentId))
        .limit(1);
      if (!payment) return { status: 'not_found' };
      if (payment.status !== 'pending') return { status: 'already_processed' };

      const [owner] = await tx
        .select()
        .from(users)
        .where(eq(users.id, payment.userId))
        .limit(1);
      if (!owner) return { status: 'not_found' };

      const planId: SubscriptionPlanId = isValidPlanId(payment.plan) ? payment.plan : '1m';
      const { periodStart, periodEnd, plan } = calculateSubscriptionExpiry(
        owner.subscriptionExpiresAt?.toISOString() ?? null,
        planId,
      );

      const updatedPayments = await tx
        .update(subscriptionPayments)
        .set({
          status: 'confirmed_admin',
          periodStart: new Date(periodStart),
          periodEnd: new Date(periodEnd),
        })
        .where(
          and(
            eq(subscriptionPayments.id, paymentId),
            eq(subscriptionPayments.status, 'pending'),
          ),
        )
        .returning({ id: subscriptionPayments.id });

      if (updatedPayments.length === 0) return { status: 'already_processed' };

      await tx
        .update(users)
        .set({
          subscriptionPlan: plan.id,
          subscriptionExpiresAt: new Date(periodEnd),
          updatedAt: new Date(),
        })
        .where(eq(users.id, owner.id));

      return { status: 'approved' };
    });
  } catch (error) {
    dbError('Failed to approve subscription payment', error);
  }
}

export async function adminRejectSubscriptionPayment(paymentId: number): Promise<
  | { status: 'rejected' }
  | { status: 'not_found' }
  | { status: 'already_processed' }
> {
  try {
    const [existing] = await db
      .select({ id: subscriptionPayments.id, status: subscriptionPayments.status })
      .from(subscriptionPayments)
      .where(eq(subscriptionPayments.id, paymentId))
      .limit(1);
    if (!existing) return { status: 'not_found' };
    if (existing.status !== 'pending') return { status: 'already_processed' };

    const updated = await db
      .update(subscriptionPayments)
      .set({ status: 'rejected' })
      .where(
        and(
          eq(subscriptionPayments.id, paymentId),
          eq(subscriptionPayments.status, 'pending'),
        ),
      )
      .returning({ id: subscriptionPayments.id });

    return updated.length > 0 ? { status: 'rejected' } : { status: 'already_processed' };
  } catch (error) {
    dbError('Failed to reject subscription payment', error);
  }
}

export async function importOrdersForUid(
  uid: string,
  email: string,
  incoming: TailorOrder[],
  atelier?: string,
  lang?: Lang,
): Promise<AtelierData> {
  const user = await getOrCreateUser(uid, email);
  try {
    await db.transaction(async (tx) => {
      const existingRows = await tx
        .select()
        .from(orders)
        .where(eq(orders.userId, user.id));
      const seen = new Set(existingRows.map((r) => orderSignature(rowToTailorOrder(r))));

      for (const item of incoming.slice(0, 500)) {
        const nom = item.nom.trim().slice(0, 160);
        const habit = item.habit.trim().slice(0, 160);
        const prix = Math.max(0, Math.round(item.prix));
        const paye = Math.max(0, Math.min(Math.round(item.paye), prix));
        const candidate = {
          nom,
          tel: item.tel.trim().slice(0, 40),
          habit,
          date: item.date,
          prix,
          paye,
        };
        const sig = orderSignature(candidate);
        if (seen.has(sig)) continue;
        seen.add(sig);

        const [inserted] = await tx
          .insert(orders)
          .values({
            userId: user.id,
            clientKey: nom.toLowerCase(),
            nom,
            tel: candidate.tel,
            habit,
            prix,
            paye,
            date: item.date,
            livre: Boolean(item.livre),
            m: sanitizeMeasurements(item.m ?? {}),
            quantity:
              typeof item.quantity === 'number' && Number.isFinite(item.quantity) && item.quantity >= 1
                ? Math.min(10000, Math.round(item.quantity))
                : 1,
            pieces: sanitizePieces(item.pieces),
            autres: (item.autres ?? '').trim().slice(0, 1500),
            photo: isSafeImageDataUrl(item.photo) ? item.photo : '',
            dernierMontant: item.dernier ? Math.round(item.dernier.v) : paye > 0 ? paye : null,
            dernierDate: item.dernier ? item.dernier.j : paye > 0 ? new Date().toLocaleDateString('fr-FR') : null,
          })
          .returning();

        if (Array.isArray(item.hist) && item.hist.length > 0) {
          for (const h of item.hist.slice(0, 50)) {
            if (!Number.isFinite(h.v) || !h.m) continue;
            await tx.insert(payments).values({
              userId: user.id,
              orderId: inserted.id,
              amount: Math.round(h.v),
              paidOn: item.dernier?.j ?? new Date().toLocaleDateString('fr-FR'),
              monthKey: normalizeMonthKey(h.m),
              note: 'Import',
            });
          }
        } else if (paye > 0) {
          await tx.insert(payments).values({
            userId: user.id,
            orderId: inserted.id,
            amount: paye,
            paidOn: item.dernier?.j ?? new Date().toLocaleDateString('fr-FR'),
            monthKey: currentMonthKey(),
            note: 'Import',
          });
        }
      }

      const nextAtelier = !user.atelierName && atelier ? atelier.trim().slice(0, 120) : undefined;
      if (nextAtelier || (lang && isValidLang(lang))) {
        await tx
          .update(users)
          .set({
            ...(nextAtelier ? { atelierName: nextAtelier } : {}),
            ...(lang && isValidLang(lang) ? { lang } : {}),
            updatedAt: new Date(),
          })
          .where(eq(users.id, user.id));
      }
    });

    return getAtelierDataForUid(uid, email);
  } catch (error) {
    dbError('Failed to import orders', error);
  }
}

export async function getAdminOverview() {
  try {
    const [allUsers, allOrders, recentSubPayments, adminRows, recentCodes, depositSettings] =
      await Promise.all([
        db
          .select({
            id: users.id,
            email: users.email,
            atelierName: users.atelierName,
            atelierPhone: users.atelierPhone,
            lang: users.lang,
            pinHash: users.pinHash,
            pinUpdatedAt: users.pinUpdatedAt,
            suspendedAt: users.suspendedAt,
            suspendedReason: users.suspendedReason,
            trialStartedAt: users.trialStartedAt,
            subscriptionPlan: users.subscriptionPlan,
            subscriptionExpiresAt: users.subscriptionExpiresAt,
            createdAt: users.createdAt,
          })
          .from(users)
          .orderBy(desc(users.createdAt)),
        db
          .select({
            userId: orders.userId,
            prix: orders.prix,
            paye: orders.paye,
          })
          .from(orders),
        db
          .select({
            id: subscriptionPayments.id,
            userId: subscriptionPayments.userId,
            plan: subscriptionPayments.plan,
            method: subscriptionPayments.method,
            amount: subscriptionPayments.amount,
            durationDays: subscriptionPayments.durationDays,
            phone: subscriptionPayments.phone,
            reference: subscriptionPayments.reference,
            status: subscriptionPayments.status,
            periodEnd: subscriptionPayments.periodEnd,
            createdAt: subscriptionPayments.createdAt,
          })
          .from(subscriptionPayments)
          .orderBy(desc(subscriptionPayments.createdAt))
          .limit(80),
        db
          .select({
            id: admins.id,
            email: admins.email,
            addedBy: admins.addedBy,
            createdAt: admins.createdAt,
          })
          .from(admins)
          .orderBy(asc(admins.createdAt)),
        getRecentAuthCodesForAdmin(),
        getPaymentSettings(),
      ]);

    const orderAgg = new Map<number, { count: number; billed: number; paid: number }>();
    for (const o of allOrders) {
      const prev = orderAgg.get(o.userId) ?? { count: 0, billed: 0, paid: 0 };
      prev.count += 1;
      prev.billed += o.prix;
      prev.paid += o.paye;
      orderAgg.set(o.userId, prev);
    }

    const userLookup = new Map<number, { email: string; atelierName: string }>();
    let activeCount = 0;
    let trialCount = 0;
    let expiredCount = 0;
    let suspendedCount = 0;
    let pinEnabledCount = 0;

    const workshops = allUsers.map((u) => {
      userLookup.set(u.id, { email: u.email, atelierName: u.atelierName });
      const agg = orderAgg.get(u.id) ?? { count: 0, billed: 0, paid: 0 };
      const subStatus = computeSubscriptionStatus(u.trialStartedAt.toISOString(), {
        plan: isValidPlanId(u.subscriptionPlan) ? u.subscriptionPlan : null,
        expiresAt: u.subscriptionExpiresAt ? u.subscriptionExpiresAt.toISOString() : null,
        history: [],
      });
      const isSuspended = Boolean(u.suspendedAt);
      const effectiveStatus: 'trial' | 'active' | 'expired' | 'suspended' = isSuspended
        ? 'suspended'
        : subStatus.status;
      if (effectiveStatus === 'suspended') suspendedCount += 1;
      else if (effectiveStatus === 'active') activeCount += 1;
      else if (effectiveStatus === 'trial') trialCount += 1;
      else expiredCount += 1;
      const hasPin = Boolean(u.pinHash);
      if (hasPin) pinEnabledCount += 1;

      return {
        id: u.id,
        email: u.email,
        atelierName: u.atelierName,
        atelierPhone: u.atelierPhone ?? '',
        lang: u.lang,
        hasPin,
        pinUpdatedAt: u.pinUpdatedAt ? u.pinUpdatedAt.toISOString() : null,
        suspendedAt: u.suspendedAt ? u.suspendedAt.toISOString() : null,
        suspendedReason: u.suspendedReason ?? '',
        ordersCount: agg.count,
        totalBilled: agg.billed,
        totalPaid: agg.paid,
        trialStartedAt: u.trialStartedAt.toISOString(),
        subscriptionPlan: isValidPlanId(u.subscriptionPlan) ? u.subscriptionPlan : null,
        subscriptionExpiresAt: u.subscriptionExpiresAt
          ? u.subscriptionExpiresAt.toISOString()
          : null,
        status: effectiveStatus,
        daysLeft: subStatus.daysLeft,
        createdAt: u.createdAt.toISOString(),
      };
    });

    const totalRevenue = recentSubPayments
      .filter((p) => p.status !== 'pending' && p.status !== 'rejected')
      .reduce((sum, p) => sum + p.amount, 0);
    const pendingPaymentsCount = recentSubPayments.filter((p) => p.status === 'pending').length;
    const paymentsList = recentSubPayments.map((p) => {
      const owner = userLookup.get(p.userId);
      return {
        id: String(p.id),
        userEmail: owner?.email ?? '',
        atelierName: owner?.atelierName ?? '',
        plan: isValidPlanId(p.plan) ? p.plan : '1m',
        method: isValidPaymentMethodId(p.method) ? p.method : 'tap_pay',
        amount: p.amount,
        phone: p.phone,
        reference: p.reference,
        status: p.status,
        periodEnd: p.periodEnd.toISOString(),
        createdAt: p.createdAt.toISOString(),
      };
    });

    const adminsList = mergeAdminEntries(adminRows);

    return {
      stats: {
        totalWorkshops: workshops.length,
        activeCount,
        trialCount,
        expiredCount,
        suspendedCount,
        pinEnabledCount,
        totalOrders: allOrders.length,
        totalSubscriptionRevenue: totalRevenue,
        pendingPaymentsCount,
      },
      emailDeliveryConfigured: isEmailDeliveryConfigured(),
      paymentSettings: depositSettings,
      workshops,
      recentPayments: paymentsList,
      admins: adminsList,
      authCodes: recentCodes,
    };
  } catch (error) {
    dbError('Failed to fetch admin overview', error);
  }
}

function mergeAdminEntries(
  dbRows: { id: number; email: string; addedBy: string; createdAt: Date }[],
): AdminEntry[] {
  const byEmail = new Map<string, AdminEntry>();
  byEmail.set(INITIAL_ADMIN_EMAIL, {
    id: null,
    email: INITIAL_ADMIN_EMAIL,
    source: 'owner',
    addedBy: '',
    createdAt: null,
  });
  for (const envEmail of getEnvAdminEmails()) {
    if (!byEmail.has(envEmail)) {
      byEmail.set(envEmail, {
        id: null,
        email: envEmail,
        source: 'env',
        addedBy: '',
        createdAt: null,
      });
    }
  }
  for (const row of dbRows) {
    const normalized = normalizeAdminEmail(row.email);
    if (!byEmail.has(normalized)) {
      byEmail.set(normalized, {
        id: row.id,
        email: normalized,
        source: 'db',
        addedBy: row.addedBy ?? '',
        createdAt: row.createdAt.toISOString(),
      });
    }
  }
  return Array.from(byEmail.values());
}

export async function isEmailInAdminTable(email: string): Promise<boolean> {
  const normalized = normalizeAdminEmail(email);
  if (!normalized) return false;
  try {
    const [row] = await db
      .select({ id: admins.id })
      .from(admins)
      .where(eq(admins.email, normalized))
      .limit(1);
    return Boolean(row);
  } catch (error) {
    dbError('Failed to check admin email', error);
  }
}

export async function addAdminEmail(
  rawEmail: string,
  addedBy: string,
): Promise<{ status: 'added' | 'exists'; email: string }> {
  const email = normalizeAdminEmail(rawEmail);
  if (email === INITIAL_ADMIN_EMAIL || getEnvAdminEmails().has(email)) {
    return { status: 'exists', email };
  }
  try {
    const inserted = await db
      .insert(admins)
      .values({ email, addedBy: normalizeAdminEmail(addedBy).slice(0, 160) })
      .onConflictDoNothing({ target: admins.email })
      .returning({ id: admins.id });
    if (inserted.length === 0) {
      return { status: 'exists', email };
    }
    return { status: 'added', email };
  } catch (error) {
    dbError('Failed to add admin email', error);
  }
}

export async function removeAdminEmailById(
  targetId: number,
  actingEmail: string,
): Promise<{ status: 'removed' | 'not_found' | 'cannot_remove_owner' | 'cannot_remove_self' }> {
  const actor = normalizeAdminEmail(actingEmail);
  try {
    const [existing] = await db
      .select({ id: admins.id, email: admins.email })
      .from(admins)
      .where(eq(admins.id, targetId))
      .limit(1);
    if (!existing) {
      return { status: 'not_found' };
    }
    const targetEmail = normalizeAdminEmail(existing.email);
    if (targetEmail === INITIAL_ADMIN_EMAIL || getEnvAdminEmails().has(targetEmail)) {
      return { status: 'cannot_remove_owner' };
    }
    if (targetEmail === actor) {
      return { status: 'cannot_remove_self' };
    }
    await db.delete(admins).where(eq(admins.id, targetId));
    return { status: 'removed' };
  } catch (error) {
    dbError('Failed to remove admin email', error);
  }
}

export async function adminExtendUserSubscription(
  targetUserId: number,
  action: SubscriptionPlanId | 'trial_reset',
) {
  try {
    return await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(users)
        .where(eq(users.id, targetUserId));
      if (!existing) return null;

      if (action === 'trial_reset') {
        const [updated] = await tx
          .update(users)
          .set({ trialStartedAt: new Date(), updatedAt: new Date() })
          .where(eq(users.id, targetUserId))
          .returning();
        return updated;
      }

      const { periodStart, periodEnd, plan } = calculateSubscriptionExpiry(
        existing.subscriptionExpiresAt?.toISOString() ?? null,
        action,
      );
      const ref = `CT-ADM-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

      await tx.insert(subscriptionPayments).values({
        userId: targetUserId,
        plan: plan.id,
        method: 'tap_pay',
        amount: plan.price,
        durationDays: plan.durationDays,
        phone: existing.atelierPhone ?? '',
        reference: ref,
        status: 'confirmed_admin',
        periodStart: new Date(periodStart),
        periodEnd: new Date(periodEnd),
      });

      const [updated] = await tx
        .update(users)
        .set({
          subscriptionPlan: plan.id,
          subscriptionExpiresAt: new Date(periodEnd),
          updatedAt: new Date(),
        })
        .where(eq(users.id, targetUserId))
        .returning();
      return updated;
    });
  } catch (error) {
    dbError('Failed to extend user subscription', error);
  }
}

export async function adminSetUserSuspended(
  targetUserId: number,
  suspended: boolean,
  reason = '',
) {
  try {
    const cleanReason = suspended ? reason.trim().slice(0, 240) : '';
    const [updated] = await db
      .update(users)
      .set({
        suspendedAt: suspended ? new Date() : null,
        suspendedReason: cleanReason,
        updatedAt: new Date(),
      })
      .where(eq(users.id, targetUserId))
      .returning();
    return updated ?? null;
  } catch (error) {
    dbError('Failed to update user suspension status', error);
  }
}

function rowToLotOrder(
  row: typeof lots.$inferSelect,
  paymentRows: (typeof lotPayments.$inferSelect)[] = [],
): LotOrder {
  const eventType: LotEventType = isValidLotEventType(row.eventType)
    ? row.eventType
    : 'mariage';
  const paymentsList: LotPaymentEntry[] = paymentRows.map((p) => ({
    id: String(p.id),
    amount: Number(p.amount),
    paidOn: p.paidOn,
    monthKey: p.monthKey ? normalizeMonthKey(p.monthKey) : currentMonthKey(p.createdAt),
    note: p.note ?? '',
    collectedByName: p.collectedByName ?? '',
  }));
  return {
    id: String(row.id),
    title: row.title,
    eventType,
    clientName: row.clientName,
    clientPhone: row.clientPhone ?? '',
    totalPieces: Math.max(1, Number(row.totalPieces || 1)),
    totalPrice: Math.max(0, Number(row.totalPrice || 0)),
    paidAmount: Math.max(0, Number(row.paidAmount || 0)),
    dueDate: row.dueDate,
    notes: row.notes ?? '',
    members: sanitizeLotMembers(row.members),
    payments: paymentsList,
    createdByEmployeeId: row.createdByEmployeeId ?? null,
    createdByName: row.createdByName ?? '',
    createdAt: row.createdAt.toISOString(),
  };
}

export interface SaveLotPayload {
  title: string;
  eventType: LotEventType;
  clientName: string;
  clientPhone?: string;
  totalPieces: number;
  totalPrice: number;
  paidAmount?: number;
  dueDate: string;
  notes?: string;
  members?: LotMember[];
}

export async function listLotsForUid(
  uid: string,
  email: string,
  scopeEmployee?: EmployeeScope,
): Promise<LotOrder[]> {
  const user = await getOrCreateUser(uid, email);
  try {
    const lotWhere = scopeEmployee
      ? and(eq(lots.userId, user.id), eq(lots.createdByEmployeeId, scopeEmployee.employeeId))
      : eq(lots.userId, user.id);

    const [lotRows, payRows] = await Promise.all([
      db.select().from(lots).where(lotWhere).orderBy(asc(lots.dueDate), desc(lots.id)),
      db
        .select()
        .from(lotPayments)
        .where(eq(lotPayments.userId, user.id))
        .orderBy(asc(lotPayments.createdAt)),
    ]);

    const visibleIds = new Set(lotRows.map((l) => l.id));
    const payMap = new Map<number, (typeof lotPayments.$inferSelect)[]>();
    for (const p of payRows) {
      if (!visibleIds.has(p.lotId)) continue;
      const list = payMap.get(p.lotId) ?? [];
      list.push(p);
      payMap.set(p.lotId, list);
    }

    return lotRows.map((r) => rowToLotOrder(r, payMap.get(r.id) ?? []));
  } catch (error) {
    dbError('Failed to list lots', error);
  }
}

export async function createLotForUid(
  uid: string,
  email: string,
  payload: SaveLotPayload,
  scopeEmployee?: EmployeeScope,
): Promise<LotOrder> {
  const user = await getOrCreateUser(uid, email);
  try {
    const totalPrice = Math.max(0, Math.round(payload.totalPrice));
    const paidAmount = Math.max(0, Math.min(Math.round(payload.paidAmount ?? 0), totalPrice));
    const totalPieces = Math.max(1, Math.min(100000, Math.round(payload.totalPieces)));
    const eventType: LotEventType = isValidLotEventType(payload.eventType)
      ? payload.eventType
      : 'mariage';
    const actorName = scopeEmployee ? scopeEmployee.name.slice(0, 120) : '';
    const members = sanitizeLotMembers(payload.members).map((m) =>
      actorName && !m.measuredByName ? { ...m, measuredByName: actorName } : m,
    );
    const paidOn = new Date().toLocaleDateString('fr-FR');
    const mk = currentMonthKey();

    return await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(lots)
        .values({
          userId: user.id,
          title: payload.title.trim().slice(0, 160),
          eventType,
          clientName: payload.clientName.trim().slice(0, 160),
          clientPhone: (payload.clientPhone ?? '').trim().slice(0, 40),
          totalPieces,
          totalPrice,
          paidAmount,
          dueDate: payload.dueDate,
          notes: (payload.notes ?? '').trim().slice(0, 2000),
          members,
          createdByEmployeeId: scopeEmployee ? scopeEmployee.employeeId : null,
          createdByName: actorName,
        })
        .returning();

      let initialPayments: (typeof lotPayments.$inferSelect)[] = [];
      if (paidAmount > 0) {
        const [payRow] = await tx
          .insert(lotPayments)
          .values({
            userId: user.id,
            lotId: created.id,
            amount: paidAmount,
            paidOn,
            monthKey: mk,
            note: 'Avance initiale',
            collectedByEmployeeId: scopeEmployee ? scopeEmployee.employeeId : null,
            collectedByName: actorName,
          })
          .returning();
        initialPayments = [payRow];
      }

      return rowToLotOrder(created, initialPayments);
    });
  } catch (error) {
    dbError('Failed to create lot', error);
  }
}

export async function updateLotForUid(
  uid: string,
  email: string,
  lotId: number,
  patch: Partial<SaveLotPayload>,
  scopeEmployee?: EmployeeScope,
): Promise<LotOrder | null> {
  const user = await getOrCreateUser(uid, email);
  try {
    const whereClause = scopeEmployee
      ? and(
          eq(lots.id, lotId),
          eq(lots.userId, user.id),
          eq(lots.createdByEmployeeId, scopeEmployee.employeeId),
        )
      : and(eq(lots.id, lotId), eq(lots.userId, user.id));

    return await db.transaction(async (tx) => {
      const [existing] = await tx.select().from(lots).where(whereClause);
      if (!existing) return null;

      const nextTotalPrice =
        patch.totalPrice !== undefined
          ? Math.max(0, Math.round(patch.totalPrice))
          : Number(existing.totalPrice);
      const nextPaidAmount =
        patch.paidAmount !== undefined
          ? Math.max(0, Math.min(Math.round(patch.paidAmount), nextTotalPrice))
          : Number(existing.paidAmount);
      const actorName = scopeEmployee ? scopeEmployee.name.slice(0, 120) : '';

      const existingMembersById = new Map(
        sanitizeLotMembers(existing.members).map((m) => [m.id, m]),
      );
      const nextMembers =
        patch.members !== undefined
          ? sanitizeLotMembers(patch.members).map((m) => {
              const prev = existingMembersById.get(m.id);
              if (prev?.measuredByName) {
                return { ...m, measuredByName: m.measuredByName || prev.measuredByName };
              }
              return actorName && !m.measuredByName ? { ...m, measuredByName: actorName } : m;
            })
          : undefined;

      const [updated] = await tx
        .update(lots)
        .set({
          ...(patch.title !== undefined ? { title: patch.title.trim().slice(0, 160) } : {}),
          ...(patch.eventType && isValidLotEventType(patch.eventType)
            ? { eventType: patch.eventType }
            : {}),
          ...(patch.clientName !== undefined
            ? { clientName: patch.clientName.trim().slice(0, 160) }
            : {}),
          ...(patch.clientPhone !== undefined
            ? { clientPhone: patch.clientPhone.trim().slice(0, 40) }
            : {}),
          ...(patch.totalPieces !== undefined
            ? { totalPieces: Math.max(1, Math.min(100000, Math.round(patch.totalPieces))) }
            : {}),
          ...(patch.totalPrice !== undefined ? { totalPrice: nextTotalPrice } : {}),
          ...(patch.paidAmount !== undefined ? { paidAmount: nextPaidAmount } : {}),
          ...(patch.dueDate !== undefined ? { dueDate: patch.dueDate } : {}),
          ...(patch.notes !== undefined ? { notes: patch.notes.trim().slice(0, 2000) } : {}),
          ...(nextMembers !== undefined ? { members: nextMembers } : {}),
          updatedAt: new Date(),
        })
        .where(whereClause)
        .returning();

      const diff = nextPaidAmount - Number(existing.paidAmount);
      if (patch.paidAmount !== undefined && diff !== 0) {
        await tx.insert(lotPayments).values({
          userId: user.id,
          lotId: existing.id,
          amount: diff,
          paidOn: new Date().toLocaleDateString('fr-FR'),
          monthKey: currentMonthKey(),
          note: 'Ajustement',
          collectedByEmployeeId: scopeEmployee ? scopeEmployee.employeeId : null,
          collectedByName: actorName,
        });
      }

      const payRows = await tx
        .select()
        .from(lotPayments)
        .where(and(eq(lotPayments.lotId, existing.id), eq(lotPayments.userId, user.id)))
        .orderBy(asc(lotPayments.createdAt));

      return rowToLotOrder(updated, payRows);
    });
  } catch (error) {
    dbError('Failed to update lot', error);
  }
}

export async function recordLotPaymentForUid(
  uid: string,
  email: string,
  lotId: number,
  amount: number,
  note = '',
  scopeEmployee?: EmployeeScope,
): Promise<{ lot?: LotOrder; error?: 'not_found' | 'invalid_amount' }> {
  const user = await getOrCreateUser(uid, email);
  try {
    const whereClause = scopeEmployee
      ? and(
          eq(lots.id, lotId),
          eq(lots.userId, user.id),
          eq(lots.createdByEmployeeId, scopeEmployee.employeeId),
        )
      : and(eq(lots.id, lotId), eq(lots.userId, user.id));

    return await db.transaction(async (tx) => {
      const [existing] = await tx.select().from(lots).where(whereClause);
      if (!existing) return { error: 'not_found' as const };
      const balance = Math.max(0, Number(existing.totalPrice) - Number(existing.paidAmount));
      const rounded = Math.round(amount);
      if (!Number.isFinite(rounded) || rounded <= 0 || rounded > balance) {
        return { error: 'invalid_amount' as const };
      }
      const actorName = scopeEmployee ? scopeEmployee.name.slice(0, 120) : '';
      const paidOn = new Date().toLocaleDateString('fr-FR');
      const mk = currentMonthKey();

      const [updated] = await tx
        .update(lots)
        .set({
          paidAmount: Number(existing.paidAmount) + rounded,
          updatedAt: new Date(),
        })
        .where(whereClause)
        .returning();

      await tx.insert(lotPayments).values({
        userId: user.id,
        lotId: existing.id,
        amount: rounded,
        paidOn,
        monthKey: mk,
        note: note.trim().slice(0, 120) || 'Paiement lot',
        collectedByEmployeeId: scopeEmployee ? scopeEmployee.employeeId : null,
        collectedByName: actorName,
      });

      const payRows = await tx
        .select()
        .from(lotPayments)
        .where(and(eq(lotPayments.lotId, existing.id), eq(lotPayments.userId, user.id)))
        .orderBy(asc(lotPayments.createdAt));

      return { lot: rowToLotOrder(updated, payRows) };
    });
  } catch (error) {
    dbError('Failed to record lot payment', error);
  }
}

export async function deleteLotForUid(
  uid: string,
  email: string,
  lotId: number,
  scopeEmployee?: EmployeeScope,
): Promise<boolean> {
  const user = await getOrCreateUser(uid, email);
  try {
    const whereClause = scopeEmployee
      ? and(
          eq(lots.id, lotId),
          eq(lots.userId, user.id),
          eq(lots.createdByEmployeeId, scopeEmployee.employeeId),
        )
      : and(eq(lots.id, lotId), eq(lots.userId, user.id));

    const deleted = await db.delete(lots).where(whereClause).returning({ id: lots.id });
    return deleted.length > 0;
  } catch (error) {
    dbError('Failed to delete lot', error);
  }
}
