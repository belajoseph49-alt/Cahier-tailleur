import React, { useMemo, useState } from 'react';
import {
  CalendarCheck2,
  Check,
  Clock,
  Copy,
  Lock,
  MessageCircle,
  MessageSquareText,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wifi,
  XCircle,
} from 'lucide-react';
import {
  DEFAULT_PAYMENT_SETTINGS,
  FREE_TRIAL_DAYS,
  PAYMENT_METHODS,
  REGISTRATION_FEE,
  SUBSCRIPTION_PLANS,
  buildWhatsAppUrl,
  calculateSubscriptionExpiry,
  computeAnnualSavings,
  formatMoney,
  formatPhoneDisplay,
  getPaymentMethodLabel,
  getSubscriptionPlan,
  t,
  validateSubscriptionPhone,
  type ComputedSubscriptionStatus,
  type Lang,
  type PaymentMethodId,
  type PaymentSettings,
  type SubscriptionPaymentRecord,
  type SubscriptionPlanId,
} from '../utils/tailor';
import { PaymentMethodBrandIcon } from './PaymentMethodIcons';
import {
  isNativeAndroidSmsSupported,
  readRecentNativePaymentSms,
} from '../lib/mobileMoneyNative';
import {
  matchPlanByAmount,
  parseMobileMoneySms,
  sanitizeTransactionCode,
} from '../utils/mobileMoneySms';
import { ts, tsf } from '../utils/i18nScreens';

export interface VerifySmsOutcome {
  status: 'confirmed_auto' | 'pending' | 'error';
  message: string;
  detectedPlan?: SubscriptionPlanId | null;
}

interface SubscriptionViewProps {
  lang: Lang;
  status: ComputedSubscriptionStatus;
  history: SubscriptionPaymentRecord[];
  paying: boolean;
  paymentSettings?: PaymentSettings;
  onPay: (
    planId: SubscriptionPlanId,
    methodId: PaymentMethodId,
    phone: string,
  ) => Promise<string | null>;
  onVerifySms?: (payload: {
    planId: SubscriptionPlanId;
    methodId: PaymentMethodId;
    phone: string;
    transactionCode: string;
    smsText: string;
  }) => Promise<VerifySmsOutcome>;
}

const DATE_LOCALES: Record<Lang, string> = {
  fr: 'fr-FR',
  en: 'en-GB',
  ar: 'ar-u-nu-latn',
  ff: 'fr-FR',
  wo: 'fr-FR',
  bas: 'fr-FR',
  baf: 'fr-FR',
  bul: 'fr-FR',
  pcm: 'en-NG',
  ewo: 'fr-FR',
  dua: 'fr-FR',
  bbj: 'fr-FR',
  ha: 'ha-NG',
  sw: 'sw-KE',
  yo: 'yo-NG',
  zh: 'zh-CN',
  es: 'es-ES',
  de: 'de-DE',
};

function formatISODate(iso: string | null, lang: Lang): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString(DATE_LOCALES[lang] ?? 'fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getMethodAccent(id: PaymentMethodId) {
  switch (id) {
    case 'orange_money':
      return {
        selectedCard:
          'border-[#FF7900] bg-[#fff6ee] dark:bg-[#2b1a0c] ring-2 ring-[#FF7900]/25 shadow-sm',
        checkBg: 'bg-[#FF7900] text-white',
        ctaBtn:
          'bg-[#E86C00] hover:bg-[#cf5f00] text-white shadow-md shadow-[#FF7900]/20',
        focusRing: 'focus:border-[#FF7900] focus:ring-[#FF7900]/25',
        panelTint:
          'bg-[#fffaf5] dark:bg-[#1f1610] border-[#ffd6b0] dark:border-[#633c18]',
        operatorColor: 'text-[#c45500] dark:text-[#ffaa5c]',
      };
    case 'mtn_momo':
      return {
        selectedCard:
          'border-[#D9A600] dark:border-[#FFCC00] bg-[#fffbe6] dark:bg-[#29230a] ring-2 ring-[#FFCC00]/40 shadow-sm',
        checkBg: 'bg-[#FFCC00] text-[#0A192F]',
        ctaBtn:
          'bg-[#FFCC00] hover:bg-[#ecc000] text-[#0A192F] shadow-md shadow-[#FFCC00]/25',
        focusRing: 'focus:border-[#D9A600] focus:ring-[#FFCC00]/40',
        panelTint:
          'bg-[#fffdf0] dark:bg-[#201c0b] border-[#f2dc7e] dark:border-[#635312]',
        operatorColor: 'text-[#8c6b00] dark:text-[#ffd84d]',
      };
    case 'card':
      return {
        selectedCard:
          'border-[#1434CB] dark:border-[#6b8aff] bg-[#f2f5ff] dark:bg-[#141d3a] ring-2 ring-[#1434CB]/20 shadow-sm',
        checkBg: 'bg-[#1434CB] dark:bg-[#6b8aff] text-white dark:text-[#0b132b]',
        ctaBtn:
          'bg-[#1434CB] hover:bg-[#102aa8] dark:bg-[#5f7fff] dark:hover:bg-[#496bf5] text-white shadow-md shadow-[#1434CB]/20',
        focusRing: 'focus:border-[#1434CB] focus:ring-[#1434CB]/25',
        panelTint:
          'bg-[#f5f7ff] dark:bg-[#121a30] border-[#c8d2fb] dark:border-[#2a3b75]',
        operatorColor: 'text-[#1434CB] dark:text-[#8ea5ff]',
      };
    case 'tap_pay':
    default:
      return {
        selectedCard:
          'border-[#0f5c46] dark:border-[#36c18b] bg-[#ebf4f0] dark:bg-[#10241c] ring-2 ring-[#0f5c46]/20 shadow-sm',
        checkBg: 'bg-[#0f5c46] dark:bg-[#d8b268] text-white dark:text-[#0b0f0d]',
        ctaBtn:
          'bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] shadow-md',
        focusRing: 'focus:border-[#0f5c46] focus:ring-[#0f5c46]/25',
        panelTint:
          'bg-[#ebf4f0] dark:bg-[#10241c] border-[#cce3d8] dark:border-[#1f4f3c]',
        operatorColor: 'text-[#0f5c46] dark:text-[#36c18b]',
      };
  }
}

function getOrderedPaymentMethods() {
  const order: PaymentMethodId[] = ['orange_money', 'mtn_momo', 'card', 'tap_pay'];
  return order
    .map((id) => PAYMENT_METHODS.find((m) => m.id === id))
    .filter((m): m is (typeof PAYMENT_METHODS)[number] => Boolean(m));
}

export function SubscriptionView({
  lang,
  status,
  history,
  paying,
  paymentSettings = DEFAULT_PAYMENT_SETTINGS,
  onPay,
  onVerifySms,
}: SubscriptionViewProps) {
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlanId>('1y');
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethodId>('orange_money');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'mtn' | 'orange' | null>(null);

  // Native / manual SMS automatic verification state
  const [smsText, setSmsText] = useState('');
  const [txCode, setTxCode] = useState('');
  const [detectingSms, setDetectingSms] = useState(false);
  const [verifyingSms, setVerifyingSms] = useState(false);
  const [smsFeedback, setSmsFeedback] = useState<VerifySmsOutcome | null>(null);
  const isAndroidNative = useMemo(() => isNativeAndroidSmsSupported(), []);

  const parsedSms = useMemo(
    () => (smsText.trim() ? parseMobileMoneySms(smsText) : null),
    [smsText],
  );
  const detectedPlan = useMemo(
    () => (parsedSms?.amount ? matchPlanByAmount(parsedSms.amount) : null),
    [parsedSms],
  );
  const savings = useMemo(() => computeAnnualSavings(), []);

  const handleDetectNativeSms = async () => {
    setSmsFeedback(null);
    setDetectingSms(true);
    try {
      const messages = await readRecentNativePaymentSms({
        limit: 20,
        sinceMs: Date.now() - 48 * 60 * 60 * 1000,
      });
      const candidate = messages
        .map((m) => ({ msg: m, parsed: parseMobileMoneySms(m.body, m.sender) }))
        .find((entry) => entry.parsed.provider !== 'unknown' && entry.parsed.transactionId);

      if (!candidate) {
        setSmsFeedback({
          status: 'error',
          message: ts(lang, 'subSmsNotFoundErr'),
        });
        return;
      }

      setSmsText(candidate.msg.body);
      if (candidate.parsed.transactionId) {
        setTxCode(candidate.parsed.transactionId);
      }
      if (
        candidate.parsed.provider === 'mtn_momo' ||
        candidate.parsed.provider === 'orange_money'
      ) {
        setSelectedMethod(candidate.parsed.provider);
      }
      const planMatch = candidate.parsed.amount
        ? matchPlanByAmount(candidate.parsed.amount)
        : null;
      if (planMatch === '1m' || planMatch === '1y') {
        setSelectedPlan(planMatch);
      }
      setSmsFeedback({
        status: 'pending',
        message: ts(lang, 'subSmsDetectedMsg'),
        detectedPlan: planMatch,
      });
    } catch (err) {
      setSmsFeedback({
        status: 'error',
        message:
          err instanceof Error
            ? err.message
            : ts(lang, 'subSmsPermissionErr'),
      });
    } finally {
      setDetectingSms(false);
    }
  };

  const handleVerifySms = async () => {
    if (!onVerifySms) return;
    setSmsFeedback(null);
    const effectiveCode = sanitizeTransactionCode(
      parsedSms?.transactionId || txCode,
    );
    if (effectiveCode.length < 5 || !/\d/.test(effectiveCode)) {
      setSmsFeedback({
        status: 'error',
        message: ts(lang, 'subSmsNeedCodeErr'),
      });
      return;
    }

    const effectiveMethod: PaymentMethodId =
      parsedSms?.provider === 'mtn_momo' || parsedSms?.provider === 'orange_money'
        ? parsedSms.provider
        : selectedMethod === 'mtn_momo' || selectedMethod === 'orange_money'
          ? selectedMethod
          : 'orange_money';

    setVerifyingSms(true);
    try {
      const outcome = await onVerifySms({
        planId: detectedPlan ?? selectedPlan,
        methodId: effectiveMethod,
        phone: phone.trim(),
        transactionCode: effectiveCode,
        smsText: smsText.trim(),
      });
      setSmsFeedback(outcome);
      if (outcome.status === 'confirmed_auto') {
        setSmsText('');
        setTxCode('');
        setPhone('');
      }
    } finally {
      setVerifyingSms(false);
    }
  };

  const handleCopyNumber = async (which: 'mtn' | 'orange', value: string) => {
    const clean = value.replace(/\s+/g, '');
    try {
      await navigator.clipboard.writeText(clean);
      setCopiedKey(which);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === which ? null : prev));
      }, 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const orderedMethods = useMemo(() => getOrderedPaymentMethods(), []);
  const activePlanObj = getSubscriptionPlan(selectedPlan);
  const activeMethodObj =
    orderedMethods.find((m) => m.id === selectedMethod) ?? orderedMethods[0];
  const accent = getMethodAccent(selectedMethod);

  const phoneDigits = phone.replace(/\D/g, '');
  const isPhoneValid = phoneDigits.length >= 8;

  const projectedExpiry = useMemo(() => {
    const baseExpiry = status.status === 'active' ? status.activeUntil : null;
    return calculateSubscriptionExpiry(baseExpiry, selectedPlan);
  }, [status.status, status.activeUntil, selectedPlan]);

  const progressRatio = useMemo(() => {
    if (status.status === 'expired') return 100;
    if (status.status === 'trial') {
      const used = Math.max(0, FREE_TRIAL_DAYS - status.daysLeft);
      return Math.min(100, Math.round((used / FREE_TRIAL_DAYS) * 100));
    }
    const planDays = status.plan ? getSubscriptionPlan(status.plan).durationDays : 30;
    const remaining = Math.min(planDays, Math.max(0, status.daysLeft));
    return Math.min(100, Math.round((remaining / planDays) * 100));
  }, [status]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const phoneError = validateSubscriptionPhone(selectedMethod, phone, lang);
    if (phoneError) {
      setError(phoneError);
      return;
    }
    const err = await onPay(selectedPlan, selectedMethod, phone.trim());
    if (err) {
      setError(err);
    } else {
      setPhone('');
    }
  };

  const includedFeatures = [
    t(lang, 'Commandes et clients illimités'),
    t(lang, 'Ensembles multi-pièces, lots et employés'),
    t(lang, 'Factures avec logo & rappels WhatsApp'),
    ts(lang, 'subIncludedBackup'),
  ];

  const isAnnualSelected = selectedPlan === '1y';

  return (
    <section className="w-full space-y-6">
      {/* Status & Transparent Pricing Hero Banner */}
      <div
        className={`relative overflow-hidden rounded-3xl border p-6 sm:p-8 shadow-sm ${
          status.status === 'expired'
            ? 'border-[#5a2220] bg-gradient-to-br from-[#231010] via-[#1a0d0c] to-[#0f1512] text-white'
            : status.status === 'active'
              ? 'border-[#1d4536] bg-gradient-to-br from-[#0b2a20] via-[#0f1f19] to-[#0b120f] text-white'
              : 'border-[#1d2b24] bg-gradient-to-br from-[#0f1814] via-[#0c1411] to-[#17150e] text-white'
        }`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -end-20 w-72 h-72 rounded-full bg-[#d8b268]/12 blur-3xl"
        />
        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p
              className={`text-xs font-semibold uppercase tracking-[0.1em] ${
                status.status === 'expired'
                  ? 'text-[#f27c75]'
                  : status.status === 'active'
                    ? 'text-[#36c18b]'
                    : 'text-[#d8b268]'
              }`}
            >
              {status.status === 'expired'
                ? t(lang, 'Votre essai gratuit d’un mois est terminé.')
                : status.status === 'active'
                  ? t(lang, 'Abonnement')
                  : tsf(lang, 'subHeroRegTrial', { fee: formatMoney(REGISTRATION_FEE) })}
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold font-display tracking-tight text-white [text-wrap:balance]">
              {status.status === 'expired'
                ? t(lang, 'Essai gratuit terminé')
                : status.status === 'active'
                  ? `${t(lang, 'Actif jusqu’au')} ${formatISODate(status.activeUntil, lang)}`
                  : tsf(lang, 'subHeroTrialDays', {
                      days: status.daysLeft,
                      label:
                        status.daysLeft > 1
                          ? t(lang, 'jours restants')
                          : t(lang, 'jour restant'),
                    })}
            </h2>
            <p className="text-sm text-[#b2c2b9] leading-relaxed">
              {status.status === 'expired'
                ? t(
                    lang,
                    'Choisissez une formule pour continuer à ajouter ou modifier des commandes. Vos notes restent visibles et exportables.',
                  )
                : status.status === 'active'
                  ? `${status.plan ? t(lang, getSubscriptionPlan(status.plan).labelKey) : ''} · ${t(lang, 'Sans engagement · Annulation libre')}`
                  : tsf(lang, 'subHeroRegDesc', {
                      fee: formatMoney(REGISTRATION_FEE),
                      days: FREE_TRIAL_DAYS,
                      date: formatISODate(status.trialEndsAt, lang),
                    })}
            </p>
          </div>

          <div className="shrink-0 md:text-end space-y-0.5">
            <div className="text-xs font-semibold text-[#36c18b]">
              {tsf(lang, 'subAnnualBadge', { pct: savings.discountPercent })}
            </div>
            <div className="flex items-baseline md:justify-end gap-2.5">
              <span className="text-sm font-mono-num line-through text-[#8ca095] ltr-num">
                {formatMoney(savings.annualFullPrice)}
              </span>
              <span className="text-3xl sm:text-4xl font-semibold font-display tracking-tight text-white font-mono-num ltr-num">
                {formatMoney(savings.annualPrice)}
              </span>
            </div>
            <div className="flex flex-wrap items-baseline md:justify-end gap-x-1.5 gap-y-0.5 text-xs sm:text-sm text-[#b2c2b9]">
              <span>
                {ts(lang, 'subEquivPrefix')}{' '}
                <strong className="font-mono-num text-white ltr-num ms-0.5">
                  {formatMoney(savings.effectiveMonthlyPrice)}
                </strong>{' '}
                {ts(lang, 'perMonth')}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {ts(lang, 'subSavePrefix')}{' '}
                <strong className="font-mono-num text-[#d8b268] ltr-num ms-0.5">
                  {formatMoney(savings.savingsAmount)}
                </strong>
              </span>
            </div>
          </div>
        </div>

        {/* Clean visual progress track */}
        <div className="relative mt-6 h-1.5 w-full rounded-full bg-white/12 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              status.status === 'expired'
                ? 'bg-[#f27c75]'
                : status.status === 'active'
                  ? 'bg-[#36c18b]'
                  : 'bg-gradient-to-r from-[#2fae7c] to-[#d8b268]'
            }`}
            style={{ width: `${Math.max(8, progressRatio)}%` }}
          />
        </div>
      </div>

      {/* Main Checkout Grid */}
      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start"
      >
        {/* Left: Plans + Payment Methods + Dynamic Input */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-8">
          {/* Step 1: Plan Selector — 2 Clear Plans with Discount Math */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 sm:gap-3">
              <h3 className="text-lg sm:text-xl font-semibold font-display tracking-tight text-[#101613] dark:text-[#f1f4f2]">
                1. {t(lang, 'Choisissez votre formule')}
              </h3>
              <span className="text-xs text-[#5b665f] dark:text-[#a9b5ae] whitespace-nowrap">
                {tsf(lang, 'subRegShort', {
                  fee: formatMoney(REGISTRATION_FEE),
                  days: FREE_TRIAL_DAYS,
                })}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-stretch">
              {SUBSCRIPTION_PLANS.map((plan) => {
                const selected = plan.id === selectedPlan;
                const isAnnual = plan.id === '1y';

                return (
                  <button
                    key={plan.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setSelectedPlan(plan.id);
                      setError(null);
                    }}
                    className={`group relative text-start rounded-3xl border p-5 sm:p-6 transition-all duration-150 flex flex-col justify-between gap-5 cursor-pointer hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f5c46] dark:focus-visible:ring-[#d8b268] ${
                      selected
                        ? isAnnual
                          ? 'border-[#0f5c46] dark:border-[#d8b268] bg-gradient-to-br from-white via-[#f7fbf9] to-[#ebf4f0] dark:from-[#17241e] dark:via-[#131916] dark:to-[#1d1a12] ring-2 ring-[#0f5c46]/20 dark:ring-[#d8b268]/25 shadow-sm'
                          : 'border-[#0f5c46] dark:border-[#d8b268] bg-white dark:bg-[#17201b] ring-2 ring-[#0f5c46]/18 dark:ring-[#d8b268]/20 shadow-sm'
                        : 'border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] hover:border-[#bcc7bf] dark:hover:border-[#324039]'
                    }`}
                  >
                    <div className="space-y-3 w-full">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <span
                            className={`block text-[11px] font-semibold uppercase tracking-[0.07em] ${
                              isAnnual
                                ? 'text-[#0f5c46] dark:text-[#36c18b]'
                                : 'text-[#a87e34] dark:text-[#d8b268]'
                            }`}
                          >
                            {isAnnual
                              ? tsf(lang, 'subAnnualTag', { pct: savings.discountPercent })
                              : ts(lang, 'subMonthlyTag')}
                          </span>
                          <span className="block text-xl font-semibold font-display text-[#101613] dark:text-[#f1f4f2]">
                            {isAnnual ? ts(lang, 'subAnnualTitle') : ts(lang, 'subMonthlyTitle')}
                          </span>
                        </div>

                        <span
                          className={`mt-1 w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                            selected
                              ? 'bg-[#0f5c46] dark:bg-[#d8b268] text-white dark:text-[#0b0f0d]'
                              : 'border-2 border-[#c9d2cb] dark:border-[#324039] group-hover:border-[#0f5c46] dark:group-hover:border-[#d8b268]'
                          }`}
                          aria-hidden="true"
                        >
                          {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </span>
                      </div>

                      <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] leading-relaxed">
                        {isAnnual
                          ? ts(lang, 'subAnnualDesc')
                          : ts(lang, 'subMonthlyDesc')}
                      </p>
                    </div>

                    <div className="space-y-2 pt-4 border-t border-[#e8ede9] dark:border-[#1e2722] w-full">
                      {isAnnual ? (
                        <>
                          <div className="flex items-baseline gap-2.5 flex-wrap">
                            <span className="text-3xl font-bold font-mono-num text-[#101613] dark:text-[#f1f4f2] leading-none ltr-num">
                              {formatMoney(plan.price)}
                            </span>
                            <span className="text-sm font-mono-num line-through text-[#6c7770] dark:text-[#89988f] ltr-num">
                              {formatMoney(savings.annualFullPrice)}
                            </span>
                            <span className="text-xs font-semibold text-[#0f5c46] dark:text-[#36c18b]">
                              -{savings.discountPercent}%
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-[#0f5c46] dark:text-[#36c18b] font-mono-num ltr-num">
                              {ts(lang, 'subSavePrefix')} {formatMoney(savings.savingsAmount)}
                            </span>
                            <span className="text-[#5b665f] dark:text-[#a9b5ae] font-mono-num ltr-num">
                              {formatMoney(savings.effectiveMonthlyPrice)} {ts(lang, 'perMonth')}
                            </span>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="flex items-baseline gap-2">
                            <span className="text-3xl font-bold font-mono-num text-[#101613] dark:text-[#f1f4f2] leading-none ltr-num">
                              {formatMoney(plan.price)}
                            </span>
                            <span className="text-xs text-[#5b665f] dark:text-[#a9b5ae]">
                              {ts(lang, 'perMonth')}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-xs text-[#5b665f] dark:text-[#a9b5ae] font-mono-num">
                            <span>
                              {tsf(lang, 'subAnnualFullEquiv', {
                                amount: formatMoney(savings.annualFullPrice),
                              })}
                            </span>
                            <span className="ltr-num">
                              {plan.durationDays} {ts(lang, 'daysShort')}
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Payment Method Selector with Authentic Brand Icons */}
          <div className="space-y-4">
            <h3 className="text-lg sm:text-xl font-semibold font-display tracking-tight text-[#101613] dark:text-[#f1f4f2]">
              2. {t(lang, 'Moyen de paiement')}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {orderedMethods.map((method) => {
                const selected = method.id === selectedMethod;
                const mAccent = getMethodAccent(method.id);

                return (
                  <button
                    key={method.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setSelectedMethod(method.id);
                      setError(null);
                    }}
                    className={`group text-start rounded-2xl border p-4 transition-all duration-150 flex items-center gap-4 cursor-pointer hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f5c46] dark:focus-visible:ring-[#d8b268] ${
                      selected
                        ? mAccent.selectedCard
                        : 'border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] hover:border-[#bcc7bf] dark:hover:border-[#324039]'
                    }`}
                  >
                    <PaymentMethodBrandIcon
                      id={method.id}
                      className="w-14 h-14 shrink-0 rounded-[14px] shadow-sm transition-transform duration-150 group-hover:scale-105"
                    />
                    <div className="min-w-0 flex-1">
                      <span className="block text-sm sm:text-base font-bold text-[#101613] dark:text-[#f1f4f2] truncate">
                        {t(lang, method.labelKey)}
                      </span>
                      <span className="block text-xs text-[#5b665f] dark:text-[#a9b5ae] mt-0.5 truncate">
                        {t(lang, method.hintKey)}
                      </span>
                    </div>
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                        selected
                          ? mAccent.checkBg
                          : 'border-2 border-[#c9d2cb] dark:border-[#324039]'
                      }`}
                      aria-hidden="true"
                    >
                      {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Dynamic Payment Details Panel */}
            <div
              className={`rounded-3xl border p-5 transition-colors duration-200 ${accent.panelTint}`}
            >
              {activeMethodObj.requiresPhone ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Smartphone className={`w-4 h-4 shrink-0 ${accent.operatorColor}`} />
                      <span className={`text-sm font-bold ${accent.operatorColor} truncate`}>
                        {t(lang, activeMethodObj.labelKey)}
                      </span>
                    </div>
                    {isPhoneValid && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0f5c46] dark:text-[#36c18b] shrink-0">
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>OK</span>
                      </span>
                    )}
                  </div>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#4e5953] dark:text-[#a9b5ae]">
                      {t(lang, 'Numéro pour le paiement')} *
                    </span>
                    <div className="flex items-stretch rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#0d1310] overflow-hidden focus-within:ring-2 focus-within:ring-[#0f5c46]/30">
                      <span className="inline-flex items-center px-3.5 text-sm font-mono-num font-semibold text-[#5b665f] dark:text-[#a9b5ae] bg-[#ebefec] dark:bg-[#19221d] border-e border-[#dfe5e0] dark:border-[#2a3630] select-none ltr-num">
                        +237
                      </span>
                      <input
                        type="tel"
                        inputMode="tel"
                        value={phone}
                        onChange={(e) => {
                          setPhone(e.target.value);
                          if (error) setError(null);
                        }}
                        placeholder="6XX XX XX XX"
                        className="w-full min-h-[48px] px-3.5 py-2.5 bg-transparent text-[#101613] dark:text-[#f1f4f2] font-mono-num text-base tracking-wide focus:outline-none"
                      />
                    </div>
                  </label>
                  <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae]">
                    {t(lang, 'Vous recevrez une demande de confirmation sur ce numéro.')}
                  </p>
                </div>
              ) : selectedMethod === 'card' ? (
                <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                  <div className="w-full sm:w-64 shrink-0 rounded-2xl p-4 text-white bg-gradient-to-br from-[#1434CB] via-[#10299E] to-[#0B1B6B] shadow-md aspect-[1.65/1] flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <div className="w-9 h-6 rounded-md bg-gradient-to-br from-[#F7D774] to-[#C99B2E]" />
                      <span className="italic font-black text-lg tracking-tight text-white">
                        VISA
                      </span>
                    </div>
                    <div className="font-mono-num text-sm tracking-[0.18em] text-white/90 ltr-num">
                      •••• •••• •••• 4242
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-white/75">
                      <span>{t(lang, 'Aperçu de la carte')}</span>
                      <span className="font-mono-num ltr-num">12/28</span>
                    </div>
                  </div>
                  <div className="space-y-1.5 text-sm text-[#4e5953] dark:text-[#a9b5ae]">
                    <p className="font-bold text-[#101613] dark:text-[#f1f4f2]">
                      {t(lang, 'Carte bancaire')} · {t(lang, 'Visa ou Mastercard')}
                    </p>
                    <p className="text-xs leading-relaxed">
                      {t(
                        lang,
                        'Aucune donnée bancaire réelle n’est stockée en mode démonstration.',
                      )}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-white dark:bg-[#19221d] border border-[#cce3d8] dark:border-[#1f4f3c] text-[#0f5c46] dark:text-[#36c18b] flex items-center justify-center shrink-0">
                    <Wifi className="w-6 h-6 rotate-90" />
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-sm font-bold text-[#101613] dark:text-[#f1f4f2]">
                      Tap &amp; Pay
                    </p>
                    <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae]">
                      {t(lang, 'Approchez votre carte ou téléphone pour confirmer')}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-[#f2c4c2] dark:border-[#6e3030] bg-[#fdf2f2] dark:bg-[#2d1616] px-4 py-3 text-sm font-medium text-[#b92b27] dark:text-[#f27c75]"
              >
                {error}
              </div>
            )}

            {/* Direct Deposit Fallback Numbers */}
            <div className="rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 sm:p-6 space-y-4 shadow-xs">
              <div className="space-y-1">
                <h4 className="text-sm sm:text-base font-semibold font-display text-[#101613] dark:text-[#f1f4f2]">
                  {t(lang, 'Dépôt direct (validation par l’administrateur)')}
                </h4>
                <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] leading-relaxed">
                  {t(
                    lang,
                    'En cas d’échec du paiement automatique, envoyez le montant sur l’un des numéros ci-dessous puis soumettez votre demande.',
                  )}
                </p>
              </div>

              <div className="grid grid-cols-1 2xl:grid-cols-2 gap-3">
                {/* MTN Mobile Money Deposit Card */}
                <div className="rounded-2xl border border-[#f0d878] dark:border-[#635312] bg-[#fffdf0] dark:bg-[#201c0b] p-3.5 sm:p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <PaymentMethodBrandIcon
                      id="mtn_momo"
                      className="w-10 h-10 sm:w-11 sm:h-11 shrink-0 rounded-xl shadow-xs"
                    />
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#8c6b00] dark:text-[#ffd84d]">
                        MTN MoMo
                      </p>
                      <p className="text-sm sm:text-base font-bold font-mono-num text-[#101613] dark:text-[#f1f4f2] ltr-num whitespace-nowrap">
                        {formatPhoneDisplay(paymentSettings.mtnNumber)}
                      </p>
                      <p className="text-xs font-medium text-[#5b665f] dark:text-[#a9b5ae]">
                        {paymentSettings.mtnName}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyNumber('mtn', paymentSettings.mtnNumber)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FFCC00] hover:bg-[#e6b800] text-[#0A192F] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                  >
                    {copiedKey === 'mtn' ? (
                      <>
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>{t(lang, 'Copié')}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>{t(lang, 'Copier')}</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Orange Money Deposit Card */}
                <div className="rounded-2xl border border-[#ffd0a6] dark:border-[#633c18] bg-[#fff8f1] dark:bg-[#1f1610] p-3.5 sm:p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <PaymentMethodBrandIcon
                      id="orange_money"
                      className="w-10 h-10 sm:w-11 sm:h-11 shrink-0 rounded-xl shadow-xs"
                    />
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#c45500] dark:text-[#ffaa5c]">
                        Orange Money
                      </p>
                      <p className="text-sm sm:text-base font-bold font-mono-num text-[#101613] dark:text-[#f1f4f2] ltr-num whitespace-nowrap">
                        {formatPhoneDisplay(paymentSettings.orangeNumber)}
                      </p>
                      <p className="text-xs font-medium text-[#5b665f] dark:text-[#a9b5ae]">
                        {paymentSettings.orangeName}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyNumber('orange', paymentSettings.orangeNumber)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#E86C00] hover:bg-[#cf5f00] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                  >
                    {copiedKey === 'orange' ? (
                      <>
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>{t(lang, 'Copié')}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>{t(lang, 'Copier')}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {(paymentSettings.note || paymentSettings.whatsappNumber) && (
                <div className="pt-2.5 border-t border-[#e8ede9] dark:border-[#1e2722] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#5b665f] dark:text-[#a9b5ae]">
                  {paymentSettings.note && <p>{paymentSettings.note}</p>}
                  {paymentSettings.whatsappNumber && (() => {
                    const waUrl = buildWhatsAppUrl(
                      paymentSettings.whatsappNumber,
                      `Bonjour, j’ai effectué un dépôt pour mon abonnement Cahier du tailleur (${t(lang, activePlanObj.labelKey)} - ${formatMoney(activePlanObj.price)}).`,
                    );
                    return waUrl ? (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-semibold text-[#0f5c46] dark:text-[#36c18b] hover:underline shrink-0"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>WhatsApp · {formatPhoneDisplay(paymentSettings.whatsappNumber)}</span>
                      </a>
                    ) : null;
                  })()}
                </div>
              )}

              {onVerifySms && (
                <div className="pt-4 mt-2 border-t border-[#e8ede9] dark:border-[#1e2722] space-y-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <h5 className="text-sm font-semibold font-display text-[#101613] dark:text-[#f1f4f2] flex items-start gap-2">
                        <MessageSquareText className="w-4 h-4 mt-0.5 shrink-0 text-[#0f5c46] dark:text-[#36c18b]" />
                        <span>{ts(lang, 'subSmsAutoTitle')}</span>
                      </h5>
                      <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae]">
                        {ts(lang, 'subSmsAutoDesc')}
                      </p>
                    </div>
                    {isAndroidNative && (
                      <button
                        type="button"
                        onClick={() => void handleDetectNativeSms()}
                        disabled={detectingSms || verifyingSms}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#0f5c46]/30 dark:border-[#36c18b]/40 bg-[#ebf4f0] dark:bg-[#10241c] text-[#0f5c46] dark:text-[#36c18b] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#dcece4] dark:hover:bg-[#163126] disabled:opacity-60 cursor-pointer shrink-0"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>
                          {detectingSms ? ts(lang, 'subReading') : ts(lang, 'subDetectSmsBtn')}
                        </span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1 sm:col-span-2">
                      <span className="text-xs font-medium text-[#4e5953] dark:text-[#a9b5ae]">
                        {ts(lang, 'subSmsMsgLabel')}
                      </span>
                      <textarea
                        rows={3}
                        value={smsText}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSmsText(val);
                          setSmsFeedback(null);
                          const p = parseMobileMoneySms(val);
                          if (p.transactionId) setTxCode(p.transactionId);
                          if (p.provider === 'mtn_momo' || p.provider === 'orange_money') {
                            setSelectedMethod(p.provider);
                          }
                          const matched = p.amount ? matchPlanByAmount(p.amount) : null;
                          if (matched === '1m' || matched === '1y') {
                            setSelectedPlan(matched);
                          }
                        }}
                        placeholder="MTN / Orange SMS — ID: MP261224.1234.A56789"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-xs sm:text-sm text-[#101613] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#0f5c46]/30 resize-none"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-[#4e5953] dark:text-[#a9b5ae]">
                        {ts(lang, 'subTxCodeLabel')}
                      </span>
                      <input
                        type="text"
                        value={txCode}
                        onChange={(e) => {
                          setTxCode(e.target.value);
                          setSmsFeedback(null);
                        }}
                        placeholder="MP261224.1234.A56789"
                        className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] font-mono-num text-xs sm:text-sm text-[#101613] dark:text-[#f1f4f2] uppercase tracking-wide focus:outline-none focus:ring-2 focus:ring-[#0f5c46]/30"
                      />
                    </label>

                    <div className="flex items-end">
                      <button
                        type="button"
                        onClick={() => void handleVerifySms()}
                        disabled={verifyingSms || detectingSms}
                        className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#36c18b] dark:hover:bg-[#2da878] text-white dark:text-[#0b0f0d] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer transition-colors"
                      >
                        <Check className="w-4 h-4 stroke-[2.5]" />
                        <span>
                          {verifyingSms ? ts(lang, 'verifying') : ts(lang, 'subVerifyActivateBtn')}
                        </span>
                      </button>
                    </div>
                  </div>

                  {parsedSms && (parsedSms.provider !== 'unknown' || parsedSms.amount || parsedSms.transactionId) && (
                    <div className="rounded-xl border border-[#cce3d8] dark:border-[#1f4f3c] bg-[#f2f8f5] dark:bg-[#10241c] px-3.5 py-2.5 text-xs flex flex-wrap items-center gap-x-3 gap-y-1 text-[#17362a] dark:text-[#c7e6d8]">
                      <span>
                        {ts(lang, 'subOperator')}{' '}
                        <strong>
                          {parsedSms.provider === 'orange_money'
                            ? 'Orange Money'
                            : parsedSms.provider === 'mtn_momo'
                              ? 'MTN MoMo'
                              : '—'}
                        </strong>
                      </span>
                      {parsedSms.amount !== null && (
                        <span className="font-mono-num ltr-num">
                          {ts(lang, 'subSmsAmountLabel')} <strong>{formatMoney(parsedSms.amount)}</strong>
                        </span>
                      )}
                      {parsedSms.transactionId && (
                        <span className="font-mono-num ltr-num">
                          {ts(lang, 'subSmsCodeLabel')} <strong>{parsedSms.transactionId}</strong>
                        </span>
                      )}
                      {detectedPlan && (
                        <span className="font-semibold text-[#0f5c46] dark:text-[#36c18b]">
                          {ts(lang, 'subSmsPlanLabel')} {t(lang, getSubscriptionPlan(detectedPlan).labelKey)}
                        </span>
                      )}
                    </div>
                  )}

                  {smsFeedback && (
                    <div
                      role="status"
                      className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                        smsFeedback.status === 'confirmed_auto'
                          ? 'border-[#b9e2ce] dark:border-[#1f4f3c] bg-[#ebf7f1] dark:bg-[#10241c] text-[#0f5c46] dark:text-[#36c18b]'
                          : smsFeedback.status === 'pending'
                            ? 'border-[#edd7a3] dark:border-[#5f4a19] bg-[#fff9ec] dark:bg-[#241d0e] text-[#8d6312] dark:text-[#f0c76e]'
                            : 'border-[#f2c4c2] dark:border-[#6e3030] bg-[#fdf2f2] dark:bg-[#2d1616] text-[#b92b27] dark:text-[#f27c75]'
                      }`}
                    >
                      {smsFeedback.message}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Live Summary & Primary Action */}
        <aside className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-24 space-y-4">
          <div className="rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-6 space-y-5 shadow-xs">
            <h3 className="text-base font-semibold font-display text-[#101613] dark:text-[#f1f4f2]">
              {t(lang, 'Résumé de la commande')}
            </h3>

            <div className="flex items-center gap-3 pb-4 border-b border-[#e8ede9] dark:border-[#1e2722]">
              <PaymentMethodBrandIcon
                id={selectedMethod}
                className="w-11 h-11 shrink-0 rounded-xl shadow-sm"
              />
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#101613] dark:text-[#f1f4f2] truncate">
                  {isAnnualSelected ? ts(lang, 'subSummaryAnnual') : ts(lang, 'subSummaryMonthly')}
                </p>
                <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] truncate">
                  {t(lang, activeMethodObj.labelKey)}
                </p>
              </div>
            </div>

            <dl className="space-y-3 text-sm">
              {isAnnualSelected && (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#5b665f] dark:text-[#a9b5ae]">
                      {ts(lang, 'subNormalRate')}
                    </dt>
                    <dd className="font-mono-num line-through text-[#6c7770] dark:text-[#89988f] ltr-num">
                      {formatMoney(savings.annualFullPrice)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="font-medium text-[#0f5c46] dark:text-[#36c18b]">
                      {tsf(lang, 'subAnnualDiscount', { pct: savings.discountPercent })}
                    </dt>
                    <dd className="font-mono-num font-semibold text-[#0f5c46] dark:text-[#36c18b] ltr-num">
                      -{formatMoney(savings.savingsAmount)}
                    </dd>
                  </div>
                </>
              )}
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#5b665f] dark:text-[#a9b5ae]">
                  {t(lang, 'Durée ajoutée')}
                </dt>
                <dd className="font-mono-num font-semibold text-[#101613] dark:text-[#f1f4f2] ltr-num">
                  +{activePlanObj.durationDays} {ts(lang, 'daysShort')}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#5b665f] dark:text-[#a9b5ae] inline-flex items-center gap-1.5">
                  <CalendarCheck2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{t(lang, 'Nouvelle échéance')}</span>
                </dt>
                <dd className="font-mono-num font-semibold text-[#101613] dark:text-[#f1f4f2] text-end">
                  {formatISODate(projectedExpiry.periodEnd, lang)}
                </dd>
              </div>
              <div className="pt-3 border-t border-[#e8ede9] dark:border-[#1e2722] flex items-baseline justify-between gap-2">
                <dt className="font-semibold text-[#101613] dark:text-[#f1f4f2]">
                  {t(lang, 'Total à payer')}
                </dt>
                <dd className="text-2xl font-bold font-mono-num text-[#101613] dark:text-[#f1f4f2] ltr-num">
                  {formatMoney(activePlanObj.price)}
                </dd>
              </div>
              {isAnnualSelected && (
                <p className="text-xs font-medium text-[#0f5c46] dark:text-[#36c18b]">
                  {tsf(lang, 'subAnnualNote', {
                    eff: formatMoney(savings.effectiveMonthlyPrice),
                    reg: formatMoney(savings.monthlyPrice),
                  })}
                </p>
              )}
            </dl>

            <button
              type="submit"
              disabled={paying}
              className={`w-full min-h-[52px] px-3.5 py-3 rounded-xl text-[13px] sm:text-sm font-bold leading-snug transition-all duration-150 disabled:opacity-60 cursor-pointer flex items-center justify-center flex-wrap gap-x-2 gap-y-0.5 text-center ${accent.ctaBtn}`}
            >
              <Lock className="w-4 h-4 shrink-0" />
              <span>{t(lang, 'Demander l’activation')}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num ltr-num whitespace-nowrap">
                {formatMoney(activePlanObj.price)}
              </span>
            </button>

            <div className="pt-3 border-t border-[#e8ede9] dark:border-[#1e2722] space-y-2.5">
              <p className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                {t(lang, 'Inclus dans toutes les formules')}
              </p>
              <ul className="space-y-2 text-xs text-[#5b665f] dark:text-[#a9b5ae]">
                {includedFeatures.map((feat) => (
                  <li key={feat} className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#0f5c46] dark:text-[#36c18b] stroke-[2.5]" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <p className="pt-2 text-[11px] leading-relaxed text-[#6c7770] dark:text-[#89988f] flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#a87e34] dark:text-[#d8b268]" />
              <span>
                {tsf(lang, 'subFooterReg', { fee: formatMoney(REGISTRATION_FEE) })}{' '}
                {t(
                  lang,
                  'Validation manuelle par l’administrateur après vérification du dépôt.',
                )}
              </span>
            </p>
          </div>
        </aside>
      </form>

      {/* Payment History Ledger */}
      <div className="rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 sm:p-6 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base sm:text-lg font-semibold font-display text-[#101613] dark:text-[#f1f4f2]">
            {t(lang, 'Historique des paiements')}
          </h3>
          <span className="text-xs text-[#5b665f] dark:text-[#a9b5ae] font-mono-num">
            {FREE_TRIAL_DAYS} {ts(lang, 'daysShort')} · {t(lang, 'Essai gratuit')}
          </span>
        </div>

        {history.length === 0 ? (
          <p className="text-sm text-[#5b665f] dark:text-[#a9b5ae] py-2">
            {t(lang, 'Aucun paiement enregistré.')}
          </p>
        ) : (
          <div className="divide-y divide-[#e8ede9] dark:divide-[#1e2722]">
            {history.map((item) => {
              const isPending = item.status === 'pending';
              const isRejected = item.status === 'rejected';
              return (
                <div
                  key={item.id}
                  className="py-3.5 flex items-center justify-between gap-3 text-sm"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <PaymentMethodBrandIcon
                      id={item.method}
                      className="w-10 h-10 shrink-0 rounded-xl"
                    />
                    <div className="min-w-0">
                      <p className="font-semibold text-[#101613] dark:text-[#f1f4f2] truncate">
                        {t(lang, getSubscriptionPlan(item.plan).labelKey)} ·{' '}
                        {getPaymentMethodLabel(lang, item.method)}
                      </p>
                      <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            isPending
                              ? 'text-[#9e6e1d] dark:text-[#d8b268]'
                              : isRejected
                                ? 'text-[#b92b27] dark:text-[#f27c75]'
                                : 'text-[#0f5c46] dark:text-[#36c18b]'
                          }`}
                        >
                          {isPending ? (
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                          ) : isRejected ? (
                            <XCircle className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <Check className="w-3.5 h-3.5 shrink-0 stroke-[2.5]" />
                          )}
                          <span>
                            {isPending
                              ? t(lang, 'En attente de validation')
                              : isRejected
                                ? t(lang, 'Refusé')
                                : item.status === 'confirmed_auto'
                                  ? ts(lang, 'subAutoActivated')
                                  : t(lang, 'Activé')}
                          </span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num ltr-num">{item.reference}</span>
                        {item.providerTxId && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num ltr-num">{item.providerTxId}</span>
                          </>
                        )}
                        {item.phone && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num ltr-num">{item.phone}</span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`font-mono-num font-bold ltr-num shrink-0 ${
                      isPending
                        ? 'text-[#9e6e1d] dark:text-[#d8b268]'
                        : isRejected
                          ? 'text-[#6c7770] line-through'
                          : 'text-[#0f5c46] dark:text-[#36c18b]'
                    }`}
                  >
                    {formatMoney(item.amount)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
