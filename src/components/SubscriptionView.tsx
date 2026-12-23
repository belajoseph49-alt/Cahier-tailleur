import React, { useMemo, useState } from 'react';
import {
  CalendarCheck2,
  Check,
  Clock,
  Copy,
  Lock,
  MessageCircle,
  ShieldCheck,
  Smartphone,
  Wifi,
  XCircle,
} from 'lucide-react';
import {
  DEFAULT_PAYMENT_SETTINGS,
  FREE_TRIAL_DAYS,
  PAYMENT_METHODS,
  SUBSCRIPTION_PLANS,
  buildWhatsAppUrl,
  calculateSubscriptionExpiry,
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
          'border-[#0b6fa8] dark:border-[#7cc9f2] bg-[#eef7fd] dark:bg-[#173549] ring-2 ring-[#0b6fa8]/20 shadow-sm',
        checkBg: 'bg-[#0b6fa8] dark:bg-[#7cc9f2] text-white dark:text-[#08202f]',
        ctaBtn:
          'bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:hover:bg-[#5eb9ec] text-white dark:text-[#08202f] shadow-md shadow-[#0b6fa8]/20',
        focusRing: 'focus:border-[#0b6fa8] focus:ring-[#0b6fa8]/25',
        panelTint:
          'bg-[#f3f9fd] dark:bg-[#102535] border-[#c4dced] dark:border-[#244a63]',
        operatorColor: 'text-[#0b6fa8] dark:text-[#7cc9f2]',
      };
  }
}

function getOrderedPaymentMethods() {
  // Prioritize the most familiar West/Central African mobile wallets first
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
}: SubscriptionViewProps) {
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlanId>('6m');
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethodId>('orange_money');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'mtn' | 'orange' | null>(null);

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
    t(lang, 'Mode hors ligne et synchro auto'),
  ];

  return (
    <section className="max-w-6xl mx-auto space-y-8">
      {/* Status Hero Banner */}
      <div
        className={`relative overflow-hidden rounded-3xl border p-6 sm:p-7 ${
          status.status === 'expired'
            ? 'border-[#f1c4c1] dark:border-[#6e3030] bg-gradient-to-br from-[#fff5f5] via-[#fef3f2] to-[#fde8e7] dark:from-[#2d1a1a] dark:via-[#261616] dark:to-[#1e1212]'
            : status.status === 'active'
              ? 'border-[#b7e4c7] dark:border-[#245940] bg-gradient-to-br from-[#f4fcf7] via-[#edf9f1] to-[#e4f5ea] dark:from-[#122e22] dark:via-[#0f261c] dark:to-[#0c1f17]'
              : 'border-[#c4dced] dark:border-[#274b63] bg-gradient-to-br from-[#ffffff] via-[#f2f8fc] to-[#e5f2fa] dark:from-[#132b3b] dark:via-[#102534] dark:to-[#0d1f2d]'
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-semibold tracking-wide text-[#4b677d] dark:text-[#9dbdd2]">
              {status.status === 'expired'
                ? t(lang, 'Votre essai gratuit de 7 jours est terminé.')
                : status.status === 'active'
                  ? t(lang, 'Abonnement')
                  : t(lang, '7 jours gratuits')}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-[#0f2d42] dark:text-[#e6f4fc] [text-wrap:balance]">
              {status.status === 'expired'
                ? t(lang, 'Essai gratuit terminé')
                : status.status === 'active'
                  ? `${t(lang, 'Actif jusqu’au')} ${formatISODate(status.activeUntil, lang)}`
                  : `${status.daysLeft} ${
                      status.daysLeft > 1 ? t(lang, 'jours restants') : t(lang, 'jour restant')
                    }`}
            </h2>
            <p className="text-sm text-[#355269] dark:text-[#b6d0e2] leading-relaxed">
              {status.status === 'expired'
                ? t(
                    lang,
                    'Choisissez une formule pour continuer à ajouter ou modifier des commandes. Vos notes restent visibles et exportables.',
                  )
                : status.status === 'active'
                  ? `${status.plan ? t(lang, getSubscriptionPlan(status.plan).labelKey) : ''} · ${t(lang, 'Sans engagement · Annulation libre')}`
                  : `${t(lang, 'Essai gratuit')} · ${formatISODate(status.trialEndsAt, lang)} · ${t(lang, 'Sans engagement · Annulation libre')}`}
            </p>
          </div>

          <div className="shrink-0 md:text-end">
            <div className="text-3xl sm:text-4xl font-bold font-display tracking-tight text-[#0f2d42] dark:text-[#e6f4fc] font-mono-num">
              <span className="ltr-num">1 000 F</span>
            </div>
            <div className="text-xs sm:text-sm text-[#4b677d] dark:text-[#9dbdd2] mt-0.5">
              {t(lang, 'par mois')} · {t(lang, '7 jours gratuits')}
            </div>
          </div>
        </div>

        {/* Clean visual progress track */}
        <div className="mt-5 h-1.5 w-full rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              status.status === 'expired'
                ? 'bg-[#d92d20] dark:bg-[#f97066]'
                : status.status === 'active'
                  ? 'bg-[#067647] dark:bg-[#6ce9a6]'
                  : 'bg-[#0b6fa8] dark:bg-[#7cc9f2]'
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
          {/* Step 1: Plan Selector */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 sm:gap-3">
              <h3 className="text-lg sm:text-xl font-bold font-display tracking-tight text-[#0f2d42] dark:text-[#e6f4fc]">
                1. {t(lang, 'Choisissez votre formule')}
              </h3>
              <span className="text-xs text-[#4b677d] dark:text-[#9dbdd2] whitespace-nowrap">
                {t(lang, 'Sans engagement · Annulation libre')}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-stretch">
              {SUBSCRIPTION_PLANS.map((plan) => {
                const selected = plan.id === selectedPlan;
                const kicker =
                  plan.id === '6m'
                    ? t(lang, 'Populaire')
                    : plan.id === '1y'
                      ? t(lang, 'Meilleur choix')
                      : null;

                return (
                  <button
                    key={plan.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setSelectedPlan(plan.id);
                      setError(null);
                    }}
                    className={`group relative text-start rounded-2xl border p-5 transition-all duration-150 flex flex-col justify-between gap-5 cursor-pointer hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b6fa8] ${
                      selected
                        ? 'border-[#0b6fa8] dark:border-[#7cc9f2] bg-white dark:bg-[#163449] ring-2 ring-[#0b6fa8]/20 shadow-md shadow-[#0b6fa8]/10'
                        : 'border-[#d6e4ee] dark:border-[#24445a] bg-white/90 dark:bg-[#132b3b] hover:border-[#0b6fa8]/55 dark:hover:border-[#7cc9f2]/55'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 w-full">
                      <div className="space-y-1">
                        {kicker ? (
                          <span
                            className={`block text-[11px] font-semibold tracking-wide ${
                              plan.id === '1y'
                                ? 'text-[#067647] dark:text-[#6ce9a6]'
                                : 'text-[#0b6fa8] dark:text-[#7cc9f2]'
                            }`}
                          >
                            {kicker}
                          </span>
                        ) : (
                          <span className="block text-[11px] font-medium text-transparent select-none" aria-hidden="true">
                            ·
                          </span>
                        )}
                        <span className="block text-lg font-bold font-display text-[#0f2d42] dark:text-[#e6f4fc]">
                          {t(lang, plan.labelKey)}
                        </span>
                      </div>

                      <span
                        className={`mt-1 w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                          selected
                            ? 'bg-[#0b6fa8] dark:bg-[#7cc9f2] text-white dark:text-[#08202f]'
                            : 'border-2 border-[#c2d4e2] dark:border-[#345973] group-hover:border-[#0b6fa8]/60'
                        }`}
                        aria-hidden="true"
                      >
                        {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </span>
                    </div>

                    <div className="space-y-1.5 pt-2 border-t border-[#e8f1f7] dark:border-[#1f3d52]">
                      <span className="block text-2xl sm:text-3xl font-bold font-mono-num text-[#0f2d42] dark:text-[#e6f4fc] leading-none">
                        <span className="ltr-num">{formatMoney(plan.price)}</span>
                      </span>
                      <span className="block text-xs text-[#4b677d] dark:text-[#9dbdd2] font-mono-num">
                        <span className="ltr-num">1 000 F</span> {t(lang, 'par mois')} ·{' '}
                        <span className="ltr-num">{plan.durationDays} j</span>
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Payment Method Selector with Authentic Brand Icons */}
          <div className="space-y-4">
            <h3 className="text-lg sm:text-xl font-bold font-display tracking-tight text-[#0f2d42] dark:text-[#e6f4fc]">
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
                    className={`group text-start rounded-2xl border p-4 transition-all duration-150 flex items-center gap-4 cursor-pointer hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b6fa8] ${
                      selected
                        ? mAccent.selectedCard
                        : 'border-[#d6e4ee] dark:border-[#24445a] bg-white dark:bg-[#132b3b] hover:border-[#0b6fa8]/45 dark:hover:border-[#7cc9f2]/45'
                    }`}
                  >
                    <PaymentMethodBrandIcon
                      id={method.id}
                      className="w-14 h-14 shrink-0 rounded-[14px] shadow-sm transition-transform duration-150 group-hover:scale-105"
                    />
                    <div className="min-w-0 flex-1">
                      <span className="block text-sm sm:text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc] truncate">
                        {t(lang, method.labelKey)}
                      </span>
                      <span className="block text-xs text-[#4b677d] dark:text-[#9dbdd2] mt-0.5 truncate">
                        {t(lang, method.hintKey)}
                      </span>
                    </div>
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                        selected
                          ? mAccent.checkBg
                          : 'border-2 border-[#c2d4e2] dark:border-[#345973]'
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
              className={`rounded-2xl border p-5 transition-colors duration-200 ${accent.panelTint}`}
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
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#067647] dark:text-[#6ce9a6] shrink-0">
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>OK</span>
                      </span>
                    )}
                  </div>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#355269] dark:text-[#b6d0e2]">
                      {t(lang, 'Numéro pour le paiement')} *
                    </span>
                    <div className="flex items-stretch rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] overflow-hidden focus-within:ring-2 focus-within:ring-[#0b6fa8]/30">
                      <span className="inline-flex items-center px-3.5 text-sm font-mono-num font-semibold text-[#4b677d] dark:text-[#9dbdd2] bg-[#f4f8fb] dark:bg-[#163042] border-e border-[#d9e6f0] dark:border-[#24445a] select-none ltr-num">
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
                        className="w-full min-h-[48px] px-3.5 py-2.5 bg-transparent text-[#0f2d42] dark:text-[#e6f4fc] font-mono-num text-base tracking-wide focus:outline-none"
                      />
                    </div>
                  </label>
                  <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2]">
                    {t(lang, 'Vous recevrez une demande de confirmation sur ce numéro.')}
                  </p>
                </div>
              ) : selectedMethod === 'card' ? (
                <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                  {/* Sleek Visa Card Preview */}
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
                  <div className="space-y-1.5 text-sm text-[#355269] dark:text-[#b6d0e2]">
                    <p className="font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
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
                  <div className="w-12 h-12 rounded-2xl bg-[#0b6fa8]/12 dark:bg-[#7cc9f2]/15 text-[#0b6fa8] dark:text-[#7cc9f2] flex items-center justify-center shrink-0">
                    <Wifi className="w-6 h-6 rotate-90" />
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-sm font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
                      Tap & Pay
                    </p>
                    <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2]">
                      {t(lang, 'Approchez votre carte ou téléphone pour confirmer')}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-[#f5c2c0] dark:border-[#7a2a2a] bg-[#fef3f2] dark:bg-[#3a1a1a] px-4 py-3 text-sm font-medium text-[#b42318] dark:text-[#ffb4ab]"
              >
                {error}
              </div>
            )}

            {/* Direct Deposit Fallback Numbers (Admin-editable) */}
            <div className="rounded-2xl border border-[#d6e4ee] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-5 space-y-4">
              <div className="space-y-1">
                <h4 className="text-sm sm:text-base font-bold font-display text-[#0f2d42] dark:text-[#e6f4fc]">
                  {t(lang, 'Dépôt direct (validation par l’administrateur)')}
                </h4>
                <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] leading-relaxed">
                  {t(
                    lang,
                    'En cas d’échec du paiement automatique, envoyez le montant sur l’un des numéros ci-dessous puis soumettez votre demande.',
                  )}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* MTN Mobile Money Deposit Card */}
                <div className="rounded-2xl border border-[#f0d878] dark:border-[#635312] bg-[#fffdf0] dark:bg-[#201c0b] p-3.5 sm:p-4 flex items-center justify-between gap-2.5 sm:gap-3">
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <PaymentMethodBrandIcon
                      id="mtn_momo"
                      className="w-10 h-10 sm:w-11 sm:h-11 shrink-0 rounded-xl shadow-xs"
                    />
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#8c6b00] dark:text-[#ffd84d]">
                        MTN MoMo
                      </p>
                      <p className="text-sm sm:text-base font-bold font-mono-num text-[#0f2d42] dark:text-[#e6f4fc] ltr-num whitespace-nowrap">
                        {formatPhoneDisplay(paymentSettings.mtnNumber)}
                      </p>
                      <p className="text-xs font-medium text-[#4b677d] dark:text-[#b6d0e2] truncate">
                        {paymentSettings.mtnName}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyNumber('mtn', paymentSettings.mtnNumber)}
                    className="min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#FFCC00] hover:bg-[#e6b800] text-[#0A192F] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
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
                <div className="rounded-2xl border border-[#ffd0a6] dark:border-[#633c18] bg-[#fff8f1] dark:bg-[#1f1610] p-3.5 sm:p-4 flex items-center justify-between gap-2.5 sm:gap-3">
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <PaymentMethodBrandIcon
                      id="orange_money"
                      className="w-10 h-10 sm:w-11 sm:h-11 shrink-0 rounded-xl shadow-xs"
                    />
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#c45500] dark:text-[#ffaa5c]">
                        Orange Money
                      </p>
                      <p className="text-sm sm:text-base font-bold font-mono-num text-[#0f2d42] dark:text-[#e6f4fc] ltr-num whitespace-nowrap">
                        {formatPhoneDisplay(paymentSettings.orangeNumber)}
                      </p>
                      <p className="text-xs font-medium text-[#4b677d] dark:text-[#b6d0e2] truncate">
                        {paymentSettings.orangeName}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyNumber('orange', paymentSettings.orangeNumber)}
                    className="min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#E86C00] hover:bg-[#cf5f00] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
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
                <div className="pt-2 border-t border-[#e8f1f7] dark:border-[#1f3d52] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#4b677d] dark:text-[#9dbdd2]">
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
                        className="inline-flex items-center gap-1.5 font-semibold text-[#067647] dark:text-[#6ce9a6] hover:underline shrink-0"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>WhatsApp · {formatPhoneDisplay(paymentSettings.whatsappNumber)}</span>
                      </a>
                    ) : null;
                  })()}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Live Summary & Primary Action */}
        <aside className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-24 space-y-4">
          <div className="rounded-3xl border border-[#d6e4ee] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-6 space-y-5 shadow-sm">
            <h3 className="text-base font-bold font-display text-[#0f2d42] dark:text-[#e6f4fc]">
              {t(lang, 'Résumé de la commande')}
            </h3>

            {/* Selected plan + payment method preview */}
            <div className="flex items-center gap-3 pb-4 border-b border-[#e8f1f7] dark:border-[#1f3d52]">
              <PaymentMethodBrandIcon
                id={selectedMethod}
                className="w-11 h-11 shrink-0 rounded-xl shadow-sm"
              />
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#0f2d42] dark:text-[#e6f4fc] truncate">
                  {t(lang, activePlanObj.labelKey)}
                </p>
                <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] truncate">
                  {t(lang, activeMethodObj.labelKey)}
                </p>
              </div>
            </div>

            {/* Key numbers */}
            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#4b677d] dark:text-[#9dbdd2]">
                  {t(lang, 'Durée ajoutée')}
                </dt>
                <dd className="font-mono-num font-semibold text-[#0f2d42] dark:text-[#e6f4fc] ltr-num">
                  +{activePlanObj.durationDays} j
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#4b677d] dark:text-[#9dbdd2] inline-flex items-center gap-1.5">
                  <CalendarCheck2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{t(lang, 'Nouvelle échéance')}</span>
                </dt>
                <dd className="font-mono-num font-semibold text-[#0f2d42] dark:text-[#e6f4fc] text-end">
                  {formatISODate(projectedExpiry.periodEnd, lang)}
                </dd>
              </div>
              <div className="pt-3 border-t border-[#e8f1f7] dark:border-[#1f3d52] flex items-baseline justify-between gap-2">
                <dt className="font-semibold text-[#0f2d42] dark:text-[#e6f4fc]">
                  {t(lang, 'Total à payer')}
                </dt>
                <dd className="text-2xl font-bold font-mono-num text-[#0f2d42] dark:text-[#e6f4fc] ltr-num">
                  {formatMoney(activePlanObj.price)}
                </dd>
              </div>
            </dl>

            <button
              type="submit"
              disabled={paying}
              className={`w-full min-h-[52px] px-3.5 py-3 rounded-2xl text-[13px] sm:text-sm font-bold leading-snug transition-all duration-150 disabled:opacity-60 cursor-pointer flex items-center justify-center flex-wrap gap-x-2 gap-y-0.5 text-center ${accent.ctaBtn}`}
            >
              <Lock className="w-4 h-4 shrink-0" />
              <span>{t(lang, 'Demander l’activation')}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num ltr-num whitespace-nowrap">
                {formatMoney(activePlanObj.price)}
              </span>
            </button>

            <div className="pt-3 border-t border-[#e8f1f7] dark:border-[#1f3d52] space-y-2.5">
              <p className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
                {t(lang, 'Inclus dans toutes les formules')}
              </p>
              <ul className="space-y-2 text-xs text-[#4b677d] dark:text-[#9dbdd2]">
                {includedFeatures.map((feat) => (
                  <li key={feat} className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#067647] dark:text-[#6ce9a6] stroke-[2.5]" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <p className="pt-2 text-[11px] leading-relaxed text-[#5c768b] dark:text-[#89abc2] flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#0b6fa8] dark:text-[#7cc9f2]" />
              <span>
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
      <div className="rounded-3xl border border-[#d6e4ee] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base sm:text-lg font-bold font-display text-[#0f2d42] dark:text-[#e6f4fc]">
            {t(lang, 'Historique des paiements')}
          </h3>
          <span className="text-xs text-[#4b677d] dark:text-[#9dbdd2] font-mono-num">
            {FREE_TRIAL_DAYS} j · {t(lang, 'Essai gratuit')}
          </span>
        </div>

        {history.length === 0 ? (
          <p className="text-sm text-[#4b677d] dark:text-[#9dbdd2] py-2">
            {t(lang, 'Aucun paiement enregistré.')}
          </p>
        ) : (
          <div className="divide-y divide-[#e8f1f7] dark:divide-[#1f3d52]">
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
                      <p className="font-semibold text-[#0f2d42] dark:text-[#e6f4fc] truncate">
                        {t(lang, getSubscriptionPlan(item.plan).labelKey)} ·{' '}
                        {getPaymentMethodLabel(lang, item.method)}
                      </p>
                      <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            isPending
                              ? 'text-[#b54708] dark:text-[#fec84b]'
                              : isRejected
                                ? 'text-[#b42318] dark:text-[#f97066]'
                                : 'text-[#067647] dark:text-[#6ce9a6]'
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
                                : t(lang, 'Activé')}
                          </span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num ltr-num">{item.reference}</span>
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
                        ? 'text-[#b54708] dark:text-[#fec84b]'
                        : isRejected
                          ? 'text-[#698397] line-through'
                          : 'text-[#067647] dark:text-[#6ce9a6]'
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
