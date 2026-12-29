import crypto from 'crypto';
import { and, desc, eq, gte } from 'drizzle-orm';
import { db } from './index';
import {
  mobileMoneyReceipts,
  subscriptionPayments,
  users,
} from './schema';
import {
  getAtelierDataForUid,
  getOrCreateUser,
  getPaymentSettings,
} from './atelier';
import {
  matchPlanByAmount,
  parseMobileMoneySms,
  phonesMatchSuffix,
  sanitizeTransactionCode,
  smsMatchesConfiguredDepositNumber,
  type ParsedMobileMoneySms,
} from '../utils/mobileMoneySms';
import {
  calculateSubscriptionExpiry,
  FREE_TRIAL_DAYS,
  getSubscriptionPlan,
  isRegistrationUnpaid,
  REGISTRATION_FEE,
  isValidPlanId,
  type PaymentMethodId,
  type SubscriptionPlanId,
} from '../utils/tailor';

/** What a deposit changes: the sign-up fee opens the free month, a price extends the plan. */
function activationFor(
  owner: typeof users.$inferSelect,
  matchedPlan: SubscriptionPlanId | null,
  now: Date,
) {
  if (!matchedPlan) {
    const end = new Date(now.getTime() + FREE_TRIAL_DAYS * 24 * 60 * 60 * 1000);
    return {
      planId: 'reg',
      durationDays: FREE_TRIAL_DAYS,
      periodStart: now,
      periodEnd: end,
      userPatch: { trialStartedAt: now, updatedAt: now },
    };
  }
  const { periodStart, periodEnd, plan } = calculateSubscriptionExpiry(
    owner.subscriptionExpiresAt?.toISOString() ?? null,
    matchedPlan,
  );
  return {
    planId: plan.id as string,
    durationDays: plan.durationDays,
    periodStart: new Date(periodStart),
    periodEnd: new Date(periodEnd),
    userPatch: {
      subscriptionPlan: plan.id,
      subscriptionExpiresAt: new Date(periodEnd),
      updatedAt: now,
    },
  };
}

/** Text sent to the tailor once a deposit has been applied. */
export function paymentNotice(amount: number): string {
  if (amount === REGISTRATION_FEE) {
    return `Inscription payée (${amount} F) : votre compte est ouvert, 1 mois gratuit.`;
  }
  const plan = matchPlanByAmount(amount);
  const months = plan === '1y' ? 12 : plan === '6m' ? 6 : 1;
  return `Abonnement payé (${amount} F) : ${months} mois ajouté${months > 1 ? 's' : ''} à votre compte.`;
}

export interface MobileMoneyReceiptDTO {
  id: string;
  provider: 'mtn_momo' | 'orange_money';
  transactionId: string;
  amount: number;
  currency: string;
  senderPhone: string;
  receiverPhone: string;
  smsSender: string;
  matchedPlan: SubscriptionPlanId | null;
  status: 'unmatched' | 'matched' | 'ignored';
  matchedPaymentId: string | null;
  receivedAt: string;
  matchedAt: string | null;
  /** Sent to administrators only. */
  rawMessage?: string;
}

function serializeReceipt(
  row: typeof mobileMoneyReceipts.$inferSelect,
): MobileMoneyReceiptDTO {
  return {
    id: String(row.id),
    provider: row.provider === 'orange_money' ? 'orange_money' : 'mtn_momo',
    transactionId: row.transactionId,
    amount: row.amount,
    currency: row.currency,
    senderPhone: row.senderPhone,
    receiverPhone: row.receiverPhone,
    smsSender: row.smsSender,
    matchedPlan: row.matchedPlan && isValidPlanId(row.matchedPlan) ? row.matchedPlan : null,
    status:
      row.status === 'matched'
        ? 'matched'
        : row.status === 'ignored'
          ? 'ignored'
          : 'unmatched',
    matchedPaymentId: row.matchedPaymentId ? String(row.matchedPaymentId) : null,
    receivedAt: row.receivedAt.toISOString(),
    matchedAt: row.matchedAt ? row.matchedAt.toISOString() : null,
  };
}

export async function listMobileMoneyReceipts(limit = 40): Promise<MobileMoneyReceiptDTO[]> {
  const safeLimit = Math.max(1, Math.min(100, Math.round(limit)));
  const rows = await db
    .select()
    .from(mobileMoneyReceipts)
    .orderBy(desc(mobileMoneyReceipts.receivedAt))
    .limit(safeLimit);
  return rows.map((row) => ({ ...serializeReceipt(row), rawMessage: row.rawMessage }));
}

export type IngestAdminSmsResult =
  | {
      status: 'ignored_not_payment';
      reason: string;
    }
  | {
      status: 'duplicate';
      matched: boolean;
      receipt: MobileMoneyReceiptDTO;
    }
  | {
      status: 'stored';
      matched: boolean;
      receipt: MobileMoneyReceiptDTO;
      matchedPlan: SubscriptionPlanId | null;
      activatedUserEmail?: string;
      activatedUserUid?: string;
      paymentId?: number;
    };

export async function ingestAdminMobileMoneySms(input: {
  rawBody: string;
  smsSender?: string;
  receiverPhone?: string;
  ingestedByEmail: string;
}): Promise<IngestAdminSmsResult> {
  const rawBody = String(input.rawBody || '').trim().slice(0, 1200);
  const smsSender = String(input.smsSender || '').trim().slice(0, 64);
  const receiverPhone = String(input.receiverPhone || '')
    .replace(/[^\d+\s-]/g, '')
    .trim()
    .slice(0, 32);

  if (rawBody.length < 10) {
    return { status: 'ignored_not_payment', reason: 'SMS trop court ou vide.' };
  }

  const parsed = parseMobileMoneySms(rawBody, smsSender);

  if (parsed.provider === 'unknown') {
    return {
      status: 'ignored_not_payment',
      reason: 'Opérateur non reconnu (MTN MoMo ou Orange Money requis).',
    };
  }
  if (parsed.direction !== 'received') {
    return {
      status: 'ignored_not_payment',
      reason: 'Seuls les SMS de dépôt reçu peuvent confirmer un paiement.',
    };
  }
  if (!parsed.amount || parsed.amount <= 0) {
    return {
      status: 'ignored_not_payment',
      reason: 'Montant introuvable dans le SMS.',
    };
  }
  if (!parsed.transactionId) {
    return {
      status: 'ignored_not_payment',
      reason: 'Code de transaction introuvable dans le SMS.',
    };
  }

  const txId = sanitizeTransactionCode(parsed.transactionId);
  if (txId.length < 5) {
    return { status: 'ignored_not_payment', reason: 'Code de transaction invalide.' };
  }

  const matchedPlan = matchPlanByAmount(parsed.amount);
  const isFee = parsed.amount === REGISTRATION_FEE;
  const initialStatus = matchedPlan || isFee ? 'unmatched' : 'ignored';

  const insertedRows = await db
    .insert(mobileMoneyReceipts)
    .values({
      provider: parsed.provider,
      transactionId: txId,
      amount: parsed.amount,
      currency: parsed.currency || 'XAF',
      senderPhone: parsed.counterpartyPhone.slice(0, 32),
      receiverPhone,
      smsSender,
      rawMessage: rawBody,
      matchedPlan,
      status: initialStatus,
      ingestedByEmail: input.ingestedByEmail.slice(0, 160),
    })
    .onConflictDoNothing({
      target: [mobileMoneyReceipts.provider, mobileMoneyReceipts.transactionId],
    })
    .returning();

  if (insertedRows.length === 0) {
    const [existing] = await db
      .select()
      .from(mobileMoneyReceipts)
      .where(
        and(
          eq(mobileMoneyReceipts.provider, parsed.provider),
          eq(mobileMoneyReceipts.transactionId, txId),
        ),
      )
      .limit(1);

    if (!existing) {
      return { status: 'ignored_not_payment', reason: 'Doublon détecté.' };
    }
    return {
      status: 'duplicate',
      matched: existing.status === 'matched',
      receipt: serializeReceipt(existing),
    };
  }

  const receiptRow = insertedRows[0];

  if (!matchedPlan && !isFee) {
    return {
      status: 'stored',
      matched: false,
      receipt: serializeReceipt(receiptRow),
      matchedPlan: null,
    };
  }

  // Attempt atomic auto-match against a pending subscription payment request
  const matchOutcome = await db.transaction(async (tx) => {
    const cutoff = new Date(Date.now() - 48 * 60 * 60 * 1000);

    // Priority 1: Exact transaction code submitted by the tailor
    const byTx = await tx
      .select()
      .from(subscriptionPayments)
      .where(
        and(
          eq(subscriptionPayments.status, 'pending'),
          eq(subscriptionPayments.method, parsed.provider),
          eq(subscriptionPayments.providerTxId, txId),
        ),
      )
      .orderBy(desc(subscriptionPayments.createdAt))
      .limit(1);

    let candidate: (typeof subscriptionPayments.$inferSelect) | null = byTx[0] ?? null;

    // Priority 2: Recent pending request with matching amount & sender phone suffix
    if (!candidate && parsed.counterpartyPhone.length >= 8) {
      const recentPending = await tx
        .select()
        .from(subscriptionPayments)
        .where(
          and(
            eq(subscriptionPayments.status, 'pending'),
            eq(subscriptionPayments.method, parsed.provider),
            eq(subscriptionPayments.amount, parsed.amount!),
            gte(subscriptionPayments.createdAt, cutoff),
          ),
        )
        .orderBy(desc(subscriptionPayments.createdAt))
        .limit(30);

      candidate =
        recentPending.find(
          (row) =>
            !row.providerTxId &&
            phonesMatchSuffix(row.phone, parsed.counterpartyPhone, 8),
        ) ?? null;
    }

    if (!candidate) {
      return null;
    }

    const [owner] = await tx
      .select()
      .from(users)
      .where(eq(users.id, candidate.userId))
      .limit(1);
    if (!owner) {
      return null;
    }

    // The fee only registers a new account; a subscription needs the fee first.
    if (isFee !== isRegistrationUnpaid(owner.trialStartedAt)) {
      return null;
    }

    // Server-authoritative plan duration comes strictly from the received amount
    const activated = activationFor(owner, matchedPlan, new Date());

    const updatedPayment = await tx
      .update(subscriptionPayments)
      .set({
        status: 'confirmed_auto',
        plan: activated.planId,
        amount: parsed.amount!,
        durationDays: activated.durationDays,
        providerTxId: txId,
        periodStart: activated.periodStart,
        periodEnd: activated.periodEnd,
      })
      .where(
        and(
          eq(subscriptionPayments.id, candidate.id),
          eq(subscriptionPayments.status, 'pending'),
        ),
      )
      .returning({ id: subscriptionPayments.id });

    if (updatedPayment.length === 0) {
      return null;
    }

    const now = new Date();
    await tx
      .update(users)
      .set(activated.userPatch)
      .where(eq(users.id, owner.id));

    const [updatedReceipt] = await tx
      .update(mobileMoneyReceipts)
      .set({
        status: 'matched',
        matchedPaymentId: candidate.id,
        matchedAt: now,
      })
      .where(
        and(
          eq(mobileMoneyReceipts.id, receiptRow.id),
          eq(mobileMoneyReceipts.status, 'unmatched'),
        ),
      )
      .returning();

    return {
      updatedReceipt: updatedReceipt ?? receiptRow,
      ownerEmail: owner.email,
      ownerUid: owner.uid,
      paymentId: candidate.id,
    };
  });

  if (!matchOutcome) {
    return {
      status: 'stored',
      matched: false,
      receipt: serializeReceipt(receiptRow),
      matchedPlan,
    };
  }

  return {
    status: 'stored',
    matched: true,
    receipt: serializeReceipt(matchOutcome.updatedReceipt),
    matchedPlan,
    activatedUserEmail: matchOutcome.ownerEmail,
    activatedUserUid: matchOutcome.ownerUid,
    paymentId: matchOutcome.paymentId,
  };
}

export type VerifyClientSmsResult =
  | { status: 'invalid_input'; error: string }
  | { status: 'wrong_recipient'; error: string }
  | { status: 'already_used'; error: string }
  | { status: 'already_claimed'; error: string }
  | { status: 'invalid_amount'; error: string; amount: number }
  | {
      status: 'confirmed_auto';
      subscription: Awaited<ReturnType<typeof getAtelierDataForUid>>['subscription'];
      plan: SubscriptionPlanId;
      amount: number;
      transactionId: string;
      reference: string;
    }
  | {
      status: 'pending';
      subscription: Awaited<ReturnType<typeof getAtelierDataForUid>>['subscription'];
      reference: string;
      transactionId: string;
      detectedAmount: number | null;
      detectedPlan: SubscriptionPlanId | null;
      alreadyPending: boolean;
    };

export async function verifyClientSubscriptionSms(input: {
  uid: string;
  email: string;
  planId: SubscriptionPlanId;
  methodId: PaymentMethodId;
  phone: string;
  transactionCode?: string;
  smsText?: string;
}): Promise<VerifyClientSmsResult> {
  const user = await getOrCreateUser(input.uid, input.email);
  const settings = await getPaymentSettings();

  const smsText = String(input.smsText || '').trim().slice(0, 1200);
  const parsed: ParsedMobileMoneySms | null = smsText
    ? parseMobileMoneySms(smsText)
    : null;

  const provider: 'mtn_momo' | 'orange_money' | null =
    parsed && parsed.provider !== 'unknown'
      ? parsed.provider
      : input.methodId === 'mtn_momo' || input.methodId === 'orange_money'
        ? input.methodId
        : null;

  if (!provider) {
    return {
      status: 'invalid_input',
      error: 'Choisissez MTN MoMo ou Orange Money.',
    };
  }

  const rawCode =
    (parsed?.transactionId ? parsed.transactionId : '') ||
    String(input.transactionCode || '');
  const txId = sanitizeTransactionCode(rawCode);

  if (txId.length < 5 || !/\d/.test(txId)) {
    return {
      status: 'invalid_input',
      error:
        'Code de transaction introuvable ou invalide. Collez le SMS complet ou saisissez l’ID de transaction.',
    };
  }

  // If the client pasted an outgoing SMS that clearly references a phone number,
  // verify it targets one of the 2 configured workshop deposit numbers.
  if (
    parsed &&
    parsed.direction === 'sent' &&
    parsed.counterpartyPhone.length >= 8 &&
    !smsMatchesConfiguredDepositNumber(parsed, settings)
  ) {
    return {
      status: 'wrong_recipient',
      error:
        'Ce SMS ne correspond pas aux numéros MTN MoMo / Orange Money officiels de Cahier du tailleur.',
    };
  }

  const cleanPhone = String(input.phone || '')
    .replace(/[^\d+\s-]/g, '')
    .trim()
    .slice(0, 32);

  // Check authoritative receipt ledger (fed by the admin SMS relay)
  const [receipt] = await db
    .select()
    .from(mobileMoneyReceipts)
    .where(
      and(
        eq(mobileMoneyReceipts.provider, provider),
        eq(mobileMoneyReceipts.transactionId, txId),
      ),
    )
    .limit(1);

  if (receipt) {
    if (receipt.status === 'matched') {
      return {
        status: 'already_used',
        error: 'Ce code de transaction a déjà été utilisé pour activer un abonnement.',
      };
    }

    const matchedPlan = matchPlanByAmount(receipt.amount);
    const isFee = receipt.amount === REGISTRATION_FEE;
    if (!matchedPlan && !isFee) {
      return {
        status: 'invalid_amount',
        amount: receipt.amount,
        error: `Le montant reçu (${receipt.amount} F) ne correspond à aucune formule (1 500 F d’inscription, 4 900 F, 27 000 F ou 50 000 F).`,
      };
    }

    if (isFee !== isRegistrationUnpaid(user.trialStartedAt)) {
      // The receipt stays unmatched, so it can be used once the fee is settled.
      return {
        status: 'invalid_input',
        error: isFee
          ? 'Votre inscription est déjà payée.'
          : 'Payez d’abord l’inscription de 1 500 F pour activer un abonnement.',
      };
    }

    // Atomically claim the receipt & activate the account for the exact amount received
    const activation = await db.transaction(async (tx) => {
      const now = new Date();
      const claimed = await tx
        .update(mobileMoneyReceipts)
        .set({ status: 'matched', matchedAt: now })
        .where(
          and(
            eq(mobileMoneyReceipts.id, receipt.id),
            eq(mobileMoneyReceipts.status, 'unmatched'),
          ),
        )
        .returning({ id: mobileMoneyReceipts.id });

      if (claimed.length === 0) {
        return null;
      }

      const [owner] = await tx
        .select()
        .from(users)
        .where(eq(users.id, user.id))
        .limit(1);

      const activated = activationFor(owner, matchedPlan, now);

      const existingPending = await tx
        .select()
        .from(subscriptionPayments)
        .where(
          and(
            eq(subscriptionPayments.userId, user.id),
            eq(subscriptionPayments.status, 'pending'),
            eq(subscriptionPayments.method, provider),
            eq(subscriptionPayments.providerTxId, txId),
          ),
        )
        .limit(1);

      let paymentId: number;
      let reference: string;

      if (existingPending.length > 0) {
        reference = existingPending[0].reference;
        const [updated] = await tx
          .update(subscriptionPayments)
          .set({
            status: 'confirmed_auto',
            plan: activated.planId,
            amount: receipt.amount,
            durationDays: activated.durationDays,
            phone: cleanPhone || receipt.senderPhone || existingPending[0].phone,
            periodStart: activated.periodStart,
            periodEnd: activated.periodEnd,
          })
          .where(eq(subscriptionPayments.id, existingPending[0].id))
          .returning({ id: subscriptionPayments.id });
        paymentId = updated.id;
      } else {
        reference = `CT-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
        const [inserted] = await tx
          .insert(subscriptionPayments)
          .values({
            userId: user.id,
            plan: activated.planId,
            method: provider,
            amount: receipt.amount,
            durationDays: activated.durationDays,
            phone: cleanPhone || receipt.senderPhone,
            reference,
            providerTxId: txId,
            status: 'confirmed_auto',
            periodStart: activated.periodStart,
            periodEnd: activated.periodEnd,
          })
          .returning({ id: subscriptionPayments.id });
        paymentId = inserted.id;
      }

      await tx
        .update(mobileMoneyReceipts)
        .set({ matchedPaymentId: paymentId })
        .where(eq(mobileMoneyReceipts.id, receipt.id));

      await tx
        .update(users)
        .set(activated.userPatch)
        .where(eq(users.id, user.id));

      return { reference, planId: matchedPlan ?? ('1m' as const) };
    });

    if (!activation) {
      return {
        status: 'already_used',
        error: 'Ce code de transaction vient déjà d’être utilisé.',
      };
    }

    const data = await getAtelierDataForUid(input.uid, input.email);
    return {
      status: 'confirmed_auto',
      subscription: data.subscription!,
      plan: activation.planId,
      amount: receipt.amount,
      transactionId: txId,
      reference: activation.reference,
    };
  }

  // Receipt has not arrived from the admin relay phone yet.
  // Prevent another account from hijacking a pending transaction code.
  const existingClaims = await db
    .select()
    .from(subscriptionPayments)
    .where(
      and(
        eq(subscriptionPayments.method, provider),
        eq(subscriptionPayments.providerTxId, txId),
      ),
    )
    .limit(5);

  const foreignClaim = existingClaims.find(
    (c) => c.userId !== user.id && c.status !== 'rejected',
  );
  if (foreignClaim) {
    return {
      status: 'already_claimed',
      error: 'Ce code de transaction est déjà associé à une autre demande.',
    };
  }

  const ownPending = existingClaims.find(
    (c) => c.userId === user.id && c.status === 'pending',
  );
  const detectedPlan = parsed?.amount ? matchPlanByAmount(parsed.amount) : null;

  if (ownPending) {
    const data = await getAtelierDataForUid(input.uid, input.email);
    return {
      status: 'pending',
      subscription: data.subscription!,
      reference: ownPending.reference,
      transactionId: txId,
      detectedAmount: parsed?.amount ?? null,
      detectedPlan,
      alreadyPending: true,
    };
  }

  const effectivePlanId: SubscriptionPlanId = detectedPlan ?? input.planId;
  const planObj = getSubscriptionPlan(effectivePlanId);
  const reference = `CT-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

  const [currentUser] = await db
    .select()
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);
  const { periodStart, periodEnd } = calculateSubscriptionExpiry(
    currentUser?.subscriptionExpiresAt?.toISOString() ?? null,
    planObj.id,
  );

  const isFeeRequest =
    parsed?.amount === REGISTRATION_FEE ||
    (!detectedPlan && isRegistrationUnpaid(user.trialStartedAt));

  await db.insert(subscriptionPayments).values({
    userId: user.id,
    plan: isFeeRequest ? 'reg' : planObj.id,
    method: provider,
    amount: isFeeRequest ? REGISTRATION_FEE : planObj.price,
    durationDays: isFeeRequest ? FREE_TRIAL_DAYS : planObj.durationDays,
    phone: cleanPhone || parsed?.counterpartyPhone || '',
    reference,
    providerTxId: txId,
    status: 'pending',
    periodStart: new Date(periodStart),
    periodEnd: new Date(periodEnd),
  });

  const data = await getAtelierDataForUid(input.uid, input.email);
  return {
    status: 'pending',
    subscription: data.subscription!,
    reference,
    transactionId: txId,
    detectedAmount: parsed?.amount ?? null,
    detectedPlan,
    alreadyPending: false,
  };
}
