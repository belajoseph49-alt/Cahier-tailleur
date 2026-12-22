import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { orders, payments, users } from './schema.ts';
import {
  isValidLang,
  orderSignature,
  sanitizeMeasurements,
  type AtelierData,
  type Lang,
  type TailorOrder,
} from '../utils/tailor.ts';

function dbError(label: string, error: unknown): never {
  console.error(`${label}:`, error);
  throw new Error('Database operation failed. Please try again later.', {
    cause: error,
  });
}

function rowToTailorOrder(row: typeof orders.$inferSelect): TailorOrder {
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
    dernier:
      row.dernierMontant !== null && row.dernierDate
        ? { v: row.dernierMontant, j: row.dernierDate }
        : null,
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

export async function getAtelierDataForUid(
  uid: string,
  email: string,
): Promise<AtelierData> {
  const user = await getOrCreateUser(uid, email);
  try {
    const rows = await db
      .select()
      .from(orders)
      .where(eq(orders.userId, user.id))
      .orderBy(asc(orders.livre), asc(orders.date), desc(orders.id));
    return {
      atelier: user.atelierName,
      lang: isValidLang(user.lang) ? user.lang : 'fr',
      cmd: rows.map(rowToTailorOrder),
    };
  } catch (error) {
    dbError('Failed to fetch atelier data', error);
  }
}

export async function updateUserSettings(
  uid: string,
  email: string,
  settings: { atelier?: string; lang?: Lang },
) {
  const user = await getOrCreateUser(uid, email);
  try {
    const patch: { atelierName?: string; lang?: string; updatedAt: Date } = {
      updatedAt: new Date(),
    };
    if (typeof settings.atelier === 'string') {
      patch.atelierName = settings.atelier.slice(0, 120);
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
    const todayDisplay = new Date().toLocaleDateString('fr-FR');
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
          note: 'Avance initiale',
        });
      }
      return row;
    });
    return rowToTailorOrder(created);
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
    const [updated] = await db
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
        updatedAt: new Date(),
      })
      .where(and(eq(orders.id, orderId), eq(orders.userId, user.id)))
      .returning();
    return updated ? rowToTailorOrder(updated) : null;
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
        note: 'Paiement',
      });
      return { order: rowToTailorOrder(updated) };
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
    return updated ? rowToTailorOrder(updated) : null;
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
            dernierMontant: item.dernier ? Math.round(item.dernier.v) : paye > 0 ? paye : null,
            dernierDate: item.dernier ? item.dernier.j : paye > 0 ? new Date().toLocaleDateString('fr-FR') : null,
          })
          .returning();

        if (paye > 0) {
          await tx.insert(payments).values({
            userId: user.id,
            orderId: inserted.id,
            amount: paye,
            paidOn: item.dernier?.j ?? new Date().toLocaleDateString('fr-FR'),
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
