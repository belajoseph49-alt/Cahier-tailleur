import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  CalendarDays,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  LogOut,
  MessageCircle,
  Moon,
  RefreshCw,
  Share2,
  Store,
  Sun,
  Target,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  LANGUAGE_OPTIONS,
  buildWhatsAppUrl,
  currentMonthKey,
  formatMoney,
  type Lang,
} from '../utils/tailor';
import {
  buildAgentReferralShareMessage,
  buildAgentReferralUrl,
  computeAgentMonthlyJournal,
  type AgentCompensationBreakdown,
} from '../utils/agentCompensation';
import { buildInstallUrl } from '../utils/installLink';
import { apiFetch } from '../lib/apiBase';
import { subscribeRealtimeStream } from '../lib/realtimeClient';

interface AgentDashboardPayload {
  monthKey: string;
  agent: {
    id: number;
    name: string;
    code: string;
    phone: string;
    zone: string;
    monthlyTarget: number;
    dailyTarget: number;
    baseSalary: number;
    bonusPerStep: number;
  };
  stats: {
    todayCount: number;
    monthCount: number;
    totalCount: number;
  };
  compensation: AgentCompensationBreakdown;
  accounts: Array<{
    id: number;
    atelierName: string;
    email: string;
    atelierPhone: string;
    status: 'trial' | 'active' | 'expired' | 'suspended';
    createdAt: string;
  }>;
}

interface AgentPortalViewProps {
  lang: Lang;
  darkMode: boolean;
  onToggleDark: () => void;
  onBackToApp: () => void;
  onFeedback: (msg: string, isError?: boolean) => void;
}

function formatTimeFr(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AgentPortalView({
  darkMode,
  onToggleDark,
  onBackToApp,
  onFeedback,
}: AgentPortalViewProps) {
  const initialCode =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('code')?.trim().toUpperCase() || ''
      : '';

  // Keep agent Bearer token strictly in JS memory for security
  const [agentToken, setAgentToken] = useState<string | null>(null);
  const [loginCode, setLoginCode] = useState(initialCode);
  const [loginPin, setLoginPin] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const [monthKey, setMonthKey] = useState(currentMonthKey());
  const [dashboard, setDashboard] = useState<AgentDashboardPayload | null>(null);
  const [loading, setLoading] = useState(false);

  // Create tailor account form
  const [atelierName, setAtelierName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [tailorLang, setTailorLang] = useState('fr');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [lastCreated, setLastCreated] = useState<{
    atelierName: string;
    email: string;
    phone: string;
    pin: string;
  } | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const loadDashboard = useCallback(
    async (token: string, mk: string, silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await apiFetch(
          `/api/agent/dashboard?month=${encodeURIComponent(mk)}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        );
        if (res.status === 401) {
          setAgentToken(null);
          setDashboard(null);
          onFeedback('Session expirée. Reconnectez-vous.', true);
          return;
        }
        if (!res.ok) {
          if (!silent) {
            const body = (await res.json().catch(() => ({}))) as { error?: string };
            onFeedback(body.error || 'Impossible de charger votre tableau de bord.', true);
          }
          return;
        }
        const data = (await res.json()) as AgentDashboardPayload;
        setDashboard(data);
      } catch {
        if (!silent) {
          onFeedback('Connexion réseau indisponible.', true);
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [onFeedback],
  );

  useEffect(() => {
    if (!agentToken) return;
    void loadDashboard(agentToken, monthKey, false);
  }, [agentToken, monthKey, loadDashboard]);

  useEffect(() => {
    if (!agentToken) return;
    const unsubscribe = subscribeRealtimeStream({
      url: '/api/agent/realtime/stream',
      getHeaders: async () => ({ Authorization: `Bearer ${agentToken}` }),
      onEvent: (event) => {
        void loadDashboard(agentToken, monthKey, true);
        if (event.type === 'referral:linked') {
          onFeedback('Nouvel atelier rattaché à votre code instantanément.');
        } else if (event.type === 'workshop:updated') {
          onFeedback('Fiche atelier mise à jour en temps réel.');
        }
      },
      onReconnect: () => {
        void loadDashboard(agentToken, monthKey, true);
      },
    });
    return unsubscribe;
  }, [agentToken, monthKey, loadDashboard, onFeedback]);

  const journal = useMemo(() => {
    if (!dashboard) return null;
    return computeAgentMonthlyJournal(
      dashboard.accounts,
      dashboard.monthKey,
      dashboard.agent.dailyTarget,
      dashboard.agent.monthlyTarget,
    );
  }, [dashboard]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    if (!loginCode.trim()) {
      setLoginError('Saisissez votre code agent.');
      return;
    }
    if (!/^\d{4}$/.test(loginPin.trim())) {
      setLoginError('Saisissez votre code PIN à 4 chiffres.');
      return;
    }
    setLoginBusy(true);
    try {
      const res = await apiFetch('/api/agent/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: loginCode.trim().toUpperCase(), pin: loginPin.trim() }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        token?: string;
        error?: string;
      };
      if (!res.ok || !body.token) {
        setLoginError(body.error || 'Connexion impossible.');
        return;
      }
      setAgentToken(body.token);
      setLoginPin('');
    } catch {
      setLoginError('Erreur réseau. Vérifiez votre connexion.');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    if (agentToken) {
      await apiFetch('/api/agent/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${agentToken}` },
      }).catch(() => {});
    }
    setAgentToken(null);
    setDashboard(null);
    setLastCreated(null);
  };

  const handleCreateWorkshop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agentToken) return;
    setCreateError(null);
    if (!atelierName.trim()) {
      setCreateError('Indiquez le nom de l’atelier.');
      return;
    }
    if (!email.trim()) {
      setCreateError('Indiquez l’adresse e-mail du tailleur.');
      return;
    }
    if (phone.replace(/\D/g, '').length < 8) {
      setCreateError('Indiquez un numéro WhatsApp valide pour l’atelier (minimum 8 chiffres).');
      return;
    }
    if (pin && !/^\d{4}$/.test(pin.trim())) {
      setCreateError('Le PIN doit contenir exactement 4 chiffres.');
      return;
    }
    setCreating(true);
    try {
      const res = await apiFetch('/api/agent/workshops', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${agentToken}`,
        },
        body: JSON.stringify({
          atelierName: atelierName.trim(),
          email: email.trim(),
          atelierPhone: phone.trim(),
          pin: pin.trim() || undefined,
          lang: tailorLang,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        dashboard?: AgentDashboardPayload;
        error?: string;
      };
      if (!res.ok) {
        setCreateError(body.error || 'Impossible de créer le compte.');
        return;
      }
      if (body.dashboard) {
        setDashboard(body.dashboard);
        setMonthKey(body.dashboard.monthKey);
      }
      setLastCreated({
        atelierName: atelierName.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        pin: pin.trim(),
      });
      setAtelierName('');
      setEmail('');
      setPhone('');
      setPin('');
      onFeedback('Compte tailleur créé et ajouté à votre carnet de suivi.');
    } catch {
      setCreateError('Erreur réseau. Réessayez.');
    } finally {
      setCreating(false);
    }
  };

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const referralUrl = dashboard
    ? buildAgentReferralUrl(origin, dashboard.agent.code)
    : '';
  const referralWaHref = dashboard
    ? `https://wa.me/?text=${encodeURIComponent(
        buildAgentReferralShareMessage(origin, dashboard.agent.code, dashboard.agent.name),
      )}`
    : '#';

  const handleCopyReferral = async () => {
    if (!referralUrl) return;
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopiedRef(true);
      onFeedback('Lien d’invitation copié.');
      window.setTimeout(() => setCopiedRef(false), 2000);
    } catch {
      onFeedback('Impossible de copier automatiquement.', true);
    }
  };

  const handleCopyAgentCode = async () => {
    if (!dashboard?.agent.code) return;
    try {
      await navigator.clipboard.writeText(dashboard.agent.code);
      setCopiedCode(true);
      onFeedback('Code de parrainage copié.');
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      onFeedback('Impossible de copier automatiquement.', true);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#f4f6f4] dark:bg-[#0b0f0d] text-[#101613] dark:text-[#f1f4f2] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#f4f6f4]/95 dark:bg-[#0b0f0d]/95 backdrop-blur-md border-b border-[#dfe5e0] dark:border-[#232d28]">
        <div className="w-full px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToApp}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] flex items-center gap-1.5 shrink-0 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Application</span>
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-display font-semibold tracking-tight truncate">
                Espace Agent Terrain
              </h1>
              {dashboard && (
                <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] truncate">
                  {dashboard.agent.name} · Code{' '}
                  <span className="font-mono-num font-semibold text-[#8c641c] dark:text-[#d8b268]">
                    {dashboard.agent.code}
                  </span>
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleDark}
              aria-label="Changer de thème"
              className="w-9 h-9 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] flex items-center justify-center text-[#4e5953] dark:text-[#a9b5ae] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            {agentToken && (
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-xs font-semibold text-[#b92b27] dark:text-[#f27c75] hover:bg-[#fdf2f2] dark:hover:bg-[#2d1616] flex items-center gap-1.5 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Déconnexion</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {!agentToken || !dashboard ? (
          <div className="max-w-md mx-auto pt-8">
            <form
              onSubmit={(e) => void handleLogin(e)}
              className="rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-6 sm:p-8 space-y-5 shadow-xs"
            >
              <div className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#8c641c] dark:text-[#d8b268]">
                  Cahier du tailleur
                </p>
                <h2 className="text-2xl font-display font-semibold tracking-tight text-[#101613] dark:text-[#f1f4f2]">
                  Connexion Agent Terrain
                </h2>
                <p className="text-sm text-[#4e5953] dark:text-[#a9b5ae] leading-relaxed">
                  Connectez-vous avec votre code agent et votre PIN à 4 chiffres pour suivre vos objectifs quotidiens et mensuels.
                </p>
              </div>

              {loginError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#f2c4c2] dark:border-[#6e3030] bg-[#fdf2f2] dark:bg-[#2d1616] px-3.5 py-2.5 text-sm font-medium text-[#b92b27] dark:text-[#f27c75]"
                >
                  {loginError}
                </div>
              )}

              <div className="space-y-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#5b665f] dark:text-[#a9b5ae]">
                    Code agent
                  </span>
                  <input
                    type="text"
                    required
                    value={loginCode}
                    onChange={(e) => setLoginCode(e.target.value.toUpperCase())}
                    placeholder="Ex. AG-MARC102"
                    className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm font-mono-num uppercase text-[#101613] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#a87e34] dark:focus:ring-[#d8b268]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#5b665f] dark:text-[#a9b5ae]">
                    Code PIN (4 chiffres)
                  </span>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    required
                    value={loginPin}
                    onChange={(e) => setLoginPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="••••"
                    className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-lg font-mono-num tracking-[0.35em] text-[#101613] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#a87e34] dark:focus:ring-[#d8b268]"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={loginBusy}
                className="w-full min-h-[48px] px-5 py-2.5 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
              >
                <KeyRound className="w-4 h-4" />
                <span>{loginBusy ? 'Connexion...' : 'Ouvrir mon carnet de suivi'}</span>
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Month selector & Refresh */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl sm:text-2xl font-display font-semibold tracking-tight text-[#101613] dark:text-[#f1f4f2]">
                  Carnet de suivi · {dashboard.agent.name}
                </h2>
                <p className="text-xs sm:text-sm text-[#5b665f] dark:text-[#a9b5ae] mt-0.5">
                  Objectif : {dashboard.agent.dailyTarget} comptes / jour ·{' '}
                  {dashboard.agent.monthlyTarget} comptes / mois
                  {dashboard.agent.zone ? ` · Zone : ${dashboard.agent.zone}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="month"
                  value={monthKey}
                  onChange={(e) => e.target.value && setMonthKey(e.target.value)}
                  aria-label="Mois affiché"
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-sm font-mono-num"
                />
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void loadDashboard(agentToken, monthKey)}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  <span>Actualiser</span>
                </button>
              </div>
            </div>

            {/* Unified 4-metric KPI strip */}
            <div className="rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#e8ede9] dark:divide-[#1e2722] overflow-hidden">
              <div className="p-5 space-y-1.5">
                <p className="text-xs font-medium uppercase tracking-wider text-[#6c7770] dark:text-[#89988f]">
                  Objectif journalier
                </p>
                <p className="text-2xl font-bold font-mono-num text-[#101613] dark:text-[#f1f4f2]">
                  {dashboard.stats.todayCount}{' '}
                  <span className="text-sm font-normal text-[#6c7770] dark:text-[#89988f]">
                    / {dashboard.agent.dailyTarget}
                  </span>
                </p>
                <p
                  className={`text-xs font-semibold ${
                    dashboard.stats.todayCount >= dashboard.agent.dailyTarget
                      ? 'text-[#0f5c46] dark:text-[#36c18b]'
                      : 'text-[#8c641c] dark:text-[#d8b268]'
                  }`}
                >
                  {dashboard.stats.todayCount >= dashboard.agent.dailyTarget
                    ? 'Objectif du jour atteint'
                    : `Encore ${dashboard.agent.dailyTarget - dashboard.stats.todayCount} compte(s) aujourd’hui`}
                </p>
              </div>

              <div className="p-5 space-y-2">
                <p className="text-xs font-medium uppercase tracking-wider text-[#6c7770] dark:text-[#89988f]">
                  Objectif mensuel ({dashboard.monthKey})
                </p>
                <p className="text-2xl font-bold font-mono-num text-[#101613] dark:text-[#f1f4f2]">
                  {dashboard.stats.monthCount}{' '}
                  <span className="text-sm font-normal text-[#6c7770] dark:text-[#89988f]">
                    / {dashboard.agent.monthlyTarget}
                  </span>
                </p>
                <div className="w-full h-1.5 rounded-full bg-[#e8ede9] dark:bg-[#232d28] overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      dashboard.stats.monthCount >= dashboard.agent.monthlyTarget
                        ? 'bg-[#0f5c46] dark:bg-[#36c18b]'
                        : 'bg-[#8c641c] dark:bg-[#d8b268]'
                    }`}
                    style={{ width: `${dashboard.compensation.progressPercent}%` }}
                  />
                </div>
                <p
                  className={`text-xs font-semibold ${
                    dashboard.stats.monthCount >= dashboard.agent.monthlyTarget
                      ? 'text-[#0f5c46] dark:text-[#36c18b]'
                      : 'text-[#5b665f] dark:text-[#a9b5ae]'
                  }`}
                >
                  {dashboard.stats.monthCount >= dashboard.agent.monthlyTarget
                    ? 'Objectif mensuel atteint'
                    : `Encore ${dashboard.compensation.remainingForTarget} compte(s) ce mois`}
                </p>
              </div>

              <div className="p-5 space-y-1.5">
                <p className="text-xs font-medium uppercase tracking-wider text-[#6c7770] dark:text-[#89988f]">
                  Rémunération estimée
                </p>
                <p className="text-2xl font-bold font-mono-num text-[#0f5c46] dark:text-[#36c18b]">
                  {formatMoney(dashboard.compensation.totalPay)}
                </p>
                <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae]">
                  Base : {formatMoney(dashboard.compensation.baseSalary)} · Prime :{' '}
                  {formatMoney(dashboard.compensation.bonus)}
                </p>
              </div>

              <div className="p-5 space-y-1.5">
                <p className="text-xs font-medium uppercase tracking-wider text-[#6c7770] dark:text-[#89988f]">
                  Jours validés ce mois
                </p>
                <p className="text-2xl font-bold font-mono-num text-[#101613] dark:text-[#f1f4f2] flex items-baseline gap-1.5">
                  <span>{journal?.daysTargetReachedCount ?? 0}</span>
                  <span className="text-sm font-normal text-[#6c7770] dark:text-[#89988f]">
                    / {journal?.activeDaysCount ?? 0} j actifs
                  </span>
                </p>
                <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] flex items-center gap-1">
                  <Award className="w-3.5 h-3.5 text-[#8c641c] dark:text-[#d8b268] shrink-0" />
                  <span>{dashboard.compensation.tierLabel}</span>
                </p>
              </div>
            </div>

            {/* 2-Column Main Workspace */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
              {/* Left: Create Tailor Account on the Field + Referral Link */}
              <div className="space-y-5">
                {/* Personal Referral Link & Manual Code */}
                <div className="rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 sm:p-6 space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#f7f1e3] dark:bg-[#262116] border border-[#e3d4b5] dark:border-[#4b3e24] flex items-center justify-center text-[#8c641c] dark:text-[#d8b268] shrink-0">
                      <Share2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-display font-semibold">
                        Lien d’invitation &amp; code de parrainage
                      </h3>
                      <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] mt-0.5 leading-relaxed">
                        Envoyez votre lien pour installer l’application directement, ou saisissez votre code{' '}
                        <strong className="font-mono-num text-[#101613] dark:text-[#f1f4f2]">
                          {dashboard.agent.code}
                        </strong>{' '}
                        lors d’une installation manuelle.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyReferral()}
                      className="min-h-[40px] px-4 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] text-xs font-semibold flex items-center gap-1.5 transition-colors"
                    >
                      {copiedRef ? (
                        <Check className="w-4 h-4 text-[#0f5c46] dark:text-[#36c18b]" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                      <span>{copiedRef ? 'Lien copié' : 'Copier lien d’invitation'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopyAgentCode()}
                      className="min-h-[40px] px-4 py-2 rounded-xl border border-[#e3d4b5] dark:border-[#4b3e24] bg-[#f7f1e3] dark:bg-[#262116] hover:bg-[#f3ebda] dark:hover:bg-[#362d1b] text-xs font-semibold text-[#8c641c] dark:text-[#d8b268] flex items-center gap-1.5 transition-colors font-mono-num"
                    >
                      {copiedCode ? (
                        <Check className="w-4 h-4 text-[#0f5c46] dark:text-[#36c18b]" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                      <span>{copiedCode ? 'Code copié' : `Code : ${dashboard.agent.code}`}</span>
                    </button>
                    <a
                      href={referralWaHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Partager sur WhatsApp</span>
                    </a>
                  </div>
                </div>

                {/* Create Tailor Account Manually */}
                <div className="rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 sm:p-6 space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#f7f1e3] dark:bg-[#262116] border border-[#e3d4b5] dark:border-[#4b3e24] flex items-center justify-center text-[#8c641c] dark:text-[#d8b268] shrink-0">
                      <UserPlus className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-display font-semibold">
                        Créer un compte tailleur sur le terrain
                      </h3>
                      <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] mt-0.5">
                        Le compte est automatiquement rattaché à votre code et classé à la date d’aujourd’hui.
                      </p>
                    </div>
                  </div>

                  {createError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-[#f2c4c2] dark:border-[#6e3030] bg-[#fdf2f2] dark:bg-[#2d1616] px-3.5 py-2.5 text-xs font-medium text-[#b92b27] dark:text-[#f27c75]"
                    >
                      {createError}
                    </div>
                  )}

                  {lastCreated && (
                    <div className="rounded-xl border border-[#cce3d8] dark:border-[#1f4f3c] bg-[#ebf4f0] dark:bg-[#10241c] p-4 space-y-2.5">
                      <p className="text-xs font-bold text-[#0f5c46] dark:text-[#36c18b]">
                        Atelier « {lastCreated.atelierName} » créé avec succès !
                      </p>
                      <p className="text-xs text-[#4e5953] dark:text-[#a9b5ae]">
                        E-mail : <strong className="text-[#101613] dark:text-[#f1f4f2]">{lastCreated.email}</strong>
                        {lastCreated.pin ? ` · PIN : ${lastCreated.pin}` : ''}
                      </p>
                      {lastCreated.phone && (
                        <a
                          href={
                            buildWhatsAppUrl(
                              lastCreated.phone,
                              `Bonjour ${lastCreated.atelierName} ! Votre compte Cahier du tailleur est prêt (1 mois d’essai offert après inscription).\nIdentifiant : ${lastCreated.email}${
                                lastCreated.pin ? `\nCode PIN : ${lastCreated.pin}` : ''
                              }\nInstallez l’application ici : ${buildInstallUrl(
                                origin,
                                lastCreated.email,
                                dashboard.agent.code,
                              )}`,
                            ) || '#'
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#0f5c46] hover:bg-[#0b4a38] text-white text-xs font-semibold items-center gap-1.5 transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Envoyer les accès sur WhatsApp</span>
                        </a>
                      )}
                    </div>
                  )}

                  <form onSubmit={(e) => void handleCreateWorkshop(e)} className="space-y-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <label className="block space-y-1 sm:col-span-2">
                        <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                          Nom de l’atelier du tailleur *
                        </span>
                        <input
                          type="text"
                          required
                          value={atelierName}
                          onChange={(e) => setAtelierName(e.target.value)}
                          placeholder="Ex. Couture La Grâce"
                          className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm"
                        />
                      </label>

                      <label className="block space-y-1 sm:col-span-2">
                        <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                          Adresse e-mail du tailleur *
                        </span>
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="tailleur@gmail.com"
                          className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm"
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                          Numéro WhatsApp *
                        </span>
                        <input
                          type="tel"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+237 6XX XX XX XX"
                          className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm font-mono-num"
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                          PIN 4 chiffres initial (recommandé)
                        </span>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={4}
                          value={pin}
                          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                          placeholder="Ex. 2026"
                          className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm font-mono-num tracking-[0.2em]"
                        />
                      </label>

                      <label className="block space-y-1 sm:col-span-2">
                        <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                          Langue du tailleur
                        </span>
                        <select
                          value={tailorLang}
                          onChange={(e) => setTailorLang(e.target.value)}
                          className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm"
                        >
                          {LANGUAGE_OPTIONS.map((opt) => (
                            <option key={opt.code} value={opt.code}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <button
                      type="submit"
                      disabled={creating}
                      className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50 transition-colors"
                    >
                      <Store className="w-4 h-4" />
                      <span>{creating ? 'Création en cours...' : 'Créer le compte tailleur'}</span>
                    </button>
                  </form>
                </div>
              </div>

              {/* Right: Monthly Tracking Journal (Date-Grouped) + Barème */}
              <div className="space-y-5">
                {/* Date-Grouped Monthly Tracking Carnet */}
                <div className="rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] overflow-hidden">
                  <div className="px-5 py-4 border-b border-[#e8ede9] dark:border-[#1e2722] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <CalendarDays className="w-4 h-4 text-[#8c641c] dark:text-[#d8b268]" />
                      <div>
                        <h3 className="text-base font-display font-semibold">
                          Carnet de suivi mensuel ({dashboard.monthKey})
                        </h3>
                        <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae]">
                          Comptes classés par date · Total cumulé : {dashboard.stats.totalCount}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-semibold font-mono-num ${
                        journal?.monthlyTargetReached
                          ? 'text-[#0f5c46] dark:text-[#36c18b]'
                          : 'text-[#8c641c] dark:text-[#d8b268]'
                      }`}
                    >
                      {journal?.monthlyTargetReached
                        ? 'Objectif mensuel atteint'
                        : `${dashboard.stats.monthCount} / ${dashboard.agent.monthlyTarget}`}
                    </span>
                  </div>

                  {!journal || journal.days.length === 0 ? (
                    <div className="p-8 text-center space-y-1.5">
                      <Users className="w-7 h-7 text-[#8c641c] dark:text-[#d8b268] mx-auto opacity-75" />
                      <p className="text-sm font-medium text-[#101613] dark:text-[#f1f4f2]">
                        Aucun compte enregistré pour {dashboard.monthKey}
                      </p>
                      <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae]">
                        Chaque nouveau tailleur inscrit avec votre lien ou votre code apparaîtra ici, classé par date.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-[#e8ede9] dark:divide-[#1e2722] max-h-[520px] overflow-y-auto">
                      {journal.days.map((day) => (
                        <div key={day.dateKey} className="p-4 sm:p-5 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-semibold uppercase tracking-wider text-[#4e5953] dark:text-[#a9b5ae]">
                              {day.dateLabel}
                            </span>
                            <div className="flex items-center gap-2 text-xs font-mono-num">
                              <span className="font-bold text-[#101613] dark:text-[#f1f4f2]">
                                {day.count} / {day.dailyTarget}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 font-semibold ${
                                  day.dailyTargetReached
                                    ? 'text-[#0f5c46] dark:text-[#36c18b]'
                                    : 'text-[#8c641c] dark:text-[#d8b268]'
                                }`}
                              >
                                {day.dailyTargetReached ? (
                                  <>
                                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                    <span>Objectif jour atteint</span>
                                  </>
                                ) : (
                                  <span>Reste {day.dailyTarget - day.count}</span>
                                )}
                              </span>
                            </div>
                          </div>

                          <div className="divide-y divide-[#ebefec] dark:divide-[#1e2722] rounded-xl border border-[#e8ede9] dark:border-[#1e2722] bg-[#f4f6f4]/70 dark:bg-[#0d1310]">
                            {day.accounts.map((acc) => (
                              <div
                                key={acc.id}
                                className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                              >
                                <div className="min-w-0">
                                  <p className="font-semibold text-sm text-[#101613] dark:text-[#f1f4f2] truncate">
                                    {acc.atelierName || 'Atelier'}
                                  </p>
                                  <p className="text-[#5b665f] dark:text-[#a9b5ae] truncate">
                                    {acc.email}
                                    {acc.atelierPhone ? ` · ${acc.atelierPhone}` : ''}
                                  </p>
                                </div>
                                <span className="text-[11px] text-[#6c7770] dark:text-[#89988f] font-mono-num shrink-0">
                                  {formatTimeFr(acc.createdAt)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Transparent Barème */}
                <div className="rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <Target className="w-4 h-4 text-[#8c641c] dark:text-[#d8b268]" />
                    <h3 className="text-sm font-display font-semibold">Barème mensuel &amp; primes</h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    <div className="rounded-xl border border-[#e8ede9] dark:border-[#1e2722] bg-[#f4f6f4] dark:bg-[#0d1310] p-3">
                      <p className="font-bold font-mono-num">
                        {dashboard.agent.monthlyTarget} comptes / mois
                      </p>
                      <p className="text-[#0f5c46] dark:text-[#36c18b] font-semibold mt-0.5 font-mono-num">
                        {formatMoney(dashboard.agent.baseSalary)}
                      </p>
                      <p className="text-[11px] text-[#5b665f] dark:text-[#a9b5ae] mt-0.5">
                        Salaire de base débloqué
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#e8ede9] dark:border-[#1e2722] bg-[#f4f6f4] dark:bg-[#0d1310] p-3">
                      <p className="font-bold font-mono-num">
                        Au-delà de {dashboard.agent.monthlyTarget}
                      </p>
                      <p className="text-[#0f5c46] dark:text-[#36c18b] font-semibold mt-0.5 font-mono-num">
                        +{formatMoney(dashboard.agent.bonusPerStep)} / compte
                      </p>
                      <p className="text-[11px] text-[#5b665f] dark:text-[#a9b5ae] mt-0.5">
                        Prime automatique illimitée
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#e8ede9] dark:border-[#1e2722] bg-[#f4f6f4] dark:bg-[#0d1310] p-3">
                      <p className="font-bold font-mono-num">
                        Ex. {dashboard.agent.monthlyTarget + 10} comptes
                      </p>
                      <p className="text-[#0f5c46] dark:text-[#36c18b] font-semibold mt-0.5 font-mono-num">
                        {formatMoney(
                          dashboard.agent.baseSalary + 10 * dashboard.agent.bonusPerStep,
                        )}
                      </p>
                      <p className="text-[11px] text-[#5b665f] dark:text-[#a9b5ae] mt-0.5">
                        Base + 10 primes
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
