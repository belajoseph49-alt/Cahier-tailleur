import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { Check, Copy, LogIn, RefreshCw, Shield } from 'lucide-react';
import { authFetch } from '../lib/firebase';
import {
  formatMoney,
  getPaymentMethodLabel,
  getSubscriptionPlan,
  t,
  type Lang,
  type PaymentMethodId,
  type SubscriptionPlanId,
} from '../utils/tailor';

interface AdminWorkshop {
  id: number;
  email: string;
  atelierName: string;
  atelierPhone: string;
  lang: string;
  ordersCount: number;
  totalBilled: number;
  totalPaid: number;
  trialStartedAt: string;
  subscriptionPlan: SubscriptionPlanId | null;
  subscriptionExpiresAt: string | null;
  status: 'trial' | 'active' | 'expired';
  daysLeft: number;
  createdAt: string;
}

interface AdminPayment {
  id: string;
  userEmail: string;
  atelierName: string;
  plan: SubscriptionPlanId;
  method: PaymentMethodId;
  amount: number;
  phone: string;
  reference: string;
  status: string;
  periodEnd: string;
  createdAt: string;
}

interface AdminOverview {
  stats: {
    totalWorkshops: number;
    activeCount: number;
    trialCount: number;
    expiredCount: number;
    totalOrders: number;
    totalSubscriptionRevenue: number;
  };
  workshops: AdminWorkshop[];
  recentPayments: AdminPayment[];
}

interface AdminViewProps {
  lang: Lang;
  user: User | null;
  onSignIn: () => Promise<void>;
  onFeedback: (msg: string, isError?: boolean) => void;
}

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('fr-FR');
}

export function AdminView({ lang, user, onSignIn, onFeedback }: AdminViewProps) {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorCode, setErrorCode] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const adminUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/admin` : '/admin';

  const loadOverview = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setErrorCode(null);
    try {
      const res = await authFetch('/api/admin/overview');
      if (!res.ok) {
        setErrorCode(res.status);
        setOverview(null);
        return;
      }
      const data = (await res.json()) as AdminOverview;
      setOverview(data);
    } catch {
      setErrorCode(500);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleExtend = async (
    workshopId: number,
    action: SubscriptionPlanId | 'trial_reset',
  ) => {
    setBusyId(workshopId);
    try {
      const res = await authFetch(`/api/admin/users/${workshopId}/subscription`, {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      });
      if (!res.ok) {
        onFeedback(t(lang, 'Erreur de sauvegarde'), true);
        return;
      }
      const data = (await res.json()) as AdminOverview;
      setOverview(data);
      onFeedback(t(lang, 'Abonnement activé.'));
    } catch {
      onFeedback(t(lang, 'Erreur de sauvegarde'), true);
    } finally {
      setBusyId(null);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(adminUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  if (!user) {
    return (
      <section className="max-w-lg rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-2.5">
          <Shield className="w-6 h-6 text-[#0b6fa8] dark:text-[#7cc9f2]" />
          <h2 className="text-xl font-bold font-display text-[#0f2d42] dark:text-[#e6f4fc]">
            {t(lang, 'Interface admin')}
          </h2>
        </div>
        <p className="text-sm text-[#4b677d] dark:text-[#9dbdd2] leading-relaxed">
          {t(lang, 'Connectez-vous avec le compte administrateur pour accéder à cette page.')}
        </p>
        <button
          type="button"
          onClick={() => void onSignIn()}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap"
        >
          <LogIn className="w-4 h-4" />
          <span>{t(lang, 'Connexion Google')}</span>
        </button>
      </section>
    );
  }

  if (errorCode === 403) {
    return (
      <section className="max-w-lg rounded-2xl border border-[#f1c4c1] dark:border-[#6e3030] bg-[#fef3f2] dark:bg-[#2d1a1a] p-6 space-y-2">
        <h2 className="text-lg font-bold text-[#b42318] dark:text-[#ffb4ab]">
          {t(lang, 'Accès réservé à l’administrateur')}
        </h2>
        <p className="text-sm text-[#7a2a24] dark:text-[#f2c6c2]">{user.email}</p>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-xl font-bold font-display text-[#0f2d42] dark:text-[#e6f4fc] flex items-center gap-2">
            <Shield className="w-5 h-5 text-[#0b6fa8] dark:text-[#7cc9f2]" />
            <span>{t(lang, 'Interface admin')}</span>
          </h2>
          <p className="text-xs font-mono-num text-[#4b677d] dark:text-[#9dbdd2] break-all">
            {adminUrl}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-sm font-medium flex items-center gap-2 whitespace-nowrap"
          >
            {copiedLink ? (
              <Check className="w-4 h-4 text-[#067647]" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
            <span>{copiedLink ? t(lang, 'Copié') : t(lang, 'Copier le lien')}</span>
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadOverview()}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Actualiser</span>
          </button>
        </div>
      </div>

      {loading && !overview ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-24 rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white/70 dark:bg-[#132b3b]/70 animate-pulse"
            />
          ))}
        </div>
      ) : errorCode ? (
        <div className="rounded-2xl border border-[#f1c4c1] dark:border-[#6e3030] bg-[#fef3f2] dark:bg-[#2d1a1a] p-5 text-sm text-[#b42318] dark:text-[#ffb4ab]">
          {t(lang, 'Erreur de sauvegarde')}
        </div>
      ) : overview ? (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-4 sm:p-5">
              <span className="block text-xs sm:text-sm text-[#4b677d] dark:text-[#9dbdd2]">
                {t(lang, 'Ateliers inscrits')}
              </span>
              <span className="block mt-1.5 text-2xl sm:text-3xl font-bold font-mono-num text-[#0f2d42] dark:text-[#e6f4fc]">
                <span className="ltr-num">{overview.stats.totalWorkshops}</span>
              </span>
            </div>

            <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-4 sm:p-5">
              <span className="block text-xs sm:text-sm text-[#4b677d] dark:text-[#9dbdd2]">
                {t(lang, 'Abonnements actifs')}
              </span>
              <span className="block mt-1.5 text-2xl sm:text-3xl font-bold font-mono-num text-[#067647] dark:text-[#6ce9a6]">
                <span className="ltr-num">{overview.stats.activeCount}</span>
              </span>
            </div>

            <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-4 sm:p-5">
              <span className="block text-xs sm:text-sm text-[#4b677d] dark:text-[#9dbdd2]">
                {t(lang, 'Revenus abonnements')}
              </span>
              <span className="block mt-1.5 text-xl sm:text-3xl font-bold font-mono-num text-[#0f2d42] dark:text-[#e6f4fc] whitespace-nowrap">
                <span className="ltr-num">
                  {formatMoney(overview.stats.totalSubscriptionRevenue)}
                </span>
              </span>
            </div>

            <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-4 sm:p-5">
              <span className="block text-xs sm:text-sm text-[#4b677d] dark:text-[#9dbdd2]">
                {t(lang, 'Essais en cours')} / {t(lang, 'Expirés')}
              </span>
              <span className="block mt-1.5 text-2xl sm:text-3xl font-bold font-mono-num text-[#0f2d42] dark:text-[#e6f4fc]">
                <span className="ltr-num">
                  {overview.stats.trialCount} / {overview.stats.expiredCount}
                </span>
              </span>
            </div>
          </div>

          {/* Workshops List (Mobile Cards + Clean Spacing) */}
          <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#e5eff6] dark:border-[#1f3c50]">
              <h3 className="text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
                {t(lang, 'Ateliers inscrits')} ({overview.workshops.length})
              </h3>
            </div>
            <div className="divide-y divide-[#e5eff6] dark:divide-[#1f3c50]">
              {overview.workshops.map((w) => (
                <div
                  key={w.id}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-bold text-[#0f2d42] dark:text-[#e6f4fc] truncate">
                      {w.atelierName || w.email}
                    </p>
                    <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] break-all">
                      {w.email}
                      {w.atelierPhone ? ` · ${w.atelierPhone}` : ''}
                    </p>
                    <p className="text-xs flex flex-wrap items-center gap-x-2 gap-y-0.5 pt-0.5">
                      <span
                        className={`font-semibold ${
                          w.status === 'active'
                            ? 'text-[#067647] dark:text-[#6ce9a6]'
                            : w.status === 'expired'
                              ? 'text-[#b42318] dark:text-[#ff9d9d]'
                              : 'text-[#0b6fa8] dark:text-[#7cc9f2]'
                        }`}
                      >
                        {w.status === 'active'
                          ? `${t(lang, 'Abonnement')} (${formatDate(w.subscriptionExpiresAt)})`
                          : w.status === 'expired'
                            ? t(lang, 'Essai gratuit terminé')
                            : `${t(lang, 'Essai gratuit')} · ${w.daysLeft} j`}
                      </span>
                      <span aria-hidden="true" className="text-[#9bb2c4]">·</span>
                      <span className="font-mono-num text-[#4b677d] dark:text-[#9dbdd2]">
                        {w.ordersCount} {w.ordersCount > 1 ? t(lang, 'commandes') : t(lang, 'commande')}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 shrink-0">
                    {(['1m', '6m', '1y'] as SubscriptionPlanId[]).map((planId) => (
                      <button
                        key={planId}
                        type="button"
                        disabled={busyId === w.id}
                        onClick={() => void handleExtend(w.id, planId)}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#c9dceb] dark:border-[#2e526b] text-xs font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#eef7fd] dark:hover:bg-[#1b3a4e] disabled:opacity-50 whitespace-nowrap"
                      >
                        + {t(lang, getSubscriptionPlan(planId).labelKey)}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Subscription Payments */}
          <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#e5eff6] dark:border-[#1f3c50]">
              <h3 className="text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
                {t(lang, 'Historique des paiements')}
              </h3>
            </div>
            {overview.recentPayments.length === 0 ? (
              <p className="p-5 text-sm text-[#4b677d] dark:text-[#9dbdd2]">
                {t(lang, 'Aucun paiement enregistré.')}
              </p>
            ) : (
              <div className="divide-y divide-[#e5eff6] dark:divide-[#1f3c50]">
                {overview.recentPayments.map((p) => (
                  <div
                    key={p.id}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#0f2d42] dark:text-[#e6f4fc] truncate">
                        {p.atelierName || p.userEmail} ·{' '}
                        {t(lang, getSubscriptionPlan(p.plan).labelKey)}
                      </p>
                      <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] flex flex-wrap gap-x-1.5">
                        <span>{getPaymentMethodLabel(lang, p.method)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num ltr-num">{p.reference}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num ltr-num">{formatDate(p.createdAt)}</span>
                      </p>
                    </div>
                    <span className="font-mono-num font-bold text-[#067647] dark:text-[#6ce9a6] ltr-num shrink-0">
                      {formatMoney(p.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : null}
    </section>
  );
}
