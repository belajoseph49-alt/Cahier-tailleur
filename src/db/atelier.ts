import crypto from 'crypto';
import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { orders, payments, subscriptionPayments, users } from './schema.ts';
import {
  calculateSubscriptionExpiry,
  computeSubscriptionStatus,
  currentMonthKey,
  isSafeImageDataUrl,
  isValidLang,
  isValidPaymentMethodId,
  isValidPlanId,
  normalizeMonthKey,
  orderSignature,
  sanitizeMeasurements,
  type AtelierData,
  type Lang,
  type PaymentHistoryEntry,
  type PaymentMethodId,
  type SubscriptionPaymentRecord,
  type SubscriptionPlanId,
  type TailorOrder,
} from '../utils/tailor.ts';

function dbError(label: string, error: unknown): never {
  console.error(`${label}:`, error);
  throw new Error('Database operation failed. Please try again later.', {
    cause: error,
  });
}

function rowToTailorOrder(
  row: typeof orders.$inferSelect,
  hist: PaymentHistoryEntry[] = [],
): TailorOrder {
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
    autres: row.autres ?? '',
    photo: isSafeImageDataUrl(row.photo) ? row.photo : '',
    hist,
    dernier:
      row.dernierMontant !== null && row.dernierDate
        ? { v: row.dernierMontant, j: row.dernierDate }
        : null,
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

export async function isUserAccessAllowed(uid: string, email: string): Promise<boolean> {
  const user = await getOrCreateUser(uid, email);
  const status = computeSubscriptionStatus(user.trialStartedAt.toISOString(), {
    plan: isValidPlanId(user.subscriptionPlan) ? user.subscriptionPlan : null,
    expiresAt: user.subscriptionExpiresAt ? user.subscriptionExpiresAt.toISOString() : null,
    history: [],
  });
  return status.isAccessAllowed;
}

export async function getAtelierDataForUid(
  uid: string,
  email: string,
): Promise<AtelierData> {
  const user = await getOrCreateUser(uid, email);
  try {
    const [orderRows, paymentRows, subRows] = await Promise.all([
      db
        .select()
        .from(orders)
        .where(eq(orders.userId, user.id))
        .orderBy(asc(orders.livre), asc(orders.date), desc(orders.id)),
      db
        .select()
        .from(payments)
        .where(eq(payments.userId, user.id))
        .orderBy(asc(payments.createdAt)),
      db
        .select()
        .from(subscriptionPayments)
        .where(eq(subscriptionPayments.userId, user.id))
        .orderBy(desc(subscriptionPayments.createdAt)),
    ]);

    const histMap = new Map<number, PaymentHistoryEntry[]>();
    for (const p of paymentRows) {
      const m = p.monthKey
        ? normalizeMonthKey(p.monthKey)
        : currentMonthKey(p.createdAt);
      const list = histMap.get(p.orderId) ?? [];
      list.push({ v: p.amount, m });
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
  autres: string;
  photo?: string;
}

export async function createOrderForUid(
  uid: string,
  email: string,
  payload: SaveOrderPayload,
): Promise<TailorOrder> {
  const user = await getOrCreateUser(uid, email);
  try {
    const nom = payload.nom.trim().slice(0, 160);
    const paye = Math.max(0, Math.round(payload.paye));
    const prix = Math.max(0, Math.round(payload.prix));
    const photo = isSafeImageDataUrl(payload.photo) ? payload.photo : '';
    const todayDisplay = new Date().toLocaleDateString('fr-FR');
    const mk = currentMonthKey();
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
          autres: payload.autres.trim().slice(0, 1500),
          photo,
          dernierMontant: paye > 0 ? paye : null,
          dernierDate: paye > 0 ? todayDisplay : null,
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
        });
      }
      return row;
    });
    return rowToTailorOrder(created, paye > 0 ? [{ v: paye, m: mk }] : []);
  } catch (error) {
    dbError('Failed to create order', error);
  }
}

export async function updateOrderForUid(
  uid: string,
  email: string,
  orderId: number,
  payload: SaveOrderPayload,
): Promise<TailorOrder | null> {
  const user = await getOrCreateUser(uid, email);
  try {
    const nom = payload.nom.trim().slice(0, 160);
    const prix = Math.max(0, Math.round(payload.prix));
    const paye = Math.max(0, Math.min(Math.round(payload.paye), prix));
    const photo = isSafeImageDataUrl(payload.photo) ? payload.photo : '';
    const mk = currentMonthKey();
    const todayDisplay = new Date().toLocaleDateString('fr-FR');

    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(orders)
        .where(and(eq(orders.id, orderId), eq(orders.userId, user.id)));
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
          autres: payload.autres.trim().slice(0, 1500),
          ...(payload.photo !== undefined ? { photo } : {}),
          ...(diff > 0 ? { dernierMontant: diff, dernierDate: todayDisplay } : {}),
          updatedAt: new Date(),
        })
        .where(and(eq(orders.id, orderId), eq(orders.userId, user.id)))
        .returning();

      if (diff !== 0) {
        await tx.insert(payments).values({
          userId: user.id,
          orderId: existing.id,
          amount: diff,
          paidOn: todayDisplay,
          monthKey: mk,
          note: 'Ajustement',
        });
      }

      const histRows = await tx
        .select()
        .from(payments)
        .where(and(eq(payments.orderId, existing.id), eq(payments.userId, user.id)))
        .orderBy(asc(payments.createdAt));

      return rowToTailorOrder(
        updated,
        histRows.map((p) => ({
          v: p.amount,
          m: p.monthKey ? normalizeMonthKey(p.monthKey) : currentMonthKey(p.createdAt),
        })),
      );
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
): Promise<{ order?: TailorOrder; error?: 'not_found' | 'invalid_amount' }> {
  const user = await getOrCreateUser(uid, email);
  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(orders)
        .where(and(eq(orders.id, orderId), eq(orders.userId, user.id)));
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
        .where(and(eq(orders.id, orderId), eq(orders.userId, user.id)))
        .returning();
      await tx.insert(payments).values({
        userId: user.id,
        orderId: existing.id,
        amount: rounded,
        paidOn,
        monthKey: mk,
        note: 'Paiement',
      });
      const histRows = await tx
        .select()
        .from(payments)
        .where(and(eq(payments.orderId, existing.id), eq(payments.userId, user.id)))
        .orderBy(asc(payments.createdAt));
      return {
        order: rowToTailorOrder(
          updated,
          histRows.map((p) => ({
            v: p.amount,
            m: p.monthKey ? normalizeMonthKey(p.monthKey) : currentMonthKey(p.createdAt),
          })),
        ),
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
): Promise<TailorOrder | null> {
  const user = await getOrCreateUser(uid, email);
  try {
    const [updated] = await db
      .update(orders)
      .set({ livre, updatedAt: new Date() })
      .where(and(eq(orders.id, orderId), eq(orders.userId, user.id)))
      .returning();
    if (!updated) return null;
    const histRows = await db
      .select()
      .from(payments)
      .where(and(eq(payments.orderId, updated.id), eq(payments.userId, user.id)))
      .orderBy(asc(payments.createdAt));
    return rowToTailorOrder(
      updated,
      histRows.map((p) => ({
        v: p.amount,
        m: p.monthKey ? normalizeMonthKey(p.monthKey) : currentMonthKey(p.createdAt),
      })),
    );
  } catch (error) {
    dbError('Failed to toggle delivered status', error);
  }
}

export async function deleteOrderForUid(
  uid: string,
  email: string,
  orderId: number,
): Promise<boolean> {
  const user = await getOrCreateUser(uid, email);
  try {
    const deleted = await db
      .delete(orders)
      .where(and(eq(orders.id, orderId), eq(orders.userId, user.id)))
      .returning({ id: orders.id });
    return deleted.length > 0;
  } catch (error) {
    dbError('Failed to delete order', error);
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

      await tx.insert(subscriptionPayments).values({
        userId: user.id,
        plan: plan.id,
        method: methodId,
        amount: plan.price,
        durationDays: plan.durationDays,
        phone: cleanPhone,
        reference,
        status: 'confirmed_demo',
        periodStart: new Date(periodStart),
        periodEnd: new Date(periodEnd),
      });

      await tx
        .update(users)
        .set({
          subscriptionPlan: plan.id,
          subscriptionExpiresAt: new Date(periodEnd),
          updatedAt: new Date(),
        })
        .where(eq(users.id, user.id));
    });

    const data = await getAtelierDataForUid(uid, email);
    return { subscription: data.subscription!, reference };
  } catch (error) {
    dbError('Failed to record subscription payment', error);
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
    const [allUsers, allOrders, recentSubPayments] = await Promise.all([
      db
        .select({
          id: users.id,
          email: users.email,
          atelierName: users.atelierName,
          atelierPhone: users.atelierPhone,
          lang: users.lang,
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
        .limit(50),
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

    const workshops = allUsers.map((u) => {
      userLookup.set(u.id, { email: u.email, atelierName: u.atelierName });
      const agg = orderAgg.get(u.id) ?? { count: 0, billed: 0, paid: 0 };
      const subStatus = computeSubscriptionStatus(u.trialStartedAt.toISOString(), {
        plan: isValidPlanId(u.subscriptionPlan) ? u.subscriptionPlan : null,
        expiresAt: u.subscriptionExpiresAt ? u.subscriptionExpiresAt.toISOString() : null,
        history: [],
      });
      if (subStatus.status === 'active') activeCount += 1;
      else if (subStatus.status === 'trial') trialCount += 1;
      else expiredCount += 1;

      return {
        id: u.id,
        email: u.email,
        atelierName: u.atelierName,
        atelierPhone: u.atelierPhone ?? '',
        lang: u.lang,
        ordersCount: agg.count,
        totalBilled: agg.billed,
        totalPaid: agg.paid,
        trialStartedAt: u.trialStartedAt.toISOString(),
        subscriptionPlan: isValidPlanId(u.subscriptionPlan) ? u.subscriptionPlan : null,
        subscriptionExpiresAt: u.subscriptionExpiresAt
          ? u.subscriptionExpiresAt.toISOString()
          : null,
        status: subStatus.status,
        daysLeft: subStatus.daysLeft,
        createdAt: u.createdAt.toISOString(),
      };
    });

    const totalRevenue = recentSubPayments.reduce((sum, p) => sum + p.amount, 0);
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

    return {
      stats: {
        totalWorkshops: workshops.length,
        activeCount,
        trialCount,
        expiredCount,
        totalOrders: allOrders.length,
        totalSubscriptionRevenue: totalRevenue,
      },
      workshops,
      recentPayments: paymentsList,
    };
  } catch (error) {
    dbError('Failed to fetch admin overview', error);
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

