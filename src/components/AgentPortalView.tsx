import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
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
  type AgentCompensationBreakdown,
} from '../utils/agentCompensation';
import { buildInstallUrl } from '../utils/installLink';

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

function formatDateTimeFr(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return `${dt.toLocaleDateString('fr-FR')} ${dt.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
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

  const loadDashboard = useCallback(
    async (token: string, mk: string) => {
      setLoading(true);
      try {
        const res = await fetch(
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
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          onFeedback(body.error || 'Impossible de charger votre tableau de bord.', true);
          return;
        }
        const data = (await res.json()) as AgentDashboardPayload;
        setDashboard(data);
      } catch {
        onFeedback('Connexion réseau indisponible.', true);
      } finally {
        setLoading(false);
      }
    },
    [onFeedback],
  );

  useEffect(() => {
    if (!agentToken) return;
    void loadDashboard(agentToken, monthKey);
  }, [agentToken, monthKey, loadDashboard]);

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
      const res = await fetch('/api/agent/login', {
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
      await fetch('/api/agent/logout', {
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
    if (pin && !/^\d{4}$/.test(pin.trim())) {
      setCreateError('Le PIN doit contenir exactement 4 chiffres.');
      return;
    }
    setCreating(true);
    try {
      const res = await fetch('/api/agent/workshops', {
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
      onFeedback('Compte tailleur créé et attribué à votre tableau de bord.');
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
      onFeedback('Lien personnel copié.');
      window.setTimeout(() => setCopiedRef(false), 2000);
    } catch {
      onFeedback('Impossible de copier automatiquement.', true);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#f4f8fb] dark:bg-[#091822] text-[#0f2d42] dark:text-[#e6f4fc] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0f2433]/95 backdrop-blur-md border-b border-[#d9e6f0] dark:border-[#24445a]">
        <div className="w-full px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToApp}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#d4e3ee] dark:border-[#2a4a60] text-xs font-semibold text-[#355269] dark:text-[#b6d0e2] hover:bg-[#eef5fa] dark:hover:bg-[#19364a] flex items-center gap-1.5 shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Application</span>
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold tracking-tight truncate">
                Espace Agent Terrain
              </h1>
              {dashboard && (
                <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] truncate">
                  {dashboard.agent.name} · Code{' '}
                  <span className="font-mono-num font-semibold">{dashboard.agent.code}</span>
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleDark}
              aria-label="Changer de thème"
              className="w-9 h-9 rounded-xl border border-[#d4e3ee] dark:border-[#2a4a60] flex items-center justify-center text-[#355269] dark:text-[#b6d0e2] hover:bg-[#eef5fa] dark:hover:bg-[#19364a]"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            {agentToken && (
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#d4e3ee] dark:border-[#2a4a60] text-xs font-semibold text-[#b42318] dark:text-[#ffb4ab] hover:bg-[#fef3f2] dark:hover:bg-[#3a1a1a] flex items-center gap-1.5"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Déconnexion</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-6">
        {!agentToken || !dashboard ? (
          <div className="max-w-md mx-auto pt-8">
            <form
              onSubmit={(e) => void handleLogin(e)}
              className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] p-6 sm:p-7 space-y-5"
            >
              <div className="space-y-1">
                <h2 className="text-xl font-bold tracking-tight">
                  Connexion Agent Terrain
                </h2>
                <p className="text-sm text-[#4b677d] dark:text-[#9dbdd2]">
                  Connectez-vous avec le code agent et le PIN à 4 chiffres remis par l’administrateur.
                </p>
              </div>

              {loginError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#f5c2c0] dark:border-[#7a2a2a] bg-[#fef3f2] dark:bg-[#3a1a1a] px-3.5 py-2.5 text-sm font-medium text-[#b42318] dark:text-[#ffb4ab]"
                >
                  {loginError}
                </div>
              )}

              <div className="space-y-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
                    Code agent
                  </span>
                  <input
                    type="text"
                    required
                    value={loginCode}
                    onChange={(e) => setLoginCode(e.target.value.toUpperCase())}
                    placeholder="Ex. AG-MARC102"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0c1d29] text-sm font-mono-num uppercase text-[#0f2d42] dark:text-[#e6f4fc]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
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
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0c1d29] text-lg font-mono-num tracking-[0.35em] text-[#0f2d42] dark:text-[#e6f4fc]"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={loginBusy}
                className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <KeyRound className="w-4 h-4" />
                <span>{loginBusy ? 'Connexion...' : 'Accéder à mon tableau de bord'}</span>
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Month selector & Refresh */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                  Tableau de bord de {dashboard.agent.name}
                </h2>
                <p className="text-xs sm:text-sm text-[#4b677d] dark:text-[#9dbdd2]">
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
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#112636] text-sm font-mono-num"
                />
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void loadDashboard(agentToken, monthKey)}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#112636] text-xs font-semibold flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  <span>Actualiser</span>
                </button>
              </div>
            </div>

            {/* 4 KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] p-5 space-y-1">
                <p className="text-xs font-semibold text-[#5e7a8f] dark:text-[#8db2c9]">
                  Comptes créés aujourd’hui
                </p>
                <p className="text-2xl font-bold font-mono-num">
                  {dashboard.stats.todayCount}{' '}
                  <span className="text-sm font-medium text-[#5e7a8f] dark:text-[#8db2c9]">
                    / {dashboard.agent.dailyTarget}
                  </span>
                </p>
                <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2]">
                  {dashboard.stats.todayCount >= dashboard.agent.dailyTarget
                    ? 'Objectif du jour atteint'
                    : `Encore ${dashboard.agent.dailyTarget - dashboard.stats.todayCount} aujourd’hui`}
                </p>
              </div>

              <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] p-5 space-y-2">
                <p className="text-xs font-semibold text-[#5e7a8f] dark:text-[#8db2c9]">
                  Comptes du mois ({dashboard.monthKey})
                </p>
                <p className="text-2xl font-bold font-mono-num">
                  {dashboard.stats.monthCount}{' '}
                  <span className="text-sm font-medium text-[#5e7a8f] dark:text-[#8db2c9]">
                    / {dashboard.agent.monthlyTarget}
                  </span>
                </p>
                <div className="w-full h-2 rounded-full bg-[#e6f0f7] dark:bg-[#1a3447] overflow-hidden">
                  <div
                    className="h-full bg-[#0b6fa8] dark:bg-[#7cc9f2] transition-all"
                    style={{ width: `${dashboard.compensation.progressPercent}%` }}
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] p-5 space-y-1">
                <p className="text-xs font-semibold text-[#5e7a8f] dark:text-[#8db2c9]">
                  Rémunération estimée du mois
                </p>
                <p className="text-2xl font-bold font-mono-num text-[#067647] dark:text-[#6ce9a6]">
                  {formatMoney(dashboard.compensation.totalPay)}
                </p>
                <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2]">
                  Base : {formatMoney(dashboard.compensation.baseSalary)} · Prime :{' '}
                  {formatMoney(dashboard.compensation.bonus)}
                </p>
              </div>

              <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] p-5 space-y-1">
                <p className="text-xs font-semibold text-[#5e7a8f] dark:text-[#8db2c9]">
                  Prochain palier
                </p>
                <p className="text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc] flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-[#0b6fa8] dark:text-[#7cc9f2] shrink-0" />
                  <span>{dashboard.compensation.tierLabel}</span>
                </p>
                <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2]">
                  {dashboard.compensation.nextMilestoneLabel}
                </p>
              </div>
            </div>

            {/* 2-Column Main Workspace */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
              {/* Left: Create Tailor Account on the Field */}
              <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] p-5 sm:p-6 space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#eef6fc] dark:bg-[#0c1d29] border border-[#d5e7f3] dark:border-[#24445a] flex items-center justify-center text-[#0b6fa8] dark:text-[#7cc9f2] shrink-0">
                    <UserPlus className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold">
                      Créer un compte tailleur sur le terrain
                    </h3>
                    <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] mt-0.5">
                      Le compte est immédiatement relié à votre profil et comptabilisé dans votre objectif.
                    </p>
                  </div>
                </div>

                {createError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#f5c2c0] dark:border-[#7a2a2a] bg-[#fef3f2] dark:bg-[#3a1a1a] px-3.5 py-2.5 text-xs font-medium text-[#b42318] dark:text-[#ffb4ab]"
                  >
                    {createError}
                  </div>
                )}

                {lastCreated && (
                  <div className="rounded-xl border border-[#b7e4c7] dark:border-[#1f5e3e] bg-[#ecfdf3] dark:bg-[#102e20] p-4 space-y-2.5">
                    <p className="text-xs font-bold text-[#054f31] dark:text-[#d1fadf]">
                      Atelier « {lastCreated.atelierName} » créé avec succès !
                    </p>
                    <p className="text-xs text-[#067647] dark:text-[#a6f4c5]">
                      E-mail : <strong>{lastCreated.email}</strong>
                      {lastCreated.pin ? ` · PIN : ${lastCreated.pin}` : ''}
                    </p>
                    {lastCreated.phone && (
                      <a
                        href={
                          buildWhatsAppUrl(
                            lastCreated.phone,
                            `Bonjour ${lastCreated.atelierName} ! Votre compte Cahier du tailleur est prêt.\nIdentifiant : ${lastCreated.email}${
                              lastCreated.pin ? `\nCode PIN : ${lastCreated.pin}` : ''
                            }\nInstallez l’application ici : ${buildInstallUrl(
                              origin,
                              lastCreated.email,
                            )}`,
                          ) || '#'
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#067647] hover:bg-[#05603a] text-white text-xs font-semibold items-center gap-1.5"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Envoyer les accès au tailleur sur WhatsApp</span>
                      </a>
                    )}
                  </div>
                )}

                <form onSubmit={(e) => void handleCreateWorkshop(e)} className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <label className="block space-y-1 sm:col-span-2">
                      <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
                        Nom de l’atelier du tailleur *
                      </span>
                      <input
                        type="text"
                        required
                        value={atelierName}
                        onChange={(e) => setAtelierName(e.target.value)}
                        placeholder="Ex. Couture La Grâce"
                        className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0c1d29] text-sm"
                      />
                    </label>

                    <label className="block space-y-1 sm:col-span-2">
                      <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
                        Adresse e-mail du tailleur *
                      </span>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="tailleur@gmail.com"
                        className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0c1d29] text-sm"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
                        Téléphone WhatsApp
                      </span>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+237 6XX XX XX XX"
                        className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0c1d29] text-sm font-mono-num"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
                        PIN 4 chiffres initial (recommandé)
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        value={pin}
                        onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="Ex. 2026"
                        className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0c1d29] text-sm font-mono-num tracking-[0.2em]"
                      />
                    </label>

                    <label className="block space-y-1 sm:col-span-2">
                      <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
                        Langue du tailleur
                      </span>
                      <select
                        value={tailorLang}
                        onChange={(e) => setTailorLang(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0c1d29] text-sm"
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
                    className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <Store className="w-4 h-4" />
                    <span>{creating ? 'Création en cours...' : 'Créer le compte tailleur'}</span>
                  </button>
                </form>
              </div>

              {/* Right: Personal Referral Link + Compensation Scale + Created Accounts */}
              <div className="space-y-5">
                {/* Personal Referral Link */}
                <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] p-5 sm:p-6 space-y-3.5">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#eef6fc] dark:bg-[#0c1d29] border border-[#d5e7f3] dark:border-[#24445a] flex items-center justify-center text-[#0b6fa8] dark:text-[#7cc9f2] shrink-0">
                      <Share2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold">Mon lien personnel d’installation</h3>
                      <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] mt-0.5">
                        Chaque tailleur qui installe et crée son compte via ce lien est crédité sur votre compteur.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyReferral()}
                      className="min-h-[40px] px-4 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0c1d29] text-xs font-semibold flex items-center gap-1.5"
                    >
                      {copiedRef ? (
                        <Check className="w-4 h-4 text-[#067647] dark:text-[#6ce9a6]" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                      <span>{copiedRef ? 'Lien copié' : 'Copier mon lien'}</span>
                    </button>
                    <a
                      href={referralWaHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-[#067647] hover:bg-[#05603a] text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Partager sur WhatsApp</span>
                    </a>
                  </div>
                </div>

                {/* Transparent Barème */}
                <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] p-5 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <Target className="w-4 h-4 text-[#0b6fa8] dark:text-[#7cc9f2]" />
                    <h3 className="text-sm font-bold">Barème mensuel & primes</h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    <div className="rounded-xl border border-[#e2ecf4] dark:border-[#1f3d52] bg-[#f7fafd] dark:bg-[#0c1d29] p-3">
                      <p className="font-bold font-mono-num">
                        {dashboard.agent.monthlyTarget} comptes / mois
                      </p>
                      <p className="text-[#067647] dark:text-[#6ce9a6] font-semibold mt-0.5">
                        {formatMoney(dashboard.agent.baseSalary)}
                      </p>
                      <p className="text-[11px] text-[#5e7a8f] dark:text-[#8db2c9] mt-0.5">
                        Salaire de base débloqué
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#e2ecf4] dark:border-[#1f3d52] bg-[#f7fafd] dark:bg-[#0c1d29] p-3">
                      <p className="font-bold font-mono-num">
                        Au-delà de {dashboard.agent.monthlyTarget}
                      </p>
                      <p className="text-[#067647] dark:text-[#6ce9a6] font-semibold mt-0.5">
                        +{formatMoney(dashboard.agent.bonusPerStep)} / compte
                      </p>
                      <p className="text-[11px] text-[#5e7a8f] dark:text-[#8db2c9] mt-0.5">
                        Prime automatique illimitée
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#e2ecf4] dark:border-[#1f3d52] bg-[#f7fafd] dark:bg-[#0c1d29] p-3">
                      <p className="font-bold font-mono-num">
                        Ex. {dashboard.agent.monthlyTarget + 10} comptes
                      </p>
                      <p className="text-[#067647] dark:text-[#6ce9a6] font-semibold mt-0.5">
                        {formatMoney(
                          dashboard.agent.baseSalary + 10 * dashboard.agent.bonusPerStep,
                        )}
                      </p>
                      <p className="text-[11px] text-[#5e7a8f] dark:text-[#8db2c9] mt-0.5">
                        Base + 10 primes
                      </p>
                    </div>
                  </div>
                </div>

                {/* Accounts Created This Month */}
                <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-[#e2ecf4] dark:border-[#1f3d52] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-[#0b6fa8] dark:text-[#7cc9f2]" />
                      <h3 className="text-sm font-bold">
                        Mes comptes créés ({dashboard.accounts.length})
                      </h3>
                    </div>
                    <span className="text-xs text-[#5e7a8f] dark:text-[#8db2c9] font-mono-num">
                      Total cumulé : {dashboard.stats.totalCount}
                    </span>
                  </div>
                  {dashboard.accounts.length === 0 ? (
                    <p className="p-6 text-center text-xs text-[#5e7a8f] dark:text-[#8db2c9]">
                      Aucun compte tailleur enregistré pour {dashboard.monthKey}.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#ebf2f7] dark:divide-[#1c384b] max-h-80 overflow-y-auto">
                      {dashboard.accounts.map((acc) => (
                        <div
                          key={acc.id}
                          className="px-5 py-3 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-[#0f2d42] dark:text-[#e6f4fc] truncate">
                              {acc.atelierName || 'Atelier'}
                            </p>
                            <p className="text-[#4b677d] dark:text-[#9dbdd2] truncate">
                              {acc.email}
                              {acc.atelierPhone ? ` · ${acc.atelierPhone}` : ''}
                            </p>
                          </div>
                          <span className="text-[11px] text-[#5e7a8f] dark:text-[#8db2c9] font-mono-num shrink-0">
                            {formatDateTimeFr(acc.createdAt)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
