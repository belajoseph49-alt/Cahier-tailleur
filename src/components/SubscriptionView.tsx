import React, { useState } from 'react';
import {
  Check,
  CreditCard,
  ShieldCheck,
  Smartphone,
  Wifi,
} from 'lucide-react';
import {
  FREE_TRIAL_DAYS,
  PAYMENT_METHODS,
  SUBSCRIPTION_PLANS,
  formatMoney,
  getPaymentMethodLabel,
  getSubscriptionPlan,
  t,
  validateSubscriptionPhone,
  type ComputedSubscriptionStatus,
  type Lang,
  type PaymentMethodId,
  type SubscriptionPaymentRecord,
  type SubscriptionPlanId,
} from '../utils/tailor';

interface SubscriptionViewProps {
  lang: Lang;
  status: ComputedSubscriptionStatus;
  history: SubscriptionPaymentRecord[];
  paying: boolean;
  onPay: (
    planId: SubscriptionPlanId,
    methodId: PaymentMethodId,
    phone: string,
  ) => Promise<string | null>;
}

function formatISODate(iso: string | null): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('fr-FR');
}

function renderMethodIcon(id: PaymentMethodId) {
  switch (id) {
    case 'tap_pay':
      return <Wifi className="w-5 h-5 shrink-0" />;
    case 'mtn_momo':
    case 'orange_money':
      return <Smartphone className="w-5 h-5 shrink-0" />;
    case 'card':
    default:
      return <CreditCard className="w-5 h-5 shrink-0" />;
  }
}

export function SubscriptionView({
  lang,
  status,
  history,
  paying,
  onPay,
}: SubscriptionViewProps) {
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlanId>('1m');
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethodId>('tap_pay');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);

  const activePlanObj = getSubscriptionPlan(selectedPlan);
  const activeMethodObj = PAYMENT_METHODS.find((m) => m.id === selectedMethod) ?? PAYMENT_METHODS[0];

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

  return (
    <section className="max-w-4xl space-y-6">
      {/* Current Trial / Subscription Status */}
      <div
        className={`rounded-2xl border p-5 sm:p-6 ${
          status.status === 'expired'
            ? 'border-[#f1c4c1] dark:border-[#6e3030] bg-[#fef3f2] dark:bg-[#2d1a1a]'
            : status.status === 'active'
              ? 'border-[#b7e4c7] dark:border-[#245940] bg-[#f2fbf5] dark:bg-[#132f23]'
              : 'border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b]'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-xl font-bold font-display tracking-tight text-[#0f2d42] dark:text-[#e6f4fc]">
              {status.status === 'expired'
                ? t(lang, 'Essai gratuit terminé')
                : status.status === 'active'
                  ? t(lang, 'Abonnement')
                  : t(lang, 'Essai gratuit')}
            </h2>
            <p className="text-sm text-[#355269] dark:text-[#b6d0e2]">
              {status.status === 'expired' &&
                t(
                  lang,
                  'Choisissez une formule pour continuer à ajouter ou modifier des commandes. Vos notes restent visibles et exportables.',
                )}
              {status.status === 'trial' && (
                <>
                  {t(lang, '7 jours gratuits')} ·{' '}
                  <span className="font-mono-num ltr-num font-semibold">
                    {status.daysLeft}
                  </span>{' '}
                  {status.daysLeft > 1 ? t(lang, 'jours restants') : t(lang, 'jour restant')}
                  {' '}·{' '}
                  <span className="font-mono-num ltr-num">
                    {formatISODate(status.trialEndsAt)}
                  </span>
                </>
              )}
              {status.status === 'active' && (
                <>
                  {status.plan ? t(lang, getSubscriptionPlan(status.plan).labelKey) : ''} ·{' '}
                  {t(lang, 'Actif jusqu’au')}{' '}
                  <span className="font-mono-num ltr-num font-semibold">
                    {formatISODate(status.activeUntil)}
                  </span>
                </>
              )}
            </p>
          </div>
          <div className="text-sm font-semibold font-mono-num text-[#0f2d42] dark:text-[#e6f4fc] whitespace-nowrap">
            <span className="ltr-num">1 000 F</span> / {t(lang, '1 mois')}
          </div>
        </div>
      </div>

      {/* Plans + Payment Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-3">
          <h3 className="text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
            {t(lang, 'Choisissez votre formule')}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {SUBSCRIPTION_PLANS.map((plan) => {
              const selected = plan.id === selectedPlan;
              return (
                <button
                  key={plan.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setSelectedPlan(plan.id);
                    setError(null);
                  }}
                  className={`text-start rounded-2xl border p-5 transition-colors flex flex-col justify-between gap-3 ${
                    selected
                      ? 'border-[#0b6fa8] dark:border-[#7cc9f2] bg-[#eef7fd] dark:bg-[#19384c]'
                      : 'border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] hover:border-[#0b6fa8]/60 dark:hover:border-[#7cc9f2]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <span className="text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
                      {t(lang, plan.labelKey)}
                    </span>
                    {selected && (
                      <Check
                        className="w-5 h-5 text-[#0b6fa8] dark:text-[#7cc9f2] shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <div>
                    <span className="block text-2xl font-bold font-mono-num text-[#0f2d42] dark:text-[#e6f4fc]">
                      <span className="ltr-num">{formatMoney(plan.price)}</span>
                    </span>
                    <span className="block text-xs text-[#4b677d] dark:text-[#9dbdd2] mt-1 font-mono-num">
                      <span className="ltr-num">1 000 F</span> {t(lang, 'par mois')} ·{' '}
                      <span className="ltr-num">{plan.durationDays} j</span>
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Payment Method */}
        <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-5 space-y-5">
          <div className="space-y-3">
            <h3 className="text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
              {t(lang, 'Moyen de paiement')}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {PAYMENT_METHODS.map((method) => {
                const selected = method.id === selectedMethod;
                return (
                  <button
                    key={method.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setSelectedMethod(method.id);
                      setError(null);
                    }}
                    className={`min-h-[56px] text-start rounded-xl border px-4 py-3 flex items-center gap-3 transition-colors ${
                      selected
                        ? 'border-[#0b6fa8] dark:border-[#7cc9f2] bg-[#eef7fd] dark:bg-[#19384c] text-[#0b6fa8] dark:text-[#7cc9f2]'
                        : 'border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#0f2533] text-[#0f2d42] dark:text-[#e6f4fc] hover:border-[#0b6fa8]/50'
                    }`}
                  >
                    {renderMethodIcon(method.id)}
                    <div className="min-w-0">
                      <span className="block text-sm font-semibold text-[#0f2d42] dark:text-[#e6f4fc]">
                        {t(lang, method.labelKey)}
                      </span>
                      <span className="block text-xs text-[#4b677d] dark:text-[#9dbdd2]">
                        {t(lang, method.hintKey)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {activeMethodObj.requiresPhone && (
            <label className="block space-y-1.5 max-w-sm">
              <span className="text-sm font-medium text-[#0f2d42] dark:text-[#e6f4fc]">
                {t(lang, 'Numéro pour le paiement')} *
              </span>
              <input
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="6XX XX XX XX"
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] text-[#0f2d42] dark:text-[#e6f4fc] font-mono-num focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
              />
            </label>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[#f5c2c0] dark:border-[#7a2a2a] bg-[#fef3f2] dark:bg-[#3a1a1a] px-4 py-3 text-sm font-medium text-[#b42318] dark:text-[#ffb4ab]"
            >
              {error}
            </div>
          )}

          <div className="pt-3 border-t border-[#e5eff6] dark:border-[#1f3c50] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] flex items-start gap-2 max-w-md">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#0b6fa8] dark:text-[#7cc9f2]" />
              <span>
                {t(
                  lang,
                  'Mode démonstration : la validation réelle Mobile Money / Tap & Pay nécessite une clé marchand côté serveur.',
                )}
              </span>
            </p>
            <button
              type="submit"
              disabled={paying}
              className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:hover:bg-[#5eb9ec] text-white dark:text-[#08202f] text-sm font-semibold transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {t(lang, 'Payer et activer')} ·{' '}
              <span className="font-mono-num ltr-num">{formatMoney(activePlanObj.price)}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Subscription History */}
      <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
            {t(lang, 'Historique des paiements')}
          </h3>
          <span className="text-xs text-[#4b677d] dark:text-[#9dbdd2] font-mono-num">
            {FREE_TRIAL_DAYS} j {t(lang, 'Essai gratuit').toLowerCase()}
          </span>
        </div>

        {history.length === 0 ? (
          <p className="text-sm text-[#4b677d] dark:text-[#9dbdd2]">
            {t(lang, 'Aucun paiement enregistré.')}
          </p>
        ) : (
          <div className="divide-y divide-[#e5eff6] dark:divide-[#1f3c50]">
            {history.map((item) => (
              <div
                key={item.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-[#0f2d42] dark:text-[#e6f4fc]">
                    {t(lang, getSubscriptionPlan(item.plan).labelKey)} ·{' '}
                    {getPaymentMethodLabel(lang, item.method)}
                  </p>
                  <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] mt-0.5 flex flex-wrap gap-x-1.5">
                    <span>{t(lang, 'Référence')} :</span>
                    <span className="font-mono-num ltr-num">{item.reference}</span>
                    {item.phone && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num ltr-num">{item.phone}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num ltr-num">
                      {formatISODate(item.periodEnd)}
                    </span>
                  </p>
                </div>
                <span className="font-mono-num font-bold text-[#067647] dark:text-[#6ce9a6] ltr-num shrink-0">
                  {formatMoney(item.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
