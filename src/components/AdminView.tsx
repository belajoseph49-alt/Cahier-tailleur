import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  Moon,
  ReceiptText,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Store,
  Sun,
  Trash2,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { authFetch, type ManualSessionUser } from '../lib/firebase';
import {
  DEFAULT_PAYMENT_SETTINGS,
  buildWhatsAppUrl,
  formatMoney,
  formatPhoneDisplay,
  getPaymentMethodLabel,
  getSubscriptionPlan,
  normalizeAdminEmail,
  t,
  validateAdminEmail,
  type Lang,
  type PaymentMethodId,
  type PaymentSettings,
  type SubscriptionPlanId,
} from '../utils/tailor';
import { ManualAuthCard } from './ManualAuthCard';
import { PinSettingsSection } from './PinSettingsSection';
import { PaymentMethodBrandIcon } from './PaymentMethodIcons';

export interface ActiveSessionAccount {
  uid: string;
  email: string;
  authMethod: 'firebase' | 'pin' | 'code';
  role?: 'owner' | 'employee';
  employeeId?: number;
  employeeName?: string;
}

interface AdminWorkshop {
  id: number;
  email: string;
  atelierName: string;
  atelierPhone: string;
  lang: string;
  hasPin: boolean;
  pinUpdatedAt: string | null;
  suspendedAt?: string | null;
  suspendedReason?: string;
  ordersCount: number;
  totalBilled: number;
  totalPaid: number;
  trialStartedAt: string;
  subscriptionPlan: SubscriptionPlanId | null;
  subscriptionExpiresAt: string | null;
  status: 'trial' | 'active' | 'expired' | 'suspended';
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

interface AdminMember {
  id: number | null;
  email: string;
  source: 'owner' | 'env' | 'db';
  addedBy: string;
  createdAt: string | null;
}

interface AdminAuthCodeAudit {
  id: number;
  email: string;
  purpose: 'login' | 'pin_reset';
  issuedBy: string;
  deliveryMethod: 'email' | 'admin';
  status: 'active' | 'used' | 'expired' | 'locked';
  attempts: number;
  expiresAt: string;
  usedAt: string | null;
  createdAt: string;
}

interface AdminOverview {
  stats: {
    totalWorkshops: number;
    activeCount: number;
    trialCount: number;
    expiredCount: number;
    suspendedCount?: number;
    pinEnabledCount: number;
    totalOrders: number;
    totalSubscriptionRevenue: number;
    pendingPaymentsCount?: number;
  };
  emailDeliveryConfigured: boolean;
  paymentSettings?: PaymentSettings;
  workshops: AdminWorkshop[];
  recentPayments: AdminPayment[];
  admins: AdminMember[];
  authCodes: AdminAuthCodeAudit[];
}

interface GeneratedCodeResult {
  email: string;
  code: string;
  purpose: 'login' | 'pin_reset';
  expiresAt: string;
  emailed: boolean;
}

type AdminSection =
  | 'overview'
  | 'workshops'
  | 'payments'
  | 'codes'
  | 'admins'
  | 'security';

interface AdminViewProps {
  lang: Lang;
  darkMode: boolean;
  account: ActiveSessionAccount | null;
  hasPin: boolean;
  pinUpdatedAt: string | null;
  onToggleDark: () => void;
  onSignInGoogle: () => Promise<void>;
  onManualSession: (
    token: string,
    user: ManualSessionUser,
    pinUpdated?: boolean,
  ) => Promise<void>;
  onSignOut: () => Promise<void>;
  onBackToApp: () => void;
  onPinUpdated: (pinUpdatedAt: string) => void;
  onFeedback: (msg: string, isError?: boolean) => void;
}

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('fr-FR');
}

function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return `${dt.toLocaleDateString('fr-FR')} ${dt.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

export function AdminView({
  lang,
  darkMode,
  account,
  hasPin,
  pinUpdatedAt,
  onToggleDark,
  onSignInGoogle,
  onManualSession,
  onSignOut,
  onBackToApp,
  onPinUpdated,
  onFeedback,
}: AdminViewProps) {
  const [section, setSection] = useState<AdminSection>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorCode, setErrorCode] = useState<number | null>(null);
  const [busyWorkshopId, setBusyWorkshopId] = useState<number | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Filters
  const [workshopSearch, setWorkshopSearch] = useState('');
  const [workshopStatusFilter, setWorkshopStatusFilter] = useState<
    'all' | 'active' | 'trial' | 'expired' | 'suspended'
  >('all');
  const [paymentSearch, setPaymentSearch] = useState('');
  const [paymentPlanFilter, setPaymentPlanFilter] = useState<
    'all' | SubscriptionPlanId
  >('all');
  const [confirmClearPinId, setConfirmClearPinId] = useState<number | null>(null);
  const [suspendTargetId, setSuspendTargetId] = useState<number | null>(null);
  const [suspendReasonInput, setSuspendReasonInput] = useState('');

  // Admin management
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [adminFormError, setAdminFormError] = useState<string | null>(null);
  const [addingAdmin, setAddingAdmin] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState<number | null>(null);
  const [removingAdminId, setRemovingAdminId] = useState<number | null>(null);

  // Auth code generator
  const [codeEmail, setCodeEmail] = useState('');
  const [codePurpose, setCodePurpose] = useState<'login' | 'pin_reset'>('login');
  const [sendCodeByEmail, setSendCodeByEmail] = useState(true);
  const [codeFormError, setCodeFormError] = useState<string | null>(null);
  const [generatingCode, setGeneratingCode] = useState(false);
  const [generatedCode, setGeneratedCode] = useState<GeneratedCodeResult | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Payment approval & deposit mediator settings
  const [busyPaymentId, setBusyPaymentId] = useState<string | null>(null);
  const [depositForm, setDepositForm] = useState<PaymentSettings>({
    ...DEFAULT_PAYMENT_SETTINGS,
  });
  const [savingDepositSettings, setSavingDepositSettings] = useState(false);

  const adminUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/admin` : '/admin';

  const loadOverview = useCallback(async () => {
    if (!account) return;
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
      if (data.paymentSettings) {
        setDepositForm({ ...DEFAULT_PAYMENT_SETTINGS, ...data.paymentSettings });
      }
    } catch {
      setErrorCode(500);
    } finally {
      setLoading(false);
    }
  }, [account]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleExtend = async (
    workshopId: number,
    action: SubscriptionPlanId | 'trial_reset',
  ) => {
    setBusyWorkshopId(workshopId);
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
      onFeedback(
        action === 'trial_reset'
          ? 'Essai de 7 jours réinitialisé.'
          : t(lang, 'Abonnement activé.'),
      );
    } catch {
      onFeedback(t(lang, 'Erreur de sauvegarde'), true);
    } finally {
      setBusyWorkshopId(null);
    }
  };

  const handleClearUserPin = async (workshopId: number) => {
    setBusyWorkshopId(workshopId);
    try {
      const res = await authFetch(`/api/admin/users/${workshopId}/pin`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        onFeedback('Impossible de réinitialiser le code PIN.', true);
        return;
      }
      const data = (await res.json()) as AdminOverview;
      setOverview(data);
      setConfirmClearPinId(null);
      onFeedback('Code PIN réinitialisé.');
    } catch {
      onFeedback('Impossible de réinitialiser le code PIN.', true);
    } finally {
      setBusyWorkshopId(null);
    }
  };

  const handleToggleSuspend = async (
    workshopId: number,
    suspended: boolean,
    reason = '',
  ) => {
    setBusyWorkshopId(workshopId);
    try {
      const res = await authFetch(`/api/admin/users/${workshopId}/suspend`, {
        method: 'PATCH',
        body: JSON.stringify({ suspended, reason }),
      });
      if (!res.ok) {
        onFeedback('Impossible de modifier le statut de l’atelier.', true);
        return;
      }
      const data = (await res.json()) as AdminOverview;
      setOverview(data);
      setSuspendTargetId(null);
      setSuspendReasonInput('');
      onFeedback(
        suspended
          ? 'Abonnement suspendu. L’utilisateur ne peut plus modifier ses données.'
          : 'Accès de l’atelier réactivé.',
      );
    } catch {
      onFeedback('Erreur réseau. Réessayez.', true);
    } finally {
      setBusyWorkshopId(null);
    }
  };

  const handlePaymentDecision = async (
    paymentId: string,
    decision: 'approve' | 'reject',
  ) => {
    setBusyPaymentId(paymentId);
    try {
      const res = await authFetch(`/api/admin/payments/${paymentId}/${decision}`, {
        method: 'POST',
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        onFeedback(err.error || 'Action impossible sur cette demande.', true);
        return;
      }
      const data = (await res.json()) as AdminOverview;
      setOverview(data);
      onFeedback(
        decision === 'approve'
          ? 'Abonnement activé avec succès.'
          : 'Demande de paiement refusée.',
      );
    } catch {
      onFeedback('Erreur réseau. Réessayez.', true);
    } finally {
      setBusyPaymentId(null);
    }
  };

  const handleSaveDepositSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingDepositSettings(true);
    try {
      const res = await authFetch('/api/admin/payment-settings', {
        method: 'PUT',
        body: JSON.stringify(depositForm),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        onFeedback(err.error || 'Impossible d’enregistrer les numéros.', true);
        return;
      }
      const data = (await res.json()) as {
        paymentSettings: PaymentSettings;
        overview: AdminOverview;
      };
      setOverview(data.overview);
      setDepositForm({ ...DEFAULT_PAYMENT_SETTINGS, ...data.paymentSettings });
      onFeedback('Numéros de dépôt enregistrés.');
    } catch {
      onFeedback('Erreur réseau. Réessayez.', true);
    } finally {
      setSavingDepositSettings(false);
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminFormError(null);
    const validationErr = validateAdminEmail(newAdminEmail, lang);
    if (validationErr) {
      setAdminFormError(validationErr);
      return;
    }
    setAddingAdmin(true);
    try {
      const res = await authFetch('/api/admin/admins', {
        method: 'POST',
        body: JSON.stringify({ email: normalizeAdminEmail(newAdminEmail) }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        setAdminFormError(body.error || t(lang, 'Erreur de sauvegarde'));
        return;
      }
      const data = (await res.json()) as AdminOverview;
      setOverview(data);
      setNewAdminEmail('');
      onFeedback(t(lang, 'Administrateur ajouté.'));
    } catch {
      setAdminFormError(t(lang, 'Erreur de sauvegarde'));
    } finally {
      setAddingAdmin(false);
    }
  };

  const handleRemoveAdmin = async (adminId: number) => {
    setRemovingAdminId(adminId);
    setAdminFormError(null);
    try {
      const res = await authFetch(`/api/admin/admins/${adminId}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        onFeedback(body.error || t(lang, 'Erreur de sauvegarde'), true);
        return;
      }
      const data = (await res.json()) as AdminOverview;
      setOverview(data);
      setConfirmRemoveId(null);
      onFeedback(t(lang, 'Administrateur retiré.'));
    } catch {
      onFeedback(t(lang, 'Erreur de sauvegarde'), true);
    } finally {
      setRemovingAdminId(null);
    }
  };

  const handleGenerateCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setCodeFormError(null);
    const validationErr = validateAdminEmail(codeEmail, lang);
    if (validationErr) {
      setCodeFormError(validationErr);
      return;
    }
    setGeneratingCode(true);
    try {
      const res = await authFetch('/api/admin/auth-codes', {
        method: 'POST',
        body: JSON.stringify({
          email: normalizeAdminEmail(codeEmail),
          purpose: codePurpose,
          sendEmail: sendCodeByEmail && Boolean(overview?.emailDeliveryConfigured),
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        generatedCode?: GeneratedCodeResult;
        overview?: AdminOverview;
        error?: string;
      };
      if (!res.ok || !body.generatedCode || !body.overview) {
        setCodeFormError(body.error || 'Impossible de générer le code.');
        return;
      }
      setGeneratedCode(body.generatedCode);
      setOverview(body.overview);
      setCopiedCode(false);
      onFeedback(
        body.generatedCode.emailed
          ? 'Code généré et envoyé par e-mail.'
          : 'Code d’authentification généré.',
      );
    } catch {
      setCodeFormError('Erreur réseau.');
    } finally {
      setGeneratingCode(false);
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

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setCopiedCode(false);
    }
  };

  const openCodeGeneratorFor = (email: string) => {
    setCodeEmail(email);
    setCodePurpose('login');
    setGeneratedCode(null);
    setCodeFormError(null);
    setSection('codes');
    setMobileNavOpen(false);
  };

  const filteredWorkshops = useMemo(() => {
    if (!overview) return [];
    const q = workshopSearch.trim().toLowerCase();
    return overview.workshops.filter((w) => {
      if (workshopStatusFilter !== 'all' && w.status !== workshopStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        w.atelierName.toLowerCase().includes(q) ||
        w.email.toLowerCase().includes(q) ||
        w.atelierPhone.toLowerCase().includes(q)
      );
    });
  }, [overview, workshopSearch, workshopStatusFilter]);

  const filteredPayments = useMemo(() => {
    if (!overview) return [];
    const q = paymentSearch.trim().toLowerCase();
    return overview.recentPayments.filter((p) => {
      if (paymentPlanFilter !== 'all' && p.plan !== paymentPlanFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.atelierName.toLowerCase().includes(q) ||
        p.userEmail.toLowerCase().includes(q) ||
        p.reference.toLowerCase().includes(q)
      );
    });
  }, [overview, paymentSearch, paymentPlanFilter]);

  const pendingPayments = useMemo(
    () => (overview?.recentPayments ?? []).filter((p) => p.status === 'pending'),
    [overview],
  );

  const revenueByPlan = useMemo(() => {
    const totals: Record<SubscriptionPlanId, { count: number; amount: number }> = {
      '1m': { count: 0, amount: 0 },
      '6m': { count: 0, amount: 0 },
      '1y': { count: 0, amount: 0 },
    };
    for (const p of overview?.recentPayments ?? []) {
      if (p.status === 'pending' || p.status === 'rejected') continue;
      totals[p.plan].count += 1;
      totals[p.plan].amount += p.amount;
    }
    return totals;
  }, [overview]);

  const navItems: {
    id: AdminSection;
    label: string;
    icon: React.FC<{ className?: string }>;
    count?: number;
  }[] = [
    { id: 'overview', label: 'Vue d’ensemble', icon: LayoutDashboard },
    {
      id: 'workshops',
      label: 'Ateliers',
      icon: Store,
      count: overview?.stats.totalWorkshops,
    },
    {
      id: 'payments',
      label: 'Paiements',
      icon: ReceiptText,
      count:
        pendingPayments.length > 0
          ? pendingPayments.length
          : overview?.recentPayments.length,
    },
    { id: 'codes', label: 'Codes & accès', icon: KeyRound },
    {
      id: 'admins',
      label: 'Administrateurs',
      icon: Users,
      count: overview?.admins.length,
    },
    { id: 'security', label: 'Sécurité & PIN', icon: ShieldCheck },
  ];

  const sectionTitle =
    navItems.find((n) => n.id === section)?.label ?? 'Vue d’ensemble';

  // --- Executive Sign-In Screen (when signed out) ---
  if (!account) {
    return (
      <div className="min-h-dvh flex flex-col bg-[#f4f8fb] dark:bg-[#091823] text-[#0f2d42] dark:text-[#e6f4fc]">
        <header className="h-16 px-4 sm:px-8 border-b border-[#d9e6f0] dark:border-[#1e3a4f] bg-white dark:bg-[#0e202e] flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackToApp}
            className="flex items-center gap-2 text-sm font-semibold text-[#355269] dark:text-[#b6d0e2] hover:text-[#0f2d42] dark:hover:text-white whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Retour au cahier</span>
          </button>

          <button
            type="button"
            onClick={onToggleDark}
            aria-label={darkMode ? 'Mode clair' : 'Mode sombre'}
            className="w-10 h-10 rounded-xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] flex items-center justify-center"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </header>

        <main className="flex-1 flex items-center justify-center px-4 py-10">
          <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-between rounded-2xl border border-[#d9e6f0] dark:border-[#1f3c50] bg-[#0f2d42] text-white p-7 sm:p-8 space-y-6">
              <div className="space-y-4">
                <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-[#9fd7f6]">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Console d’administration</span>
                </span>
                <h1 className="text-2xl sm:text-3xl font-bold font-display leading-tight text-balance">
                  Gérez vos ateliers, abonnements et accès.
                </h1>
                <p className="text-sm text-[#c7dfee] leading-relaxed">
                  Connectez-vous avec votre compte Google, votre code PIN à 4 chiffres ou un code d’authentification unique à 6 chiffres.
                </p>
              </div>

              <div className="space-y-2.5 pt-4 border-t border-white/15 text-xs text-[#c7dfee]">
                <p>Ateliers inscrits & suivi des essais 7 jours</p>
                <p>Paiements d’abonnements & prolongations en un clic</p>
                <p>Génération de codes uniques & gestion des administrateurs</p>
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col justify-center">
              <ManualAuthCard
                lang={lang}
                title="Connexion administrateur"
                subtitle="Choisissez votre méthode de connexion habituelle."
                defaultMode="pin"
                onGoogleSignIn={onSignInGoogle}
                onManualSession={onManualSession}
              />
            </div>
          </div>
        </main>
      </div>
    );
  }

  // --- Access Denied Screen (403) ---
  if (errorCode === 403) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[#f4f8fb] dark:bg-[#091823] px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-[#f1c4c1] dark:border-[#6e3030] bg-white dark:bg-[#132635] p-7 space-y-5">
          <div className="space-y-2">
            <h2 className="text-xl font-bold font-display text-[#b42318] dark:text-[#ffb4ab]">
              {t(lang, 'Accès réservé à l’administrateur')}
            </h2>
            <p className="text-sm text-[#4b677d] dark:text-[#9dbdd2] break-all">
              Compte connecté : <strong className="text-[#0f2d42] dark:text-[#e6f4fc]">{account.email}</strong>
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={onBackToApp}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] text-white text-sm font-semibold whitespace-nowrap"
            >
              Retour au cahier
            </button>
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] text-sm font-medium text-[#0f2d42] dark:text-[#e6f4fc] whitespace-nowrap"
            >
              Changer de compte
            </button>
          </div>
        </div>
      </div>
    );
  }

  const sidebarContent = (
    <div className="h-full flex flex-col bg-white dark:bg-[#0e202e] border-e border-[#d9e6f0] dark:border-[#1e3a4f]">
      {/* Brand header */}
      <div className="h-16 px-5 border-b border-[#e5eff6] dark:border-[#1a3447] flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#0f2d42] dark:bg-[#7cc9f2] text-white dark:text-[#08202f] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <span className="font-display font-bold text-base tracking-tight text-[#0f2d42] dark:text-[#e6f4fc] truncate">
            Admin Console
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Fermer le menu"
          className="lg:hidden p-1.5 rounded-lg text-[#4b677d] hover:bg-[#eef5fa] dark:hover:bg-[#19364a]"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation links */}
      <nav aria-label="Menu administration" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSection(item.id);
                setMobileNavOpen(false);
              }}
              className={`w-full min-h-[42px] px-3 py-2 rounded-xl text-sm font-medium flex items-center justify-between gap-2 transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#e8f3fb] dark:bg-[#18384e] text-[#0b6fa8] dark:text-[#7cc9f2] font-semibold'
                  : 'text-[#3d5b71] dark:text-[#a6c2d6] hover:bg-[#f2f7fb] dark:hover:bg-[#142d3f] hover:text-[#0f2d42] dark:hover:text-[#e6f4fc]'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.count === 'number' && (
                <span className="font-mono-num text-xs opacity-75 shrink-0">
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Account footer */}
      <div className="p-4 border-t border-[#e5eff6] dark:border-[#1a3447] space-y-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            aria-hidden="true"
            className="w-9 h-9 rounded-full bg-[#e8f3fb] dark:bg-[#18384e] text-[#0b6fa8] dark:text-[#7cc9f2] flex items-center justify-center text-sm font-bold uppercase shrink-0"
          >
            {account.email.trim().charAt(0) || 'A'}
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#0f2d42] dark:text-[#e6f4fc] truncate">
              {account.email}
            </p>
            <p className="text-[11px] text-[#5e7a90] dark:text-[#8faec4]">
              {account.authMethod === 'pin'
                ? 'Session PIN 4 chiffres'
                : account.authMethod === 'code'
                  ? 'Session code unique'
                  : 'Session Google'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onBackToApp}
            className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#d9e6f0] dark:border-[#24445a] text-xs font-medium text-[#355269] dark:text-[#b6d0e2] hover:bg-[#f2f7fb] dark:hover:bg-[#163144] flex items-center justify-center gap-1 whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Cahier</span>
          </button>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#d9e6f0] dark:border-[#24445a] text-xs font-medium text-[#b42318] dark:text-[#ff9d9d] hover:bg-[#fef3f2] dark:hover:bg-[#3a1a1a] flex items-center justify-center gap-1 whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Quitter</span>
          </button>
        </div>
      </div>
    </div>
  );

  const totalWorkshops = overview?.stats.totalWorkshops ?? 0;
  const activePct =
    totalWorkshops > 0
      ? Math.round(((overview?.stats.activeCount ?? 0) / totalWorkshops) * 100)
      : 0;
  const trialPct =
    totalWorkshops > 0
      ? Math.round(((overview?.stats.trialCount ?? 0) / totalWorkshops) * 100)
      : 0;
  const suspendedCount = overview?.stats.suspendedCount ?? 0;
  const suspendedPct =
    totalWorkshops > 0
      ? Math.round((suspendedCount / totalWorkshops) * 100)
      : 0;
  const expiredPct =
    totalWorkshops > 0
      ? Math.round(((overview?.stats.expiredCount ?? 0) / totalWorkshops) * 100)
      : 0;
  const maxPlanRevenue = Math.max(
    1,
    revenueByPlan['1m'].amount,
    revenueByPlan['6m'].amount,
    revenueByPlan['1y'].amount,
  );

  return (
    <div className="min-h-dvh flex bg-[#f4f8fb] dark:bg-[#091823] text-[#0f2d42] dark:text-[#e6f4fc]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-dvh">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileNavOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[82vw] h-full shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Breadcrumb Bar */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 lg:px-8 border-b border-[#d9e6f0] dark:border-[#1e3a4f] bg-white/95 dark:bg-[#0e202e]/95 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Ouvrir le menu"
              className="lg:hidden w-10 h-10 rounded-xl border border-[#d9e6f0] dark:border-[#24445a] flex items-center justify-center shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-[#5e7a90] dark:text-[#8faec4] whitespace-nowrap">
                Administration
              </span>
              <span aria-hidden="true" className="hidden sm:inline text-[#a2b9cb]">
                /
              </span>
              <h1 className="font-display font-bold text-base sm:text-lg tracking-tight text-[#0f2d42] dark:text-[#e6f4fc] truncate">
                {sectionTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleDark}
              aria-label={darkMode ? 'Mode clair' : 'Mode sombre'}
              className="w-10 h-10 rounded-xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] flex items-center justify-center hover:bg-[#f2f7fb] dark:hover:bg-[#19364a] transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className="hidden sm:inline-flex min-h-[40px] px-3.5 py-2 rounded-xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] text-xs font-semibold items-center gap-1.5 hover:bg-[#f2f7fb] dark:hover:bg-[#19364a] transition-colors whitespace-nowrap"
            >
              {copiedLink ? (
                <Check className="w-3.5 h-3.5 text-[#067647]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedLink ? 'Lien copié' : 'Lien /admin'}</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadOverview()}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Actualiser</span>
            </button>
          </div>
        </header>

        {/* Scrollable Workspace */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
          {loading && !overview ? (
            <div className="space-y-6">
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-28 rounded-2xl border border-[#d9e6f0] dark:border-[#1e3a4f] bg-white dark:bg-[#0e202e] animate-pulse"
                  />
                ))}
              </div>
              <div className="h-64 rounded-2xl border border-[#d9e6f0] dark:border-[#1e3a4f] bg-white dark:bg-[#0e202e] animate-pulse" />
            </div>
          ) : errorCode ? (
            <div className="rounded-2xl border border-[#f1c4c1] dark:border-[#6e3030] bg-[#fef3f2] dark:bg-[#2d1a1a] p-6 text-sm text-[#b42318] dark:text-[#ffb4ab]">
              Impossible de charger les données d’administration. Veuillez réessayer.
            </div>
          ) : overview ? (
            <>
              {/* ============ SECTION: OVERVIEW ============ */}
              {section === 'overview' && (
                <div className="space-y-6">
                  {/* 4 KPI Strip */}
                  <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
                    <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#1e3a4f] bg-white dark:bg-[#0e202e] p-5 space-y-1.5">
                      <p className="text-xs font-medium text-[#5e7a90] dark:text-[#8faec4]">
                        Ateliers inscrits
                      </p>
                      <p className="text-2xl sm:text-3xl font-bold font-mono-num text-[#0f2d42] dark:text-[#e6f4fc]">
                        <span className="ltr-num">{overview.stats.totalWorkshops}</span>
                      </p>
                      <p className="text-xs text-[#5e7a90] dark:text-[#8faec4] font-mono-num">
                        {overview.stats.totalOrders} commandes au total
                      </p>
                    </div>

                    <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#1e3a4f] bg-white dark:bg-[#0e202e] p-5 space-y-1.5">
                      <p className="text-xs font-medium text-[#5e7a90] dark:text-[#8faec4]">
                        Abonnements actifs
                      </p>
                      <p className="text-2xl sm:text-3xl font-bold font-mono-num text-[#067647] dark:text-[#6ce9a6]">
                        <span className="ltr-num">{overview.stats.activeCount}</span>
                      </p>
                      <p className="text-xs text-[#5e7a90] dark:text-[#8faec4] font-mono-num">
                        {overview.stats.trialCount} en essai · {overview.stats.expiredCount} expirés
                        {suspendedCount > 0 ? ` · ${suspendedCount} suspendus` : ''}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#1e3a4f] bg-white dark:bg-[#0e202e] p-5 space-y-1.5">
                      <p className="text-xs font-medium text-[#5e7a90] dark:text-[#8faec4]">
                        Revenus abonnements
                      </p>
                      <p className="text-xl sm:text-3xl font-bold font-mono-num text-[#0f2d42] dark:text-[#e6f4fc] whitespace-nowrap">
                        <span className="ltr-num">
                          {formatMoney(overview.stats.totalSubscriptionRevenue)}
                        </span>
                      </p>
                      <p className="text-xs text-[#5e7a90] dark:text-[#8faec4] font-mono-num">
                        {overview.recentPayments.length} paiements enregistrés
                      </p>
                    </div>

                    <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#1e3a4f] bg-white dark:bg-[#0e202e] p-5 space-y-1.5">
                      <p className="text-xs font-medium text-[#5e7a90] dark:text-[#8faec4]">
                        Sécurité PIN 4 chiffres
                      </p>
                      <p className="text-2xl sm:text-3xl font-bold font-mono-num text-[#0b6fa8] dark:text-[#7cc9f2]">
                        <span className="ltr-num">{overview.stats.pinEnabledCount}</span>
                      </p>
                      <p className="text-xs text-[#5e7a90] dark:text-[#8faec4]">
                        {overview.admins.length} administrateur{overview.admins.length > 1 ? 's' : ''}
                      </p>
                    </div>
                  </div>

                  {/* Analytical Split */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
                    <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#1e3a4f] bg-white dark:bg-[#0e202e] p-5 sm:p-6 flex flex-col justify-between gap-5">
                      <div className="space-y-1">
                        <h2 className="text-base font-bold font-display text-[#0f2d42] dark:text-[#e6f4fc]">
                          Répartition des ateliers
                        </h2>
                        <p className="text-xs text-[#5e7a90] dark:text-[#8faec4]">
                          Statut actuel de chaque compte inscrit
                        </p>
                      </div>

                      <div className="h-3 rounded-full overflow-hidden bg-[#edf4f9] dark:bg-[#173042] flex">
                        {activePct > 0 && (
                          <div
                            className="bg-[#067647] dark:bg-[#49c585] h-full"
                            style={{ width: `${activePct}%` }}
                          />
                        )}
                        {trialPct > 0 && (
                          <div
                            className="bg-[#0b6fa8] dark:bg-[#7cc9f2] h-full"
                            style={{ width: `${trialPct}%` }}
                          />
                        )}
                        {expiredPct > 0 && (
                          <div
                            className="bg-[#d92d20] dark:bg-[#f07167] h-full"
                            style={{ width: `${expiredPct}%` }}
                          />
                        )}
                        {suspendedPct > 0 && (
                          <div
                            className="bg-[#7a2e0e] dark:bg-[#fdb022] h-full"
                            style={{ width: `${suspendedPct}%` }}
                          />
                        )}
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                        <div>
                          <p className="text-[#067647] dark:text-[#6ce9a6] font-semibold">
                            Actifs
                          </p>
                          <p className="font-mono-num text-lg font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
                            {overview.stats.activeCount}
                          </p>
                          <p className="font-mono-num text-[#5e7a90] dark:text-[#8faec4]">
                            {activePct}%
                          </p>
                        </div>
                        <div>
                          <p className="text-[#0b6fa8] dark:text-[#7cc9f2] font-semibold">
                            Essai 7 j
                          </p>
                          <p className="font-mono-num text-lg font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
                            {overview.stats.trialCount}
                          </p>
                          <p className="font-mono-num text-[#5e7a90] dark:text-[#8faec4]">
                            {trialPct}%
                          </p>
                        </div>
                        <div>
                          <p className="text-[#b42318] dark:text-[#ff9d9d] font-semibold">
                            Expirés
                          </p>
                          <p className="font-mono-num text-lg font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
                            {overview.stats.expiredCount}
                          </p>
                          <p className="font-mono-num text-[#5e7a90] dark:text-[#8faec4]">
                            {expiredPct}%
                          </p>
                        </div>
                        <div>
                          <p className="text-[#b54708] dark:text-[#fdb022] font-semibold">
                            Suspendus
                          </p>
                          <p className="font-mono-num text-lg font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
                            {suspendedCount}
                          </p>
                          <p className="font-mono-num text-[#5e7a90] dark:text-[#8faec4]">
                            {suspendedPct}%
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#1e3a4f] bg-white dark:bg-[#0e202e] p-5 sm:p-6 flex flex-col justify-between gap-5">
                      <div className="space-y-1">
                        <h2 className="text-base font-bold font-display text-[#0f2d42] dark:text-[#e6f4fc]">
                          Revenus par formule
                        </h2>
                        <p className="text-xs text-[#5e7a90] dark:text-[#8faec4]">
                          Cumul des 50 derniers règlements
                        </p>
                      </div>

                      <div className="space-y-3.5">
                        {(['1m', '6m', '1y'] as SubscriptionPlanId[]).map((planId) => {
                          const plan = getSubscriptionPlan(planId);
                          const stat = revenueByPlan[planId];
                          const pct = Math.round((stat.amount / maxPlanRevenue) * 100);
                          return (
                            <div key={planId} className="space-y-1">
                              <div className="flex items-baseline justify-between gap-2 text-xs">
                                <span className="font-semibold text-[#0f2d42] dark:text-[#e6f4fc]">
                                  {t(lang, plan.labelKey)}{' '}
                                  <span className="font-normal text-[#5e7a90] dark:text-[#8faec4]">
                                    · {stat.count}
                                  </span>
                                </span>
                                <span className="font-mono-num font-bold text-[#0f2d42] dark:text-[#e6f4fc] ltr-num">
                                  {formatMoney(stat.amount)}
                                </span>
                              </div>
                              <div className="h-2 rounded-full bg-[#edf4f9] dark:bg-[#173042] overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-[#0b6fa8] dark:bg-[#7cc9f2]"
                                  style={{ width: `${stat.amount > 0 ? Math.max(4, pct) : 0}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Quick Recent Workshops Preview */}
                  <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#1e3a4f] bg-white dark:bg-[#0e202e] overflow-hidden">
                    <div className="px-5 py-4 border-b border-[#e5eff6] dark:border-[#1a3447] flex items-center justify-between gap-3">
                      <h2 className="text-base font-bold font-display text-[#0f2d42] dark:text-[#e6f4fc]">
                        Ateliers récents
                      </h2>
                      <button
                        type="button"
                        onClick={() => setSection('workshops')}
                        className="text-xs font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:underline whitespace-nowrap"
                      >
                        Voir tout ({overview.workshops.length})
                      </button>
                    </div>
                    <div className="divide-y divide-[#e5eff6] dark:divide-[#1a3447]">
                      {overview.workshops.slice(0, 5).map((w) => (
                        <div
                          key={w.id}
                          className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-[#f8fbfd] dark:hover:bg-[#12293a] transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#0f2d42] dark:text-[#e6f4fc] truncate">
                              {w.atelierName || w.email}
                            </p>
                            <p className="text-xs text-[#5e7a90] dark:text-[#8faec4] truncate">
                              {w.email}
                              {w.hasPin ? ' · PIN actif' : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-3 text-xs shrink-0">
                            <span
                              className={`font-semibold whitespace-nowrap ${
                                w.status === 'suspended'
                                  ? 'text-[#b54708] dark:text-[#fdb022]'
                                  : w.status === 'active'
                                    ? 'text-[#067647] dark:text-[#6ce9a6]'
                                    : w.status === 'expired'
                                      ? 'text-[#b42318] dark:text-[#ff9d9d]'
                                      : 'text-[#0b6fa8] dark:text-[#7cc9f2]'
                              }`}
                            >
                              {w.status === 'suspended'
                                ? 'Suspendu'
                                : w.status === 'active'
                                  ? `Actif · ${formatDate(w.subscriptionExpiresAt)}`
                                  : w.status === 'expired'
                                    ? 'Expiré'
                                    : `Essai · ${w.daysLeft} j`}
                            </span>
                            <span className="font-mono-num text-[#5e7a90] dark:text-[#8faec4] whitespace-nowrap">
                              {w.ordersCount} cmd
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* ============ SECTION: WORKSHOPS ============ */}
              {section === 'workshops' && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#e7f0f6] dark:bg-[#0e202e]">
                      {(
                        [
                          { id: 'all', label: 'Tous' },
                          { id: 'active', label: 'Actifs' },
                          { id: 'trial', label: 'Essai' },
                          { id: 'expired', label: 'Expirés' },
                          { id: 'suspended', label: 'Suspendus' },
                        ] as const
                      ).map((tabItem) => (
                        <button
                          key={tabItem.id}
                          type="button"
                          onClick={() => setWorkshopStatusFilter(tabItem.id)}
                          className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                            workshopStatusFilter === tabItem.id
                              ? 'bg-white dark:bg-[#19364a] text-[#0f2d42] dark:text-[#e6f4fc] shadow-xs'
                              : 'text-[#4b677d] dark:text-[#9dbdd2] hover:text-[#0f2d42] dark:hover:text-[#e6f4fc]'
                          }`}
                        >
                          {tabItem.label}
                        </button>
                      ))}
                    </div>

                    <div className="relative w-full sm:w-72">
                      <Search
                        className="w-4 h-4 text-[#698397] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={workshopSearch}
                        onChange={(e) => setWorkshopSearch(e.target.value)}
                        placeholder="Chercher un atelier ou e-mail"
                        className="w-full min-h-[42px] ps-10 pe-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#24445a] bg-white dark:bg-[#0e202e] text-sm focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
                      />
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#1e3a4f] bg-white dark:bg-[#0e202e] overflow-hidden">
                    {filteredWorkshops.length === 0 ? (
                      <div className="p-8 text-center text-sm text-[#5e7a90] dark:text-[#8faec4]">
                        Aucun atelier ne correspond à votre recherche.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm text-start">
                          <thead className="bg-[#f8fbfd] dark:bg-[#112636] border-b border-[#e5eff6] dark:border-[#1a3447] text-xs font-semibold text-[#5e7a90] dark:text-[#8faec4]">
                            <tr>
                              <th className="px-5 py-3 text-start font-semibold">Atelier</th>
                              <th className="px-4 py-3 text-start font-semibold">Statut</th>
                              <th className="px-4 py-3 text-end font-semibold hidden md:table-cell">
                                Cmd
                              </th>
                              <th className="px-4 py-3 text-start font-semibold hidden sm:table-cell">
                                PIN
                              </th>
                              <th className="px-5 py-3 text-end font-semibold">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#e5eff6] dark:divide-[#1a3447]">
                            {filteredWorkshops.map((w) => (
                              <tr
                                key={w.id}
                                className="hover:bg-[#f8fbfd] dark:hover:bg-[#12293a] transition-colors"
                              >
                                <td className="px-5 py-3.5 align-top">
                                  <p className="font-semibold text-[#0f2d42] dark:text-[#e6f4fc]">
                                    {w.atelierName || w.email}
                                  </p>
                                  <p className="text-xs text-[#5e7a90] dark:text-[#8faec4] break-all">
                                    {w.email}
                                    {w.atelierPhone ? ` · ${w.atelierPhone}` : ''}
                                  </p>
                                </td>
                                <td className="px-4 py-3.5 align-top text-xs font-semibold">
                                  <span
                                    className={`whitespace-nowrap ${
                                      w.status === 'suspended'
                                        ? 'text-[#b54708] dark:text-[#fdb022]'
                                        : w.status === 'active'
                                          ? 'text-[#067647] dark:text-[#6ce9a6]'
                                          : w.status === 'expired'
                                            ? 'text-[#b42318] dark:text-[#ff9d9d]'
                                            : 'text-[#0b6fa8] dark:text-[#7cc9f2]'
                                    }`}
                                  >
                                    {w.status === 'suspended'
                                      ? 'Suspendu'
                                      : w.status === 'active'
                                        ? `Actif (${formatDate(w.subscriptionExpiresAt)})`
                                        : w.status === 'expired'
                                          ? 'Expiré'
                                          : `Essai (${w.daysLeft} j)`}
                                  </span>
                                  {w.status === 'suspended' && w.suspendedReason && (
                                    <p className="mt-0.5 text-[11px] font-normal text-[#5e7a90] dark:text-[#8faec4] max-w-[180px] break-words">
                                      {w.suspendedReason}
                                    </p>
                                  )}
                                </td>
                                <td className="px-4 py-3.5 align-top text-end font-mono-num text-[#355269] dark:text-[#b6d0e2] hidden md:table-cell">
                                  {w.ordersCount}
                                </td>
                                <td className="px-4 py-3.5 align-top whitespace-nowrap text-xs hidden sm:table-cell">
                                  {w.hasPin ? (
                                    <span className="font-semibold text-[#067647] dark:text-[#6ce9a6]">
                                      Actif
                                    </span>
                                  ) : (
                                    <span className="text-[#5e7a90] dark:text-[#8faec4]">
                                      Non défini
                                    </span>
                                  )}
                                </td>
                                <td className="px-5 py-3.5 align-top">
                                  <div className="flex flex-wrap justify-end gap-1.5">
                                    {(['1m', '6m', '1y'] as SubscriptionPlanId[]).map(
                                      (planId) => (
                                        <button
                                          key={planId}
                                          type="button"
                                          disabled={busyWorkshopId === w.id}
                                          onClick={() => void handleExtend(w.id, planId)}
                                          className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#c9dceb] dark:border-[#2e526b] text-xs font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#eef7fd] dark:hover:bg-[#19364a] disabled:opacity-50 whitespace-nowrap"
                                        >
                                          +{planId === '1m' ? '1 mois' : planId === '6m' ? '6 mois' : '1 an'}
                                        </button>
                                      ),
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => openCodeGeneratorFor(w.email)}
                                      className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#c9dceb] dark:border-[#2e526b] text-xs font-medium text-[#355269] dark:text-[#b6d0e2] hover:bg-[#f2f7fb] dark:hover:bg-[#19364a] inline-flex items-center gap-1 whitespace-nowrap"
                                    >
                                      <KeyRound className="w-3 h-3" />
                                      <span>Code</span>
                                    </button>
                                    {w.status === 'suspended' ? (
                                      <button
                                        type="button"
                                        disabled={busyWorkshopId === w.id}
                                        onClick={() => void handleToggleSuspend(w.id, false)}
                                        className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#b7e4c7] dark:border-[#245940] bg-[#f2fbf5] dark:bg-[#132f23] text-xs font-semibold text-[#067647] dark:text-[#6ce9a6] inline-flex items-center gap-1 disabled:opacity-50 whitespace-nowrap"
                                      >
                                        <CheckCircle2 className="w-3 h-3" />
                                        <span>Réactiver</span>
                                      </button>
                                    ) : suspendTargetId === w.id ? (
                                      <div className="w-full flex flex-wrap justify-end items-center gap-1.5 pt-1">
                                        <input
                                          type="text"
                                          value={suspendReasonInput}
                                          onChange={(e) => setSuspendReasonInput(e.target.value)}
                                          placeholder="Motif (optionnel)"
                                          className="min-h-[34px] w-44 px-2.5 py-1 rounded-lg border border-[#f1c4c1] dark:border-[#6e3030] bg-white dark:bg-[#091823] text-xs focus:outline-none focus:ring-2 focus:ring-[#b54708]"
                                        />
                                        <button
                                          type="button"
                                          disabled={busyWorkshopId === w.id}
                                          onClick={() =>
                                            void handleToggleSuspend(
                                              w.id,
                                              true,
                                              suspendReasonInput,
                                            )
                                          }
                                          className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#b54708] text-white text-xs font-semibold whitespace-nowrap"
                                        >
                                          Stopper
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setSuspendTargetId(null);
                                            setSuspendReasonInput('');
                                          }}
                                          className="min-h-[34px] px-2 py-1 rounded-lg border border-[#c9dceb] dark:border-[#2e526b] text-xs font-medium whitespace-nowrap"
                                        >
                                          Annuler
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSuspendTargetId(w.id);
                                          setSuspendReasonInput('');
                                        }}
                                        className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#f3d1a9] dark:border-[#6e4f1e] text-xs font-semibold text-[#b54708] dark:text-[#fdb022] hover:bg-[#fffaeb] dark:hover:bg-[#33240f] inline-flex items-center gap-1 whitespace-nowrap"
                                      >
                                        <Ban className="w-3 h-3" />
                                        <span>Suspendre</span>
                                      </button>
                                    )}
                                    {w.hasPin &&
                                      (confirmClearPinId === w.id ? (
                                        <>
                                          <button
                                            type="button"
                                            disabled={busyWorkshopId === w.id}
                                            onClick={() => void handleClearUserPin(w.id)}
                                            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#b42318] text-white text-xs font-semibold whitespace-nowrap"
                                          >
                                            Confirmer
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setConfirmClearPinId(null)}
                                            className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#c9dceb] dark:border-[#2e526b] text-xs font-medium whitespace-nowrap"
                                          >
                                            Annuler
                                          </button>
                                        </>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => setConfirmClearPinId(w.id)}
                                          className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#f1c4c1] dark:border-[#6e3030] text-xs font-semibold text-[#b42318] dark:text-[#ff9d9d] hover:bg-[#fef3f2] dark:hover:bg-[#3a1a1a] whitespace-nowrap"
                                        >
                                          Reset PIN
                                        </button>
                                      ))}
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ============ SECTION: PAYMENTS ============ */}
              {section === 'payments' && (
                <div className="space-y-6">
                  {/* Pending activation requests queue */}
                  <div className="rounded-2xl border border-[#f2dc7e] dark:border-[#635312] bg-[#fffdf0] dark:bg-[#1f1c0e] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <h2 className="text-base font-bold font-display text-[#0f2d42] dark:text-[#e6f4fc] flex items-center gap-2">
                          <Clock className="w-4 h-4 text-[#b54708] dark:text-[#fec84b]" />
                          <span>Demandes d’activation en attente</span>
                        </h2>
                        <p className="text-xs text-[#5e7a90] dark:text-[#b6d0e2]">
                          Vérifiez le dépôt reçu sur MTN MoMo ou Orange Money avant d’activer l’abonnement.
                        </p>
                      </div>
                      <span className="font-mono-num text-sm font-bold text-[#b54708] dark:text-[#fec84b]">
                        {pendingPayments.length}
                      </span>
                    </div>

                    {pendingPayments.length === 0 ? (
                      <p className="text-sm text-[#5e7a90] dark:text-[#9dbdd2]">
                        Aucune demande en attente de validation.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#efe09c] dark:divide-[#443b15]">
                        {pendingPayments.map((p) => {
                          const busy = busyPaymentId === p.id;
                          return (
                            <div
                              key={p.id}
                              className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <PaymentMethodBrandIcon
                                  id={p.method}
                                  className="w-10 h-10 shrink-0 rounded-xl"
                                />
                                <div className="min-w-0">
                                  <p className="font-semibold text-sm text-[#0f2d42] dark:text-[#e6f4fc] truncate">
                                    {p.atelierName || p.userEmail} ·{' '}
                                    <span className="font-mono-num ltr-num">
                                      {formatMoney(p.amount)}
                                    </span>
                                  </p>
                                  <p className="text-xs text-[#5e7a90] dark:text-[#b6d0e2] flex flex-wrap gap-x-1.5">
                                    <span>{t(lang, getSubscriptionPlan(p.plan).labelKey)}</span>
                                    <span aria-hidden="true">·</span>
                                    <span>{getPaymentMethodLabel(lang, p.method)}</span>
                                    {p.phone && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="font-mono-num ltr-num">
                                          {formatPhoneDisplay(p.phone)}
                                        </span>
                                      </>
                                    )}
                                    <span aria-hidden="true">·</span>
                                    <span className="font-mono-num ltr-num">{p.reference}</span>
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handlePaymentDecision(p.id, 'approve')}
                                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#067647] hover:bg-[#05603a] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60 whitespace-nowrap cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                                  <span>{busy ? '...' : 'Activer'}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handlePaymentDecision(p.id, 'reject')}
                                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#f1c4c1] dark:border-[#6e3030] bg-white dark:bg-[#2a1717] text-[#b42318] dark:text-[#ff9d9d] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#fef3f2] dark:hover:bg-[#3a1a1a] disabled:opacity-60 whitespace-nowrap cursor-pointer"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  <span>Refuser</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Editable deposit / mediator numbers card */}
                  <form
                    onSubmit={(e) => void handleSaveDepositSettings(e)}
                    className="rounded-2xl border border-[#d9e6f0] dark:border-[#1e3a4f] bg-white dark:bg-[#0e202e] p-5 sm:p-6 space-y-5"
                  >
                    <div className="space-y-1">
                      <h2 className="text-base font-bold font-display text-[#0f2d42] dark:text-[#e6f4fc]">
                        Numéros de dépôt (MTN MoMo &amp; Orange Money)
                      </h2>
                      <p className="text-xs text-[#5e7a90] dark:text-[#8faec4]">
                        Ces numéros sont affichés à tous les tailleurs dans la page Abonnement en cas d’échec du paiement automatique.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* MTN fields */}
                      <div className="rounded-xl border border-[#f0d878] dark:border-[#635312] bg-[#fffdf0] dark:bg-[#201c0b] p-4 space-y-3">
                        <div className="flex items-center gap-2.5">
                          <PaymentMethodBrandIcon id="mtn_momo" className="w-8 h-8 rounded-lg" />
                          <span className="text-sm font-bold text-[#8c6b00] dark:text-[#ffd84d]">
                            MTN Mobile Money
                          </span>
                        </div>
                        <label className="block space-y-1">
                          <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
                            Numéro MTN
                          </span>
                          <input
                            type="tel"
                            value={depositForm.mtnNumber}
                            onChange={(e) =>
                              setDepositForm((prev) => ({ ...prev, mtnNumber: e.target.value }))
                            }
                            placeholder="651510060"
                            className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#dfd28f] dark:border-[#635312] bg-white dark:bg-[#0e202e] text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-[#D9A600]"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
                            Nom du bénéficiaire MTN
                          </span>
                          <input
                            type="text"
                            value={depositForm.mtnName}
                            onChange={(e) =>
                              setDepositForm((prev) => ({ ...prev, mtnName: e.target.value }))
                            }
                            placeholder="Fallonne Kelvine"
                            className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#dfd28f] dark:border-[#635312] bg-white dark:bg-[#0e202e] text-sm focus:outline-none focus:ring-2 focus:ring-[#D9A600]"
                          />
                        </label>
                      </div>

                      {/* Orange fields */}
                      <div className="rounded-xl border border-[#ffd0a6] dark:border-[#633c18] bg-[#fff8f1] dark:bg-[#1f1610] p-4 space-y-3">
                        <div className="flex items-center gap-2.5">
                          <PaymentMethodBrandIcon id="orange_money" className="w-8 h-8 rounded-lg" />
                          <span className="text-sm font-bold text-[#c45500] dark:text-[#ffaa5c]">
                            Orange Money
                          </span>
                        </div>
                        <label className="block space-y-1">
                          <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
                            Numéro Orange
                          </span>
                          <input
                            type="tel"
                            value={depositForm.orangeNumber}
                            onChange={(e) =>
                              setDepositForm((prev) => ({ ...prev, orangeNumber: e.target.value }))
                            }
                            placeholder="640650009"
                            className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#f5c294] dark:border-[#633c18] bg-white dark:bg-[#0e202e] text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-[#FF7900]"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
                            Nom du bénéficiaire Orange
                          </span>
                          <input
                            type="text"
                            value={depositForm.orangeName}
                            onChange={(e) =>
                              setDepositForm((prev) => ({ ...prev, orangeName: e.target.value }))
                            }
                            placeholder="Fallonne Kelvine"
                            className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#f5c294] dark:border-[#633c18] bg-white dark:bg-[#0e202e] text-sm focus:outline-none focus:ring-2 focus:ring-[#FF7900]"
                          />
                        </label>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
                          WhatsApp support / preuve de dépôt (optionnel)
                        </span>
                        <input
                          type="tel"
                          value={depositForm.whatsappNumber}
                          onChange={(e) =>
                            setDepositForm((prev) => ({
                              ...prev,
                              whatsappNumber: e.target.value,
                            }))
                          }
                          placeholder="651510060"
                          className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#24445a] bg-[#f8fbfd] dark:bg-[#091823] text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
                          Consigne affichée aux tailleurs (optionnel)
                        </span>
                        <input
                          type="text"
                          value={depositForm.note}
                          onChange={(e) =>
                            setDepositForm((prev) => ({ ...prev, note: e.target.value }))
                          }
                          placeholder="Ex. Envoyez la capture sur WhatsApp pour activation rapide."
                          className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#24445a] bg-[#f8fbfd] dark:bg-[#091823] text-sm focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
                        />
                      </label>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={savingDepositSettings}
                        className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-sm font-bold inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                      >
                        <Save className="w-4 h-4" />
                        <span>
                          {savingDepositSettings
                            ? 'Enregistrement...'
                            : 'Enregistrer les numéros'}
                        </span>
                      </button>
                    </div>
                  </form>

                  {/* Filter bar + full ledger */}
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="grid grid-cols-4 sm:flex items-center gap-1 p-1 rounded-xl bg-[#e7f0f6] dark:bg-[#0e202e]">
                        {(
                          [
                            { id: 'all', label: 'Toutes' },
                            { id: '1m', label: '1 mois' },
                            { id: '6m', label: '6 mois' },
                            { id: '1y', label: '1 an' },
                          ] as const
                        ).map((tabItem) => (
                          <button
                            key={tabItem.id}
                            type="button"
                            onClick={() => setPaymentPlanFilter(tabItem.id)}
                            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                              paymentPlanFilter === tabItem.id
                                ? 'bg-white dark:bg-[#19364a] text-[#0f2d42] dark:text-[#e6f4fc] shadow-xs'
                                : 'text-[#4b677d] dark:text-[#9dbdd2] hover:text-[#0f2d42] dark:hover:text-[#e6f4fc]'
                            }`}
                          >
                            {tabItem.label}
                          </button>
                        ))}
                      </div>

                      <div className="relative w-full sm:w-72">
                        <Search
                          className="w-4 h-4 text-[#698397] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                        <input
                          type="search"
                          value={paymentSearch}
                          onChange={(e) => setPaymentSearch(e.target.value)}
                          placeholder="Référence, atelier ou e-mail"
                          className="w-full min-h-[42px] ps-10 pe-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#24445a] bg-white dark:bg-[#0e202e] text-sm focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
                        />
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#1e3a4f] bg-white dark:bg-[#0e202e] overflow-hidden">
                      {filteredPayments.length === 0 ? (
                        <div className="p-8 text-center text-sm text-[#5e7a90] dark:text-[#8faec4]">
                          Aucun paiement enregistré pour ce filtre.
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm text-start">
                            <thead className="bg-[#f8fbfd] dark:bg-[#112636] border-b border-[#e5eff6] dark:border-[#1a3447] text-xs font-semibold text-[#5e7a90] dark:text-[#8faec4]">
                              <tr>
                                <th className="px-5 py-3 text-start font-semibold">Atelier</th>
                                <th className="px-4 py-3 text-start font-semibold">Formule</th>
                                <th className="px-4 py-3 text-start font-semibold">Statut</th>
                                <th className="px-4 py-3 text-start font-semibold hidden md:table-cell">
                                  Méthode
                                </th>
                                <th className="px-4 py-3 text-start font-semibold hidden lg:table-cell">
                                  Référence
                                </th>
                                <th className="px-4 py-3 text-start font-semibold hidden sm:table-cell">
                                  Date
                                </th>
                                <th className="px-5 py-3 text-end font-semibold">Montant</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#e5eff6] dark:divide-[#1a3447]">
                              {filteredPayments.map((p) => {
                                const isPending = p.status === 'pending';
                                const isRejected = p.status === 'rejected';
                                return (
                                  <tr
                                    key={p.id}
                                    className="hover:bg-[#f8fbfd] dark:hover:bg-[#12293a] transition-colors"
                                  >
                                    <td className="px-5 py-3.5">
                                      <p className="font-semibold text-[#0f2d42] dark:text-[#e6f4fc]">
                                        {p.atelierName || p.userEmail}
                                      </p>
                                      <p className="text-xs text-[#5e7a90] dark:text-[#8faec4] truncate max-w-[240px]">
                                        {p.userEmail}
                                      </p>
                                    </td>
                                    <td className="px-4 py-3.5 whitespace-nowrap text-xs font-medium text-[#355269] dark:text-[#b6d0e2]">
                                      {t(lang, getSubscriptionPlan(p.plan).labelKey)}
                                    </td>
                                    <td className="px-4 py-3.5 whitespace-nowrap text-xs font-semibold">
                                      {isPending ? (
                                        <span className="inline-flex items-center gap-1 text-[#b54708] dark:text-[#fec84b]">
                                          <Clock className="w-3.5 h-3.5 shrink-0" />
                                          <span>En attente</span>
                                        </span>
                                      ) : isRejected ? (
                                        <span className="inline-flex items-center gap-1 text-[#b42318] dark:text-[#f97066]">
                                          <XCircle className="w-3.5 h-3.5 shrink-0" />
                                          <span>Refusé</span>
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center gap-1 text-[#067647] dark:text-[#6ce9a6]">
                                          <Check className="w-3.5 h-3.5 shrink-0 stroke-[2.5]" />
                                          <span>Activé</span>
                                        </span>
                                      )}
                                    </td>
                                    <td className="px-4 py-3.5 whitespace-nowrap text-xs text-[#5e7a90] dark:text-[#8faec4] hidden md:table-cell">
                                      {getPaymentMethodLabel(lang, p.method)}
                                    </td>
                                    <td className="px-4 py-3.5 whitespace-nowrap text-xs font-mono-num text-[#5e7a90] dark:text-[#8faec4] hidden lg:table-cell">
                                      {p.reference}
                                    </td>
                                    <td className="px-4 py-3.5 whitespace-nowrap text-xs font-mono-num text-[#5e7a90] dark:text-[#8faec4] hidden sm:table-cell">
                                      {formatDate(p.createdAt)}
                                    </td>
                                    <td
                                      className={`px-5 py-3.5 text-end font-mono-num font-bold whitespace-nowrap ltr-num ${
                                        isPending
                                          ? 'text-[#b54708] dark:text-[#fec84b]'
                                          : isRejected
                                            ? 'text-[#698397] line-through'
                                            : 'text-[#067647] dark:text-[#6ce9a6]'
                                      }`}
                                    >
                                      {formatMoney(p.amount)}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* ============ SECTION: AUTH CODES ============ */}
              {section === 'codes' && (
                <div className="space-y-6">
                  <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#1e3a4f] bg-white dark:bg-[#0e202e] p-5 sm:p-6 space-y-5">
                    <div className="space-y-1">
                      <h2 className="text-base font-bold font-display text-[#0f2d42] dark:text-[#e6f4fc]">
                        Générer un code d’authentification
                      </h2>
                      <p className="text-sm text-[#5e7a90] dark:text-[#8faec4] leading-relaxed">
                        Créez un code unique à 6 chiffres (valable 15 minutes) pour connecter un tailleur ou lui permettre de réinitialiser son code PIN à 4 chiffres.
                      </p>
                    </div>

                    <form onSubmit={(e) => void handleGenerateCode(e)} className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                        <label className="md:col-span-6 block space-y-1.5">
                          <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
                            Adresse e-mail du compte
                          </span>
                          <input
                            type="email"
                            value={codeEmail}
                            onChange={(e) => {
                              setCodeEmail(e.target.value);
                              if (codeFormError) setCodeFormError(null);
                            }}
                            placeholder="atelier@gmail.com"
                            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#24445a] bg-[#f8fbfd] dark:bg-[#091823] text-sm focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
                          />
                        </label>

                        <label className="md:col-span-3 block space-y-1.5">
                          <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
                            Usage
                          </span>
                          <select
                            value={codePurpose}
                            onChange={(e) =>
                              setCodePurpose(
                                e.target.value === 'pin_reset' ? 'pin_reset' : 'login',
                              )
                            }
                            className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#24445a] bg-[#f8fbfd] dark:bg-[#091823] text-sm focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
                          >
                            <option value="login">Connexion unique</option>
                            <option value="pin_reset">Réinitialiser le PIN</option>
                          </select>
                        </label>

                        <div className="md:col-span-3 flex items-end">
                          <button
                            type="submit"
                            disabled={generatingCode}
                            className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60 whitespace-nowrap"
                          >
                            <KeyRound className="w-4 h-4" />
                            <span>{generatingCode ? 'Création...' : 'Générer'}</span>
                          </button>
                        </div>
                      </div>

                      {overview.emailDeliveryConfigured ? (
                        <label className="flex items-center gap-2 text-xs text-[#355269] dark:text-[#b6d0e2] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={sendCodeByEmail}
                            onChange={(e) => setSendCodeByEmail(e.target.checked)}
                            className="w-4 h-4 rounded border-[#b9d9ea] text-[#0b6fa8]"
                          />
                          <span>Envoyer aussi ce code automatiquement par e-mail</span>
                        </label>
                      ) : (
                        <p className="text-xs text-[#5e7a90] dark:text-[#8faec4]">
                          Envoi automatique par e-mail non configuré (ajoutez <span className="font-mono-num">RESEND_API_KEY</span> dans les secrets). Vous pouvez copier ou envoyer le code via WhatsApp ci-dessous.
                        </p>
                      )}

                      {codeFormError && (
                        <div
                          role="alert"
                          className="rounded-xl border border-[#f5c2c0] dark:border-[#7a2a2a] bg-[#fef3f2] dark:bg-[#3a1a1a] px-3.5 py-2.5 text-sm font-medium text-[#b42318] dark:text-[#ffb4ab]"
                        >
                          {codeFormError}
                        </div>
                      )}
                    </form>

                    {generatedCode && (
                      <div className="rounded-2xl border border-[#a9d5ee] dark:border-[#2c5d7c] bg-[#f0f8fe] dark:bg-[#10293a] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-1">
                          <p className="text-xs font-semibold text-[#0b6fa8] dark:text-[#7cc9f2]">
                            Code à usage unique pour {generatedCode.email}
                          </p>
                          <p
                            dir="ltr"
                            className="font-mono-num text-3xl sm:text-4xl font-bold tracking-[0.25em] text-[#0f2d42] dark:text-[#e6f4fc]"
                          >
                            {generatedCode.code}
                          </p>
                          <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2]">
                            Expire à {formatDateTime(generatedCode.expiresAt)}
                            {generatedCode.emailed ? ' · Envoyé par e-mail' : ' · Affiché une seule fois'}
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleCopyCode(generatedCode.code)}
                            className="min-h-[42px] px-4 py-2 rounded-xl bg-white dark:bg-[#163449] border border-[#b9d9ea] dark:border-[#2f5b77] text-sm font-semibold text-[#0f2d42] dark:text-[#e6f4fc] inline-flex items-center gap-2 whitespace-nowrap"
                          >
                            {copiedCode ? (
                              <Check className="w-4 h-4 text-[#067647]" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                            <span>{copiedCode ? 'Copié' : 'Copier'}</span>
                          </button>

                          {(() => {
                            const targetWorkshop = overview.workshops.find(
                              (w) =>
                                normalizeAdminEmail(w.email) ===
                                normalizeAdminEmail(generatedCode.email),
                            );
                            const waUrl = buildWhatsAppUrl(
                              targetWorkshop?.atelierPhone || '',
                              `Voici votre code d'authentification Cahier du tailleur : ${generatedCode.code}\nCompte : ${generatedCode.email}\nValable 15 minutes (usage unique).`,
                            );
                            if (!waUrl) return null;
                            return (
                              <a
                                href={waUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#067647] hover:bg-[#055f39] text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap"
                              >
                                <MessageCircle className="w-4 h-4" />
                                <span>WhatsApp</span>
                              </a>
                            );
                          })()}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Audit table (never exposes raw codes) */}
                  <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#1e3a4f] bg-white dark:bg-[#0e202e] overflow-hidden">
                    <div className="px-5 py-4 border-b border-[#e5eff6] dark:border-[#1a3447]">
                      <h3 className="text-base font-bold font-display text-[#0f2d42] dark:text-[#e6f4fc]">
                        Historique des codes
                      </h3>
                    </div>
                    {overview.authCodes.length === 0 ? (
                      <div className="p-8 text-center text-sm text-[#5e7a90] dark:text-[#8faec4]">
                        Aucun code généré pour le moment.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm text-start">
                          <thead className="bg-[#f8fbfd] dark:bg-[#112636] border-b border-[#e5eff6] dark:border-[#1a3447] text-xs font-semibold text-[#5e7a90] dark:text-[#8faec4]">
                            <tr>
                              <th className="px-5 py-3 text-start font-semibold">Compte</th>
                              <th className="px-4 py-3 text-start font-semibold">Usage</th>
                              <th className="px-4 py-3 text-start font-semibold hidden sm:table-cell">
                                Canal
                              </th>
                              <th className="px-4 py-3 text-start font-semibold">Statut</th>
                              <th className="px-5 py-3 text-end font-semibold hidden md:table-cell">
                                Créé le
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#e5eff6] dark:divide-[#1a3447]">
                            {overview.authCodes.map((c) => (
                              <tr key={c.id}>
                                <td className="px-5 py-3 font-medium text-[#0f2d42] dark:text-[#e6f4fc] break-all">
                                  {c.email}
                                </td>
                                <td className="px-4 py-3 text-xs text-[#355269] dark:text-[#b6d0e2] whitespace-nowrap">
                                  {c.purpose === 'pin_reset'
                                    ? 'Reset PIN'
                                    : 'Connexion'}
                                </td>
                                <td className="px-4 py-3 text-xs text-[#5e7a90] dark:text-[#8faec4] whitespace-nowrap hidden sm:table-cell">
                                  {c.deliveryMethod === 'email' ? 'E-mail' : 'Admin'}
                                </td>
                                <td className="px-4 py-3 text-xs font-semibold whitespace-nowrap">
                                  <span
                                    className={
                                      c.status === 'active'
                                        ? 'text-[#0b6fa8] dark:text-[#7cc9f2]'
                                        : c.status === 'used'
                                          ? 'text-[#067647] dark:text-[#6ce9a6]'
                                          : c.status === 'locked'
                                            ? 'text-[#b42318] dark:text-[#ff9d9d]'
                                            : 'text-[#5e7a90] dark:text-[#8faec4]'
                                    }
                                  >
                                    {c.status === 'active'
                                      ? 'Actif'
                                      : c.status === 'used'
                                        ? 'Utilisé'
                                        : c.status === 'locked'
                                          ? 'Bloqué'
                                          : 'Expiré'}
                                  </span>
                                </td>
                                <td className="px-5 py-3 text-end text-xs font-mono-num text-[#5e7a90] dark:text-[#8faec4] whitespace-nowrap hidden md:table-cell">
                                  {formatDateTime(c.createdAt)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ============ SECTION: ADMINISTRATORS ============ */}
              {section === 'admins' && (
                <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#1e3a4f] bg-white dark:bg-[#0e202e] overflow-hidden">
                  <div className="px-5 py-4 border-b border-[#e5eff6] dark:border-[#1a3447] space-y-1">
                    <h2 className="text-base font-bold font-display text-[#0f2d42] dark:text-[#e6f4fc]">
                      Équipe d’administration ({overview.admins.length})
                    </h2>
                    <p className="text-xs text-[#5e7a90] dark:text-[#8faec4]">
                      Les administrateurs se connectent via Google, leur code PIN 4 chiffres ou un code unique.
                    </p>
                  </div>

                  <form
                    onSubmit={(e) => void handleAddAdmin(e)}
                    className="p-5 border-b border-[#e5eff6] dark:border-[#1a3447] space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        type="email"
                        autoComplete="email"
                        value={newAdminEmail}
                        onChange={(e) => {
                          setNewAdminEmail(e.target.value);
                          if (adminFormError) setAdminFormError(null);
                        }}
                        placeholder={t(lang, 'Adresse e-mail Google')}
                        aria-label={t(lang, 'Adresse e-mail Google')}
                        className="flex-1 min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#c9dceb] dark:border-[#24445a] bg-[#f8fbfd] dark:bg-[#091823] text-sm focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
                      />
                      <button
                        type="submit"
                        disabled={addingAdmin}
                        className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60 whitespace-nowrap shrink-0"
                      >
                        <UserPlus className="w-4 h-4" />
                        <span>{t(lang, 'Ajouter')}</span>
                      </button>
                    </div>
                    {adminFormError && (
                      <div
                        role="alert"
                        className="rounded-xl border border-[#f5c2c0] dark:border-[#7a2a2a] bg-[#fef3f2] dark:bg-[#3a1a1a] px-3.5 py-2.5 text-sm font-medium text-[#b42318] dark:text-[#ffb4ab]"
                      >
                        {adminFormError}
                      </div>
                    )}
                  </form>

                  <div className="divide-y divide-[#e5eff6] dark:divide-[#1a3447]">
                    {overview.admins.map((adm) => {
                      const isSelf =
                        normalizeAdminEmail(account.email) ===
                        normalizeAdminEmail(adm.email);
                      const canRemove =
                        adm.source === 'db' && adm.id !== null && !isSelf;

                      return (
                        <div
                          key={adm.email}
                          className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              aria-hidden="true"
                              className="w-9 h-9 rounded-full bg-[#e8f3fb] dark:bg-[#18384e] text-[#0b6fa8] dark:text-[#7cc9f2] flex items-center justify-center text-sm font-bold uppercase shrink-0"
                            >
                              {adm.email.charAt(0)}
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#0f2d42] dark:text-[#e6f4fc] break-all">
                                {adm.email}
                              </p>
                              <p className="text-xs text-[#5e7a90] dark:text-[#8faec4]">
                                {adm.source === 'owner'
                                  ? t(lang, 'Propriétaire principal')
                                  : adm.source === 'env'
                                    ? t(lang, 'Configuration serveur')
                                    : adm.addedBy
                                      ? `${t(lang, 'Ajouté par')} ${adm.addedBy}`
                                      : t(lang, 'Administrateurs')}
                                {adm.createdAt ? ` · ${formatDate(adm.createdAt)}` : ''}
                              </p>
                            </div>
                          </div>

                          {canRemove && adm.id !== null && (
                            <div className="flex items-center gap-2 shrink-0">
                              {confirmRemoveId === adm.id ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={removingAdminId === adm.id}
                                    onClick={() => void handleRemoveAdmin(adm.id!)}
                                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#b42318] hover:bg-[#912018] text-white text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
                                  >
                                    {t(lang, 'Confirmer')}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmRemoveId(null)}
                                    className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#c9dceb] dark:border-[#2e526b] text-xs font-medium whitespace-nowrap"
                                  >
                                    {t(lang, 'Annuler')}
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmRemoveId(adm.id)}
                                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#f1c4c1] dark:border-[#6e3030] text-xs font-semibold text-[#b42318] dark:text-[#ff9d9d] hover:bg-[#fef3f2] dark:hover:bg-[#3a1a1a] inline-flex items-center gap-1.5 whitespace-nowrap"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>{t(lang, 'Retirer')}</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ============ SECTION: SECURITY & PIN ============ */}
              {section === 'security' && (
                <div className="space-y-6 max-w-3xl">
                  <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#1e3a4f] bg-white dark:bg-[#0e202e] p-5 sm:p-6">
                    <PinSettingsSection
                      hasPin={hasPin}
                      pinUpdatedAt={pinUpdatedAt}
                      authMethod={account.authMethod}
                      userEmail={account.email}
                      onPinUpdated={onPinUpdated}
                      onFeedback={onFeedback}
                    />
                  </div>

                  <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#1e3a4f] bg-white dark:bg-[#0e202e] p-5 sm:p-6 space-y-4">
                    <h3 className="text-base font-bold font-display text-[#0f2d42] dark:text-[#e6f4fc]">
                      État de la sécurité
                    </h3>
                    <div className="divide-y divide-[#e5eff6] dark:divide-[#1a3447] text-sm">
                      <div className="py-3 flex items-center justify-between gap-4">
                        <span className="text-[#4b677d] dark:text-[#9dbdd2]">
                          Session active
                        </span>
                        <span className="font-semibold text-[#0f2d42] dark:text-[#e6f4fc]">
                          {account.authMethod === 'pin'
                            ? 'Code PIN 4 chiffres'
                            : account.authMethod === 'code'
                              ? 'Code d’authentification unique'
                              : 'Google Sign-In'}
                        </span>
                      </div>
                      <div className="py-3 flex items-center justify-between gap-4">
                        <span className="text-[#4b677d] dark:text-[#9dbdd2]">
                          Envoi automatique des codes par e-mail
                        </span>
                        <span
                          className={`font-semibold whitespace-nowrap ${
                            overview.emailDeliveryConfigured
                              ? 'text-[#067647] dark:text-[#6ce9a6]'
                              : 'text-[#b54708] dark:text-[#fdb022]'
                          }`}
                        >
                          {overview.emailDeliveryConfigured
                            ? 'Configuré'
                            : 'Non configuré'}
                        </span>
                      </div>
                      <div className="py-3 flex items-center justify-between gap-4">
                        <span className="text-[#4b677d] dark:text-[#9dbdd2]">
                          Protection anti-essai
                        </span>
                        <span className="font-semibold text-[#067647] dark:text-[#6ce9a6]">
                          Verrouillage après 5 erreurs (15 min)
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : null}
        </main>
      </div>
    </div>
  );
}
