import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Globe,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageCircle,
  Moon,
  Plus,
  ReceiptText,
  RefreshCw,
  Save,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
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
import { buildCsvContent, downloadCsvFile } from '../utils/adminExport';
import { ManualAuthCard } from './ManualAuthCard';
import { PinSettingsSection } from './PinSettingsSection';
import { PaymentMethodBrandIcon } from './PaymentMethodIcons';
import {
  AdminWorkshopDrawer,
  type AdminWorkshop,
} from './AdminWorkshopDrawer';
import { AdminCreateWorkshopModal } from './AdminCreateWorkshopModal';
import { AdminAgentsSection } from './AdminAgentsSection';
import { AdminMapSection } from './AdminMapSection';
import { AdminUpdatesSection } from './AdminUpdatesSection';

export interface ActiveSessionAccount {
  uid: string;
  email: string;
  authMethod: 'firebase' | 'pin' | 'code';
  role?: 'owner' | 'employee';
  employeeId?: number;
  employeeName?: string;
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

interface AdminDiagnostics {
  dbOk: boolean;
  latencyMs: number;
  checkedAt: string;
  counts: {
    workshops: number;
    orders: number;
    lots: number;
    employees: number;
    activeSessions: number;
    expiredSessions: number;
    pendingPayments: number;
    cleanupableCodes: number;
  };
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
  | 'map'
  | 'updates'
  | 'agents'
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

function workshopStatusText(w: AdminWorkshop): { text: string; tone: string } {
  if (w.status === 'suspended') {
    return { text: 'Suspendu', tone: 'text-[#b42318] dark:text-[#ffb4ab]' };
  }
  if (w.status === 'active') {
    const planLabel = w.subscriptionPlan
      ? t('fr', getSubscriptionPlan(w.subscriptionPlan).labelKey)
      : 'Actif';
    return {
      text: `Actif · ${planLabel} (${w.daysLeft} j)`,
      tone: 'text-[#067647] dark:text-[#6ce9a6]',
    };
  }
  if (w.status === 'trial') {
    return {
      text: `Essai (${w.daysLeft} j)`,
      tone: 'text-[#0b6fa8] dark:text-[#7cc9f2]',
    };
  }
  return { text: 'Expiré', tone: 'text-[#b54708] dark:text-[#fdb022]' };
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

  // Workshop drawer & create modal
  const [selectedWorkshopId, setSelectedWorkshopId] = useState<number | null>(null);
  const [createWorkshopOpen, setCreateWorkshopOpen] = useState(false);
  const [creatingWorkshop, setCreatingWorkshop] = useState(false);

  // Filters
  const [workshopSearch, setWorkshopSearch] = useState('');
  const [workshopStatusFilter, setWorkshopStatusFilter] = useState<
    'all' | 'active' | 'trial' | 'expired' | 'suspended'
  >('all');
  const [paymentSearch, setPaymentSearch] = useState('');
  const [paymentPlanFilter, setPaymentPlanFilter] = useState<
    'all' | SubscriptionPlanId
  >('all');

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

  // Diagnostics & Maintenance
  const [diagnostics, setDiagnostics] = useState<AdminDiagnostics | null>(null);
  const [loadingDiagnostics, setLoadingDiagnostics] = useState(false);
  const [cleaningUp, setCleaningUp] = useState(false);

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
      const payload = (await res.json()) as AdminOverview;
      setOverview(payload);
      if (payload.paymentSettings) {
        setDepositForm({
          ...DEFAULT_PAYMENT_SETTINGS,
          ...payload.paymentSettings,
        });
      }
    } catch {
      setErrorCode(500);
    } finally {
      setLoading(false);
    }
  }, [account]);

  const loadDiagnostics = useCallback(async () => {
    if (!account) return;
    setLoadingDiagnostics(true);
    try {
      const res = await authFetch('/api/admin/diagnostics');
      if (res.ok) {
        const data = (await res.json()) as AdminDiagnostics;
        setDiagnostics(data);
      }
    } catch {
      // ignore offline
    } finally {
      setLoadingDiagnostics(false);
    }
  }, [account]);

  useEffect(() => {
    if (!account) {
      setOverview(null);
      setErrorCode(null);
      setDiagnostics(null);
      return;
    }
    void loadOverview();
  }, [account, loadOverview]);

  useEffect(() => {
    if (section === 'security' && account && !diagnostics) {
      void loadDiagnostics();
    }
  }, [section, account, diagnostics, loadDiagnostics]);

  const selectedWorkshop = useMemo(
    () => overview?.workshops.find((w) => w.id === selectedWorkshopId) ?? null,
    [overview, selectedWorkshopId],
  );

  const pendingPayments = useMemo(
    () => (overview?.recentPayments ?? []).filter((p) => p.status === 'pending'),
    [overview],
  );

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
        w.atelierPhone.toLowerCase().includes(q) ||
        (w.recruitedByAgentName ?? '').toLowerCase().includes(q) ||
        (w.recruitedByAgentCode ?? '').toLowerCase().includes(q)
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
        p.reference.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q)
      );
    });
  }, [overview, paymentSearch, paymentPlanFilter]);

  // --- Admin Actions ---

  const handleCreateWorkshop = async (input: {
    email: string;
    atelierName: string;
    atelierPhone: string;
    lang: string;
    pin: string;
    initialPlan: 'trial' | SubscriptionPlanId;
  }): Promise<boolean> => {
    setCreatingWorkshop(true);
    try {
      const res = await authFetch('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      const body = (await res.json().catch(() => ({}))) as AdminOverview & {
        error?: string;
      };
      if (!res.ok) {
        onFeedback(body.error || 'Impossible de créer cet atelier.', true);
        return false;
      }
      setOverview(body);
      onFeedback(`Atelier « ${input.atelierName} » créé avec succès.`);
      return true;
    } catch {
      onFeedback('Erreur réseau.', true);
      return false;
    } finally {
      setCreatingWorkshop(false);
    }
  };

  const handleExtendSubscription = async (
    userId: number,
    action: SubscriptionPlanId | 'trial_reset' | 'expire' | 'custom_days',
    days?: number,
  ) => {
    setBusyWorkshopId(userId);
    try {
      const res = await authFetch(`/api/admin/users/${userId}/subscription`, {
        method: 'PATCH',
        body: JSON.stringify({ action, ...(days ? { days } : {}) }),
      });
      const body = (await res.json().catch(() => ({}))) as AdminOverview & {
        error?: string;
      };
      if (!res.ok) {
        onFeedback(body.error || 'Impossible de mettre à jour l’abonnement.', true);
        return;
      }
      setOverview(body);
      onFeedback('Abonnement mis à jour.');
    } catch {
      onFeedback('Erreur réseau.', true);
    } finally {
      setBusyWorkshopId(null);
    }
  };

  const handleSetSuspended = async (
    userId: number,
    suspended: boolean,
    reason = '',
  ) => {
    setBusyWorkshopId(userId);
    try {
      const res = await authFetch(`/api/admin/users/${userId}/suspend`, {
        method: 'PATCH',
        body: JSON.stringify({ suspended, reason }),
      });
      const body = (await res.json().catch(() => ({}))) as AdminOverview & {
        error?: string;
      };
      if (!res.ok) {
        onFeedback(body.error || 'Action impossible.', true);
        return;
      }
      setOverview(body);
      onFeedback(suspended ? 'Atelier suspendu.' : 'Atelier réactivé.');
    } catch {
      onFeedback('Erreur réseau.', true);
    } finally {
      setBusyWorkshopId(null);
    }
  };

  const handleSetWorkshopPin = async (userId: number, pin: string): Promise<boolean> => {
    setBusyWorkshopId(userId);
    try {
      const res = await authFetch(`/api/admin/users/${userId}/pin`, {
        method: 'PUT',
        body: JSON.stringify({ pin }),
      });
      const body = (await res.json().catch(() => ({}))) as AdminOverview & {
        error?: string;
      };
      if (!res.ok) {
        onFeedback(body.error || 'Impossible de définir le PIN.', true);
        return false;
      }
      setOverview(body);
      onFeedback('Nouveau code PIN à 4 chiffres enregistré.');
      return true;
    } catch {
      onFeedback('Erreur réseau.', true);
      return false;
    } finally {
      setBusyWorkshopId(null);
    }
  };

  const handleClearPin = async (userId: number) => {
    setBusyWorkshopId(userId);
    try {
      const res = await authFetch(`/api/admin/users/${userId}/pin`, {
        method: 'DELETE',
      });
      const body = (await res.json().catch(() => ({}))) as AdminOverview & {
        error?: string;
      };
      if (!res.ok) {
        onFeedback(body.error || 'Impossible d’effacer le PIN.', true);
        return;
      }
      setOverview(body);
      onFeedback('Code PIN effacé et sessions révoquées.');
    } catch {
      onFeedback('Erreur réseau.', true);
    } finally {
      setBusyWorkshopId(null);
    }
  };

  const handleUnlockAccount = async (userId: number, revokeSessions: boolean) => {
    setBusyWorkshopId(userId);
    try {
      const res = await authFetch(`/api/admin/users/${userId}/unlock`, {
        method: 'POST',
        body: JSON.stringify({ revokeSessions }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        overview?: AdminOverview;
        revokedCount?: number;
        error?: string;
      };
      if (!res.ok) {
        onFeedback(body.error || 'Impossible de débloquer ce compte.', true);
        return;
      }
      if (body.overview) setOverview(body.overview);
      onFeedback(
        revokeSessions
          ? `Compte débloqué (${body.revokedCount ?? 0} appareil(s) déconnecté(s)).`
          : 'Verrouillage PIN levé pour l’atelier et ses employés.',
      );
    } catch {
      onFeedback('Erreur réseau.', true);
    } finally {
      setBusyWorkshopId(null);
    }
  };

  const handleUpdateWorkshopProfile = async (
    userId: number,
    patch: {
      atelierName: string;
      atelierPhone: string;
      atelierCountry?: string;
      atelierCity?: string;
      atelierNeighborhood?: string;
      atelierStreet?: string;
      lang: string;
    },
  ) => {
    setBusyWorkshopId(userId);
    try {
      const res = await authFetch(`/api/admin/users/${userId}/profile`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      const body = (await res.json().catch(() => ({}))) as AdminOverview & {
        error?: string;
      };
      if (!res.ok) {
        onFeedback(body.error || 'Impossible de modifier les coordonnées.', true);
        return;
      }
      setOverview(body);
      onFeedback('Coordonnées de l’atelier mises à jour.');
    } catch {
      onFeedback('Erreur réseau.', true);
    } finally {
      setBusyWorkshopId(null);
    }
  };

  const handleDeleteWorkshop = async (userId: number): Promise<boolean> => {
    setBusyWorkshopId(userId);
    try {
      const res = await authFetch(`/api/admin/users/${userId}`, {
        method: 'DELETE',
      });
      const body = (await res.json().catch(() => ({}))) as AdminOverview & {
        error?: string;
      };
      if (!res.ok) {
        onFeedback(body.error || 'Impossible de supprimer cet atelier.', true);
        return false;
      }
      setOverview(body);
      onFeedback('Atelier supprimé définitivement.');
      return true;
    } catch {
      onFeedback('Erreur réseau.', true);
      return false;
    } finally {
      setBusyWorkshopId(null);
    }
  };

  const handleGenerateCodeDirect = async (
    targetEmail: string,
    purpose: 'login' | 'pin_reset',
  ) => {
    setGeneratingCode(true);
    setCodeFormError(null);
    try {
      const res = await authFetch('/api/admin/auth-codes', {
        method: 'POST',
        body: JSON.stringify({
          email: targetEmail.trim(),
          purpose,
          sendEmail: sendCodeByEmail,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        generatedCode?: GeneratedCodeResult;
        overview?: AdminOverview;
        error?: string;
      };
      if (!res.ok || !body.generatedCode) {
        const msg = body.error || 'Impossible de générer le code.';
        setCodeFormError(msg);
        onFeedback(msg, true);
        return;
      }
      if (body.overview) setOverview(body.overview);
      setGeneratedCode(body.generatedCode);
      setCodeEmail(targetEmail.trim());
      setSelectedWorkshopId(null);
      setSection('codes');
      onFeedback(`Code 6 chiffres généré pour ${body.generatedCode.email}.`);
    } catch {
      onFeedback('Erreur réseau.', true);
    } finally {
      setGeneratingCode(false);
    }
  };

  const handleApprovePayment = async (paymentId: string) => {
    setBusyPaymentId(paymentId);
    try {
      const res = await authFetch(`/api/admin/payments/${paymentId}/approve`, {
        method: 'POST',
      });
      const body = (await res.json().catch(() => ({}))) as AdminOverview & {
        error?: string;
      };
      if (!res.ok) {
        onFeedback(body.error || 'Impossible d’activer cet abonnement.', true);
        return;
      }
      setOverview(body);
      onFeedback('Paiement validé et abonnement activé.');
    } catch {
      onFeedback('Erreur réseau.', true);
    } finally {
      setBusyPaymentId(null);
    }
  };

  const handleRejectPayment = async (paymentId: string) => {
    setBusyPaymentId(paymentId);
    try {
      const res = await authFetch(`/api/admin/payments/${paymentId}/reject`, {
        method: 'POST',
      });
      const body = (await res.json().catch(() => ({}))) as AdminOverview & {
        error?: string;
      };
      if (!res.ok) {
        onFeedback(body.error || 'Impossible de refuser cette demande.', true);
        return;
      }
      setOverview(body);
      onFeedback('Demande de paiement refusée.');
    } catch {
      onFeedback('Erreur réseau.', true);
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
      const body = (await res.json().catch(() => ({}))) as {
        paymentSettings?: PaymentSettings;
        overview?: AdminOverview;
        error?: string;
      };
      if (!res.ok) {
        onFeedback(body.error || 'Impossible d’enregistrer les numéros de dépôt.', true);
        return;
      }
      if (body.overview) setOverview(body.overview);
      if (body.paymentSettings) setDepositForm(body.paymentSettings);
      onFeedback('Numéros MTN MoMo & Orange Money mis à jour.');
    } catch {
      onFeedback('Erreur réseau.', true);
    } finally {
      setSavingDepositSettings(false);
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminFormError(null);
    const err = validateAdminEmail(newAdminEmail, 'fr');
    if (err) {
      setAdminFormError(err);
      return;
    }
    setAddingAdmin(true);
    try {
      const res = await authFetch('/api/admin/admins', {
        method: 'POST',
        body: JSON.stringify({ email: newAdminEmail.trim() }),
      });
      const body = (await res.json().catch(() => ({}))) as AdminOverview & {
        error?: string;
      };
      if (!res.ok) {
        setAdminFormError(body.error || 'Impossible d’ajouter cet administrateur.');
        return;
      }
      setOverview(body);
      setNewAdminEmail('');
      onFeedback('Administrateur ajouté.');
    } catch {
      setAdminFormError('Erreur réseau.');
    } finally {
      setAddingAdmin(false);
    }
  };

  const handleRemoveAdmin = async (adminId: number) => {
    setRemovingAdminId(adminId);
    try {
      const res = await authFetch(`/api/admin/admins/${adminId}`, {
        method: 'DELETE',
      });
      const body = (await res.json().catch(() => ({}))) as AdminOverview & {
        error?: string;
      };
      if (!res.ok) {
        onFeedback(body.error || 'Impossible de retirer cet administrateur.', true);
        return;
      }
      setOverview(body);
      setConfirmRemoveId(null);
      onFeedback('Accès administrateur retiré.');
    } catch {
      onFeedback('Erreur réseau.', true);
    } finally {
      setRemovingAdminId(null);
    }
  };

  const handleRunCleanup = async () => {
    setCleaningUp(true);
    try {
      const res = await authFetch('/api/admin/maintenance/cleanup', {
        method: 'POST',
      });
      const body = (await res.json().catch(() => ({}))) as {
        deletedSessions?: number;
        deletedCodes?: number;
        overview?: AdminOverview;
        diagnostics?: AdminDiagnostics;
        error?: string;
      };
      if (!res.ok) {
        onFeedback(body.error || 'Nettoyage impossible.', true);
        return;
      }
      if (body.overview) setOverview(body.overview);
      if (body.diagnostics) setDiagnostics(body.diagnostics);
      onFeedback(
        `Nettoyage terminé : ${body.deletedSessions ?? 0} session(s) et ${body.deletedCodes ?? 0} code(s) supprimé(s).`,
      );
    } catch {
      onFeedback('Erreur réseau.', true);
    } finally {
      setCleaningUp(false);
    }
  };

  const exportWorkshopsCsv = () => {
    if (!overview) return;
    const csv = buildCsvContent(
      [
        'Atelier',
        'E-mail',
        'Téléphone',
        'Statut',
        'Jours restants',
        'Fin abonnement',
        'Commandes',
        'Employés',
        'Agent recruteur',
        'PIN configuré',
        'Inscription',
      ],
      overview.workshops.map((w) => [
        w.atelierName || 'Atelier sans nom',
        w.email,
        w.atelierPhone,
        w.status,
        w.daysLeft,
        formatDate(w.subscriptionExpiresAt),
        w.ordersCount,
        w.employeesCount ?? 0,
        w.recruitedByAgentName
          ? `${w.recruitedByAgentName} (${w.recruitedByAgentCode})`
          : 'Direct',
        w.hasPin ? 'Oui' : 'Non',
        formatDate(w.createdAt),
      ]),
    );
    downloadCsvFile(`ateliers-cahier-du-tailleur-${new Date().toISOString().slice(0, 10)}.csv`, csv);
    onFeedback('Export CSV des ateliers téléchargé.');
  };

  const exportPaymentsCsv = () => {
    if (!overview) return;
    const csv = buildCsvContent(
      [
        'Date',
        'Atelier',
        'E-mail',
        'Formule',
        'Méthode',
        'Montant (FCFA)',
        'Téléphone',
        'Référence',
        'Statut',
      ],
      overview.recentPayments.map((p) => [
        formatDateTime(p.createdAt),
        p.atelierName,
        p.userEmail,
        t('fr', getSubscriptionPlan(p.plan).labelKey),
        getPaymentMethodLabel('fr', p.method),
        p.amount,
        p.phone,
        p.reference,
        p.status,
      ]),
    );
    downloadCsvFile(`paiements-abonnements-${new Date().toISOString().slice(0, 10)}.csv`, csv);
    onFeedback('Export CSV des paiements téléchargé.');
  };

  const copyAdminLink = async () => {
    try {
      await navigator.clipboard.writeText(adminUrl);
      setCopiedLink(true);
      onFeedback('Lien console copié.');
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      onFeedback('Impossible de copier automatiquement.', true);
    }
  };

  const navItems: Array<{
    id: AdminSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }> = [
    { id: 'overview', label: 'Vue d’ensemble', icon: LayoutDashboard },
    {
      id: 'workshops',
      label: 'Ateliers',
      icon: Store,
      count: overview?.stats.totalWorkshops,
    },
    { id: 'map', label: 'Carte des ateliers', icon: Globe },
    { id: 'updates', label: 'Mises à jour', icon: Megaphone },
    { id: 'agents', label: 'Agents terrain', icon: UserPlus },
    {
      id: 'payments',
      label: 'Paiements',
      icon: ReceiptText,
      count: pendingPayments.length > 0 ? pendingPayments.length : undefined,
    },
    { id: 'codes', label: 'Codes d’accès', icon: KeyRound },
    { id: 'admins', label: 'Administrateurs', icon: Users },
    { id: 'security', label: 'Outils & sécurité', icon: Settings2 },
  ];

  // --- Unauthenticated or Forbidden Sign-in Shell ---
  if (!account || errorCode === 401 || errorCode === 403) {
    return (
      <div className="min-h-[100dvh] bg-[#f4f8fb] dark:bg-[#091822] text-[#0f2d42] dark:text-[#e6f4fc] flex flex-col">
        <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0f2433]/95 backdrop-blur-md border-b border-[#d9e6f0] dark:border-[#24445a]">
          <div className="w-full px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onBackToApp}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#d4e3ee] dark:border-[#2a4a60] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#eef5fa] dark:hover:bg-[#19364a]"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Retour au cahier</span>
              </button>
              <span className="text-base sm:text-lg font-bold tracking-tight">
                Console d’administration
              </span>
            </div>
            <button
              type="button"
              onClick={onToggleDark}
              aria-label="Changer de thème"
              className="w-9 h-9 rounded-xl border border-[#d4e3ee] dark:border-[#2a4a60] flex items-center justify-center"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 w-full px-4 sm:px-6 py-10 flex items-center justify-center">
          <div className="w-full max-w-lg space-y-4">
            {errorCode === 403 && account && (
              <div className="rounded-2xl border border-[#f5c2c0] dark:border-[#7a2a2a] bg-[#fef3f2] dark:bg-[#3a1a1a] p-5 space-y-3">
                <p className="text-sm font-bold text-[#b42318] dark:text-[#ffb4ab]">
                  Accès réservé aux administrateurs
                </p>
                <p className="text-xs text-[#7a2a24] dark:text-[#f2c6c2]">
                  Le compte <strong>{account.email}</strong> n’est pas autorisé à accéder à la console d’administration.
                </p>
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#b42318] text-white text-xs font-semibold"
                >
                  Changer de compte
                </button>
              </div>
            )}

            <ManualAuthCard
              lang={lang}
              title="Connexion Administrateur"
              subtitle="Connectez-vous avec votre compte administrateur pour gérer les ateliers, agents terrain et abonnements."
              defaultMode="google"
              onGoogleSignIn={onSignInGoogle}
              onManualSession={onManualSession}
            />
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[#f4f8fb] dark:bg-[#091822] text-[#0f2d42] dark:text-[#e6f4fc] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0f2433]/95 backdrop-blur-md border-b border-[#d9e6f0] dark:border-[#24445a]">
        <div className="w-full px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Ouvrir le menu admin"
              className="lg:hidden w-9 h-9 rounded-xl border border-[#d4e3ee] dark:border-[#2a4a60] flex items-center justify-center"
            >
              <Menu className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onBackToApp}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#d4e3ee] dark:border-[#2a4a60] text-xs font-semibold text-[#355269] dark:text-[#b6d0e2] hover:bg-[#eef5fa] dark:hover:bg-[#19364a] flex items-center gap-1.5 shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Cahier</span>
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold tracking-tight truncate">
                Administration · Cahier du tailleur
              </h1>
              <p className="text-[11px] text-[#5e7a8f] dark:text-[#8db2c9] truncate hidden sm:block">
                {account.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadOverview()}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#d4e3ee] dark:border-[#2a4a60] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#eef5fa] dark:hover:bg-[#19364a]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Actualiser</span>
            </button>
            <button
              type="button"
              onClick={() => void copyAdminLink()}
              aria-label="Copier le lien admin"
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#d4e3ee] dark:border-[#2a4a60] text-xs font-semibold hidden md:flex items-center gap-1.5 hover:bg-[#eef5fa] dark:hover:bg-[#19364a]"
            >
              {copiedLink ? (
                <Check className="w-3.5 h-3.5 text-[#067647]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedLink ? 'Copié' : 'Lien admin'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleDark}
              aria-label="Changer de thème"
              className="w-9 h-9 rounded-xl border border-[#d4e3ee] dark:border-[#2a4a60] flex items-center justify-center hover:bg-[#eef5fa] dark:hover:bg-[#19364a]"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => void onSignOut()}
              aria-label="Déconnexion"
              className="w-9 h-9 rounded-xl border border-[#d4e3ee] dark:border-[#2a4a60] text-[#b42318] dark:text-[#ffb4ab] hover:bg-[#fef3f2] dark:hover:bg-[#3a1a1a] flex items-center justify-center"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 flex w-full">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex flex-col w-60 shrink-0 border-r border-[#d9e6f0] dark:border-[#1f3d52] bg-white dark:bg-[#0e2230] p-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm font-semibold flex items-center justify-between gap-2 transition-colors ${
                  active
                    ? 'bg-[#eef7fd] dark:bg-[#163448] text-[#0b6fa8] dark:text-[#7cc9f2]'
                    : 'text-[#355269] dark:text-[#a8c5d9] hover:bg-[#f4f8fb] dark:hover:bg-[#142c3d]'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.count === 'number' && (
                  <span
                    className={`text-xs font-mono-num font-bold ${
                      item.id === 'payments' && item.count > 0
                        ? 'text-[#b54708] dark:text-[#fdb022]'
                        : 'text-[#698397] dark:text-[#89aec6]'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </aside>

        {/* Mobile Drawer Nav */}
        {mobileNavOpen && (
          <div
            className="lg:hidden fixed inset-0 z-50 flex bg-[#071824]/55"
            onClick={(e) => {
              if (e.target === e.currentTarget) setMobileNavOpen(false);
            }}
          >
            <div className="w-72 max-w-[82vw] h-full bg-white dark:bg-[#0f2433] border-r border-[#d4e3ee] dark:border-[#24445a] p-4 space-y-2">
              <div className="flex items-center justify-between pb-3 border-b border-[#e2ecf4] dark:border-[#1f3d52]">
                <span className="text-sm font-bold">Menu administration</span>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Fermer le menu"
                  className="w-8 h-8 rounded-lg border border-[#d4e3ee] dark:border-[#2a4a60] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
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
                    className={`w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm font-semibold flex items-center justify-between gap-2 ${
                      active
                        ? 'bg-[#eef7fd] dark:bg-[#163448] text-[#0b6fa8] dark:text-[#7cc9f2]'
                        : 'text-[#355269] dark:text-[#a8c5d9]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </span>
                    {typeof item.count === 'number' && (
                      <span className="text-xs font-mono-num font-bold">{item.count}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Main Workspace (full width) */}
        <main className="flex-1 min-w-0 w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          {/* OVERVIEW SECTION */}
          {section === 'overview' && (
            <div className="space-y-6">
              {/* Actionable pending payments alert */}
              {pendingPayments.length > 0 && (
                <div className="rounded-2xl border border-[#f5c79e] dark:border-[#6e4f1e] bg-[#fffaeb] dark:bg-[#2d210f] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <AlertCircle className="w-5 h-5 text-[#b54708] dark:text-[#fdb022] shrink-0" />
                    <div>
                      <p className="text-sm font-bold text-[#93370d] dark:text-[#fdb022]">
                        {pendingPayments.length} demande(s) d’abonnement en attente de validation
                      </p>
                      <p className="text-xs text-[#7a2e0e] dark:text-[#fde6c4]">
                        Vérifiez les dépôts MTN MoMo / Orange Money et activez les ateliers en un clic.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSection('payments')}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-[#b54708] hover:bg-[#93370d] text-white text-xs font-bold whitespace-nowrap"
                  >
                    Vérifier maintenant
                  </button>
                </div>
              )}

              {/* Quick Actions Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                    Vue d’ensemble
                  </h2>
                  <p className="text-xs sm:text-sm text-[#4b677d] dark:text-[#9dbdd2]">
                    Pilotage complet des ateliers, agents terrain, paiements et dépannages.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCreateWorkshopOpen(true)}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Nouvel atelier</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('agents')}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#112636] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#eef5fa] dark:hover:bg-[#19364a]"
                  >
                    <UserPlus className="w-3.5 h-3.5 text-[#0b6fa8] dark:text-[#7cc9f2]" />
                    <span>Agents terrain</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('codes')}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#112636] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#eef5fa] dark:hover:bg-[#19364a]"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-[#0b6fa8] dark:text-[#7cc9f2]" />
                    <span>Générer code</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('security')}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#112636] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#eef5fa] dark:hover:bg-[#19364a]"
                  >
                    <Activity className="w-3.5 h-3.5 text-[#0b6fa8] dark:text-[#7cc9f2]" />
                    <span>Diagnostic</span>
                  </button>
                </div>
              </div>

              {/* 4 Clickable KPI Cards */}
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
                <button
                  type="button"
                  onClick={() => {
                    setWorkshopStatusFilter('all');
                    setSection('workshops');
                  }}
                  className="text-left rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] p-5 hover:border-[#0b6fa8] dark:hover:border-[#7cc9f2] transition-colors"
                >
                  <p className="text-xs font-medium text-[#5e7a8f] dark:text-[#8db2c9]">
                    Ateliers inscrits
                  </p>
                  <p className="text-2xl sm:text-3xl font-bold font-mono-num mt-1">
                    {overview?.stats.totalWorkshops ?? 0}
                  </p>
                  <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] mt-1 font-mono-num">
                    {overview?.stats.totalOrders ?? 0} commandes enregistrées
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setWorkshopStatusFilter('active');
                    setSection('workshops');
                  }}
                  className="text-left rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] p-5 hover:border-[#067647] transition-colors"
                >
                  <p className="text-xs font-medium text-[#5e7a8f] dark:text-[#8db2c9]">
                    Abonnés actifs
                  </p>
                  <p className="text-2xl sm:text-3xl font-bold font-mono-num mt-1 text-[#067647] dark:text-[#6ce9a6]">
                    {overview?.stats.activeCount ?? 0}
                  </p>
                  <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] mt-1 font-mono-num">
                    {overview?.stats.pinEnabledCount ?? 0} avec PIN 4 chiffres
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setWorkshopStatusFilter('trial');
                    setSection('workshops');
                  }}
                  className="text-left rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] p-5 hover:border-[#0b6fa8] transition-colors"
                >
                  <p className="text-xs font-medium text-[#5e7a8f] dark:text-[#8db2c9]">
                    Essai / Expirés
                  </p>
                  <p className="text-2xl sm:text-3xl font-bold font-mono-num mt-1">
                    {overview?.stats.trialCount ?? 0}
                    <span className="text-base font-medium text-[#b54708] dark:text-[#fdb022]">
                      {' '}
                      / {overview?.stats.expiredCount ?? 0}
                    </span>
                  </p>
                  <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] mt-1 font-mono-num">
                    Suspendus : {overview?.stats.suspendedCount ?? 0}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setSection('payments')}
                  className="text-left rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] p-5 hover:border-[#0b6fa8] transition-colors"
                >
                  <p className="text-xs font-medium text-[#5e7a8f] dark:text-[#8db2c9]">
                    Revenus abonnements
                  </p>
                  <p className="text-xl sm:text-2xl font-bold font-mono-num mt-1 text-[#0b6fa8] dark:text-[#7cc9f2]">
                    {formatMoney(overview?.stats.totalSubscriptionRevenue ?? 0)}
                  </p>
                  <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] mt-1">
                    {pendingPayments.length} en attente de validation
                  </p>
                </button>
              </div>

              {/* Recent Workshops Quick Access */}
              <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] overflow-hidden">
                <div className="px-5 py-4 border-b border-[#e2ecf4] dark:border-[#1f3d52] flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold">Derniers ateliers inscrits</h3>
                  <button
                    type="button"
                    onClick={() => setSection('workshops')}
                    className="text-xs font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:underline"
                  >
                    Voir tous les ateliers →
                  </button>
                </div>
                <div className="divide-y divide-[#ebf2f7] dark:divide-[#1c384b]">
                  {(overview?.workshops ?? []).slice(0, 6).map((w) => {
                    const st = workshopStatusText(w);
                    return (
                      <div
                        key={w.id}
                        className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-[#f7fafd] dark:hover:bg-[#0e2230]"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate">
                            {w.atelierName || 'Atelier sans nom'}
                          </p>
                          <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] truncate">
                            {w.email}
                            {w.recruitedByAgentName
                              ? ` · Agent : ${w.recruitedByAgentName}`
                              : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className={`text-xs font-semibold ${st.tone}`}>
                            {st.text}
                          </span>
                          <button
                            type="button"
                            onClick={() => setSelectedWorkshopId(w.id)}
                            className="min-h-[34px] px-3 py-1 rounded-lg bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-xs font-semibold"
                          >
                            Gérer
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* WORKSHOPS SECTION */}
          {section === 'workshops' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold tracking-tight">
                    Gestion des ateliers ({filteredWorkshops.length})
                  </h2>
                  <p className="text-xs sm:text-sm text-[#4b677d] dark:text-[#9dbdd2]">
                    Cliquez sur « Gérer » sur n’importe quel atelier pour modifier l’abonnement, le PIN, les coordonnées ou débloquer l’accès.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={exportWorkshopsCsv}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#112636] text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Exporter CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreateWorkshopOpen(true)}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Nouvel atelier</span>
                  </button>
                </div>
              </div>

              {/* Filter & Search Bar */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ['all', 'Tous', overview?.stats.totalWorkshops ?? 0],
                      ['active', 'Actifs', overview?.stats.activeCount ?? 0],
                      ['trial', 'Essai', overview?.stats.trialCount ?? 0],
                      ['expired', 'Expirés', overview?.stats.expiredCount ?? 0],
                      ['suspended', 'Suspendus', overview?.stats.suspendedCount ?? 0],
                    ] as const
                  ).map(([key, label, count]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setWorkshopStatusFilter(key)}
                      className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                        workshopStatusFilter === key
                          ? 'bg-[#0b6fa8] dark:bg-[#7cc9f2] text-white dark:text-[#08202f]'
                          : 'border border-[#d4e3ee] dark:border-[#24445a] bg-white dark:bg-[#112636] text-[#355269] dark:text-[#b6d0e2]'
                      }`}
                    >
                      {label} ({count})
                    </button>
                  ))}
                </div>

                <div className="relative w-full md:w-80">
                  <Search className="w-4 h-4 text-[#698397] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={workshopSearch}
                    onChange={(e) => setWorkshopSearch(e.target.value)}
                    placeholder="Rechercher atelier, e-mail, téléphone ou agent..."
                    className="w-full min-h-[40px] ps-9 pe-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#112636] text-xs sm:text-sm"
                  />
                </div>
              </div>

              {/* Clean Scannable Table */}
              <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#e2ecf4] dark:border-[#1f3d52] bg-[#f7fafd] dark:bg-[#0c1d29] text-[11px] font-semibold uppercase tracking-wide text-[#5e7a8f] dark:text-[#8db2c9]">
                        <th className="py-3 px-4">Atelier & contact</th>
                        <th className="py-3 px-4">Statut & échéance</th>
                        <th className="py-3 px-4">Activité</th>
                        <th className="py-3 px-4">Origine / PIN</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ebf2f7] dark:divide-[#1c384b] text-sm">
                      {filteredWorkshops.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="py-10 text-center text-xs text-[#5e7a8f] dark:text-[#8db2c9]"
                          >
                            Aucun atelier ne correspond à ce filtre.
                          </td>
                        </tr>
                      ) : (
                        filteredWorkshops.map((w) => {
                          const st = workshopStatusText(w);
                          const waHref = w.atelierPhone
                            ? buildWhatsAppUrl(
                                w.atelierPhone,
                                `Bonjour ${w.atelierName || ''}, message de l’administration Cahier du tailleur.`,
                              )
                            : null;
                          return (
                            <tr
                              key={w.id}
                              className="hover:bg-[#f7fafd] dark:hover:bg-[#0e2230] transition-colors"
                            >
                              <td className="py-3.5 px-4">
                                <p className="font-semibold text-[#0f2d42] dark:text-[#e6f4fc]">
                                  {w.atelierName || 'Atelier sans nom'}
                                </p>
                                <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2]">
                                  {w.email}
                                  {w.atelierPhone
                                    ? ` · ${formatPhoneDisplay(w.atelierPhone)}`
                                    : ''}
                                </p>
                                {(w.atelierNeighborhood || w.atelierCity || w.atelierCountry) && (
                                  <p className="text-[11px] text-[#5e7a8f] dark:text-[#8db2c9]">
                                    {[w.atelierNeighborhood, w.atelierCity, w.atelierCountry]
                                      .filter(Boolean)
                                      .join(', ')}
                                  </p>
                                )}
                              </td>

                              <td className="py-3.5 px-4">
                                <p className={`text-xs font-semibold ${st.tone}`}>
                                  {st.text}
                                </p>
                                <p className="text-[11px] text-[#5e7a8f] dark:text-[#8db2c9] font-mono-num">
                                  {w.subscriptionExpiresAt
                                    ? `Fin : ${formatDate(w.subscriptionExpiresAt)}`
                                    : `Inscrit le ${formatDate(w.createdAt)}`}
                                </p>
                                {w.pinLockedUntil && (
                                  <p className="text-[11px] font-semibold text-[#b42318] dark:text-[#ffb4ab]">
                                    PIN bloqué
                                  </p>
                                )}
                              </td>

                              <td className="py-3.5 px-4 text-xs font-mono-num">
                                <p className="font-semibold">{w.ordersCount} cmd</p>
                                <p className="text-[#5e7a8f] dark:text-[#8db2c9]">
                                  {w.employeesCount ?? 0} employé(s)
                                </p>
                              </td>

                              <td className="py-3.5 px-4 text-xs">
                                <p className="font-medium text-[#0f2d42] dark:text-[#e6f4fc]">
                                  {w.recruitedByAgentName
                                    ? `Agent : ${w.recruitedByAgentName}`
                                    : 'Inscription directe'}
                                </p>
                                <p className="text-[11px] text-[#5e7a8f] dark:text-[#8db2c9]">
                                  {w.hasPin ? 'PIN 4 chiffres actif' : 'Sans PIN'}
                                </p>
                              </td>

                              <td className="py-3.5 px-4">
                                <div className="flex items-center justify-end gap-1.5">
                                  {waHref && (
                                    <a
                                      href={waHref}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      aria-label={`WhatsApp ${w.atelierName || w.email}`}
                                      className="w-8 h-8 rounded-lg border border-[#c9dceb] dark:border-[#2e526b] text-[#067647] dark:text-[#6ce9a6] hover:bg-[#ecfdf3] dark:hover:bg-[#133528] flex items-center justify-center"
                                    >
                                      <MessageCircle className="w-4 h-4" />
                                    </a>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setSelectedWorkshopId(w.id)}
                                    className="min-h-[34px] px-3.5 py-1 rounded-lg bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-xs font-semibold"
                                  >
                                    Gérer
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* INTERACTIVE MAP SECTION */}
          {section === 'map' && overview && (
            <AdminMapSection
              workshops={overview.workshops}
              onSelectWorkshop={(id) => setSelectedWorkshopId(id)}
              onOverviewUpdated={(ov) => setOverview(ov as AdminOverview)}
              onFeedback={onFeedback}
            />
          )}

          {/* PUBLISHED UPDATES & WHATSAPP BROADCAST SECTION */}
          {section === 'updates' && overview && (
            <AdminUpdatesSection
              workshops={overview.workshops}
              onFeedback={onFeedback}
            />
          )}

          {/* FIELD AGENTS SECTION */}
          {section === 'agents' && <AdminAgentsSection onFeedback={onFeedback} />}

          {/* PAYMENTS SECTION */}
          {section === 'payments' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold tracking-tight">
                    Paiements & numéros de dépôt
                  </h2>
                  <p className="text-xs sm:text-sm text-[#4b677d] dark:text-[#9dbdd2]">
                    Validez les paiements Mobile Money et mettez à jour vos coordonnées MTN / Orange.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={exportPaymentsCsv}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#112636] text-xs font-semibold flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Exporter CSV</span>
                </button>
              </div>

              {/* Pending Approval Queue */}
              <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#e2ecf4] dark:border-[#1f3d52] flex items-center justify-between">
                  <h3 className="text-sm font-bold flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#b54708] dark:text-[#fdb022]" />
                    <span>Demandes en attente ({pendingPayments.length})</span>
                  </h3>
                </div>
                {pendingPayments.length === 0 ? (
                  <p className="p-6 text-center text-xs text-[#5e7a8f] dark:text-[#8db2c9]">
                    Aucune demande d’abonnement en attente.
                  </p>
                ) : (
                  <div className="divide-y divide-[#ebf2f7] dark:divide-[#1c384b]">
                    {pendingPayments.map((p) => {
                      const waHref = p.phone
                        ? buildWhatsAppUrl(
                            p.phone,
                            `Bonjour ${p.atelierName || ''}, nous vérifions votre paiement ${p.reference} pour Cahier du tailleur.`,
                          )
                        : null;
                      return (
                        <div
                          key={p.id}
                          className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-4"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex items-center gap-2">
                              <PaymentMethodBrandIcon id={p.method} className="w-5 h-5" />
                              <p className="text-sm font-bold">
                                {p.atelierName || p.userEmail}
                              </p>
                              <span className="text-xs font-mono-num font-bold text-[#0b6fa8] dark:text-[#7cc9f2]">
                                {formatMoney(p.amount)}
                              </span>
                            </div>
                            <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2]">
                              {t('fr', getSubscriptionPlan(p.plan).labelKey)} · Réf :{' '}
                              <span className="font-mono-num font-semibold">{p.reference}</span>
                              {p.phone ? ` · Tél : ${formatPhoneDisplay(p.phone)}` : ''} ·{' '}
                              {formatDateTime(p.createdAt)}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {waHref && (
                              <a
                                href={waHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] text-xs font-semibold text-[#067647] dark:text-[#6ce9a6] flex items-center gap-1"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>WhatsApp</span>
                              </a>
                            )}
                            <button
                              type="button"
                              disabled={busyPaymentId === p.id}
                              onClick={() => void handleApprovePayment(p.id)}
                              className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#067647] hover:bg-[#05603a] text-white text-xs font-semibold flex items-center gap-1 disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Activer</span>
                            </button>
                            <button
                              type="button"
                              disabled={busyPaymentId === p.id}
                              onClick={() => void handleRejectPayment(p.id)}
                              className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[#f3c2be] dark:border-[#6b2824] text-xs font-semibold text-[#b42318] dark:text-[#ffb4ab] flex items-center gap-1 disabled:opacity-50"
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

              {/* Editable MTN & Orange Deposit Numbers */}
              <form
                onSubmit={(e) => void handleSaveDepositSettings(e)}
                className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] p-5 sm:p-6 space-y-4"
              >
                <div>
                  <h3 className="text-base font-bold">
                    Coordonnées de dépôt MTN MoMo & Orange Money
                  </h3>
                  <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] mt-0.5">
                    Affichées aux tailleurs dans l’onglet Abonnement.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold">Numéro MTN MoMo</span>
                    <input
                      type="tel"
                      value={depositForm.mtnNumber}
                      onChange={(e) =>
                        setDepositForm((d) => ({ ...d, mtnNumber: e.target.value }))
                      }
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0c1d29] text-sm font-mono-num"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold">Nom bénéficiaire MTN</span>
                    <input
                      type="text"
                      value={depositForm.mtnName}
                      onChange={(e) =>
                        setDepositForm((d) => ({ ...d, mtnName: e.target.value }))
                      }
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0c1d29] text-sm"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold">WhatsApp support</span>
                    <input
                      type="tel"
                      value={depositForm.whatsappNumber}
                      onChange={(e) =>
                        setDepositForm((d) => ({ ...d, whatsappNumber: e.target.value }))
                      }
                      placeholder="+237 6XX XX XX XX"
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0c1d29] text-sm font-mono-num"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold">Numéro Orange Money</span>
                    <input
                      type="tel"
                      value={depositForm.orangeNumber}
                      onChange={(e) =>
                        setDepositForm((d) => ({ ...d, orangeNumber: e.target.value }))
                      }
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0c1d29] text-sm font-mono-num"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold">Nom bénéficiaire Orange</span>
                    <input
                      type="text"
                      value={depositForm.orangeName}
                      onChange={(e) =>
                        setDepositForm((d) => ({ ...d, orangeName: e.target.value }))
                      }
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0c1d29] text-sm"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold">Instruction (optionnel)</span>
                    <input
                      type="text"
                      value={depositForm.note}
                      onChange={(e) =>
                        setDepositForm((d) => ({ ...d, note: e.target.value }))
                      }
                      placeholder="Ex. Activation en 5 minutes"
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0c1d29] text-sm"
                    />
                  </label>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingDepositSettings}
                    className="min-h-[42px] px-5 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Save className="w-4 h-4" />
                    <span>
                      {savingDepositSettings ? 'Enregistrement...' : 'Enregistrer les numéros'}
                    </span>
                  </button>
                </div>
              </form>

              {/* Payment History Ledger */}
              <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#e2ecf4] dark:border-[#1f3d52] flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-sm font-bold">
                    Historique des paiements ({filteredPayments.length})
                  </h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={paymentPlanFilter}
                      onChange={(e) =>
                        setPaymentPlanFilter(e.target.value as 'all' | SubscriptionPlanId)
                      }
                      aria-label="Filtrer par formule"
                      className="min-h-[36px] px-3 py-1 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0c1d29] text-xs"
                    >
                      <option value="all">Toutes formules</option>
                      <option value="1m">1 mois</option>
                      <option value="6m">6 mois</option>
                      <option value="1y">1 an</option>
                    </select>
                    <input
                      type="search"
                      value={paymentSearch}
                      onChange={(e) => setPaymentSearch(e.target.value)}
                      placeholder="Rechercher référence ou atelier..."
                      className="min-h-[36px] px-3 py-1 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0c1d29] text-xs"
                    />
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#e2ecf4] dark:border-[#1f3d52] bg-[#f7fafd] dark:bg-[#0c1d29] text-[11px] font-semibold uppercase tracking-wide text-[#5e7a8f] dark:text-[#8db2c9]">
                        <th className="py-2.5 px-4">Date</th>
                        <th className="py-2.5 px-4">Atelier</th>
                        <th className="py-2.5 px-4">Formule</th>
                        <th className="py-2.5 px-4">Montant</th>
                        <th className="py-2.5 px-4">Référence</th>
                        <th className="py-2.5 px-4">Statut</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ebf2f7] dark:divide-[#1c384b] text-xs">
                      {filteredPayments.map((p) => (
                        <tr key={p.id}>
                          <td className="py-3 px-4 font-mono-num whitespace-nowrap">
                            {formatDateTime(p.createdAt)}
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-semibold">{p.atelierName || '—'}</p>
                            <p className="text-[#5e7a8f] dark:text-[#8db2c9]">{p.userEmail}</p>
                          </td>
                          <td className="py-3 px-4">{t('fr', getSubscriptionPlan(p.plan).labelKey)}</td>
                          <td className="py-3 px-4 font-mono-num font-bold">
                            {formatMoney(p.amount)}
                          </td>
                          <td className="py-3 px-4 font-mono-num">{p.reference}</td>
                          <td className="py-3 px-4 font-semibold">
                            {p.status === 'pending'
                              ? 'En attente'
                              : p.status === 'rejected'
                                ? 'Refusé'
                                : 'Confirmé'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* AUTH CODES SECTION */}
          {section === 'codes' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold tracking-tight">
                  Codes d’accès uniques (6 chiffres)
                </h2>
                <p className="text-xs sm:text-sm text-[#4b677d] dark:text-[#9dbdd2]">
                  Dépannez immédiatement un tailleur qui a oublié son PIN ou change de téléphone.
                </p>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const err = validateAdminEmail(codeEmail, 'fr');
                    if (err) {
                      setCodeFormError(err);
                      return;
                    }
                    void handleGenerateCodeDirect(codeEmail, codePurpose);
                  }}
                  className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] p-5 sm:p-6 space-y-4"
                >
                  <h3 className="text-base font-bold">Générer un code valable 15 minutes</h3>
                  {codeFormError && (
                    <p className="text-xs font-semibold text-[#b42318] dark:text-[#ffb4ab]">
                      {codeFormError}
                    </p>
                  )}
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold">E-mail de l’atelier</span>
                    <input
                      type="email"
                      required
                      value={codeEmail}
                      onChange={(e) => setCodeEmail(e.target.value)}
                      placeholder="tailleur@gmail.com"
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0c1d29] text-sm"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setCodePurpose('login')}
                      className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold border ${
                        codePurpose === 'login'
                          ? 'border-[#0b6fa8] bg-[#eef7fd] dark:bg-[#163448] text-[#0b6fa8] dark:text-[#7cc9f2]'
                          : 'border-[#d4e3ee] dark:border-[#24445a]'
                      }`}
                    >
                      Connexion directe
                    </button>
                    <button
                      type="button"
                      onClick={() => setCodePurpose('pin_reset')}
                      className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold border ${
                        codePurpose === 'pin_reset'
                          ? 'border-[#0b6fa8] bg-[#eef7fd] dark:bg-[#163448] text-[#0b6fa8] dark:text-[#7cc9f2]'
                          : 'border-[#d4e3ee] dark:border-[#24445a]'
                      }`}
                    >
                      Réinitialiser PIN
                    </button>
                  </div>

                  {overview?.emailDeliveryConfigured ? (
                    <label className="flex items-center gap-2 text-xs text-[#4b677d] dark:text-[#9dbdd2]">
                      <input
                        type="checkbox"
                        checked={sendCodeByEmail}
                        onChange={(e) => setSendCodeByEmail(e.target.checked)}
                        className="w-4 h-4 rounded"
                      />
                      <span>Envoyer aussi par e-mail automatiquement</span>
                    </label>
                  ) : (
                    <p className="text-xs text-[#5e7a8f] dark:text-[#8db2c9]">
                      Partagez le code généré directement par WhatsApp ou en le copiant.
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={generatingCode}
                    className="min-h-[42px] px-5 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-sm font-semibold disabled:opacity-50"
                  >
                    {generatingCode ? 'Génération...' : 'Générer le code'}
                  </button>
                </form>

                {generatedCode && (
                  <div className="rounded-2xl border border-[#b7e4c7] dark:border-[#1f5e3e] bg-[#ecfdf3] dark:bg-[#102e20] p-6 space-y-4">
                    <div>
                      <p className="text-xs font-semibold text-[#067647] dark:text-[#6ce9a6]">
                        Code généré pour {generatedCode.email}
                      </p>
                      <p className="text-4xl font-bold font-mono-num tracking-[0.3em] text-[#054f31] dark:text-[#d1fadf] mt-2">
                        {generatedCode.code}
                      </p>
                      <p className="text-xs text-[#067647] dark:text-[#a6f4c5] mt-1">
                        Valable jusqu’à {formatDateTime(generatedCode.expiresAt)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard?.writeText(generatedCode.code);
                          setCopiedCode(true);
                          onFeedback('Code copié.');
                          window.setTimeout(() => setCopiedCode(false), 2000);
                        }}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white dark:bg-[#132b3b] border border-[#b7e4c7] dark:border-[#1f5e3e] text-xs font-semibold flex items-center gap-1.5"
                      >
                        {copiedCode ? (
                          <Check className="w-3.5 h-3.5 text-[#067647]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedCode ? 'Copié' : 'Copier le code'}</span>
                      </button>
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(
                          `Voici votre code d’accès Cahier du tailleur pour ${generatedCode.email} : ${generatedCode.code} (valable 15 minutes).`,
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#067647] text-white text-xs font-semibold flex items-center gap-1.5"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Envoyer sur WhatsApp</span>
                      </a>
                    </div>
                  </div>
                )}
              </div>

              {/* Recent Auth Codes Audit */}
              <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#e2ecf4] dark:border-[#1f3d52]">
                  <h3 className="text-sm font-bold">Derniers codes émis</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#e2ecf4] dark:border-[#1f3d52] bg-[#f7fafd] dark:bg-[#0c1d29] text-[11px] font-semibold uppercase text-[#5e7a8f] dark:text-[#8db2c9]">
                        <th className="py-2.5 px-4">E-mail</th>
                        <th className="py-2.5 px-4">Type</th>
                        <th className="py-2.5 px-4">Statut</th>
                        <th className="py-2.5 px-4">Émis par</th>
                        <th className="py-2.5 px-4">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ebf2f7] dark:divide-[#1c384b]">
                      {(overview?.authCodes ?? []).map((c) => (
                        <tr key={c.id}>
                          <td className="py-2.5 px-4 font-semibold">{c.email}</td>
                          <td className="py-2.5 px-4">
                            {c.purpose === 'pin_reset' ? 'Reset PIN' : 'Connexion'}
                          </td>
                          <td className="py-2.5 px-4 font-semibold">
                            {c.status === 'active'
                              ? 'Actif'
                              : c.status === 'used'
                                ? 'Utilisé'
                                : c.status === 'locked'
                                  ? 'Bloqué'
                                  : 'Expiré'}
                          </td>
                          <td className="py-2.5 px-4 text-[#5e7a8f] dark:text-[#8db2c9]">
                            {c.issuedBy}
                          </td>
                          <td className="py-2.5 px-4 font-mono-num">
                            {formatDateTime(c.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ADMINS SECTION */}
          {section === 'admins' && (
            <div className="space-y-6 max-w-3xl">
              <div>
                <h2 className="text-xl font-bold tracking-tight">Administrateurs</h2>
                <p className="text-xs sm:text-sm text-[#4b677d] dark:text-[#9dbdd2]">
                  Autorisez des collaborateurs de confiance à accéder à cette console.
                </p>
              </div>

              <form
                onSubmit={(e) => void handleAddAdmin(e)}
                className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] p-5 space-y-3"
              >
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">Ajouter un administrateur (e-mail)</span>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="email"
                      required
                      value={newAdminEmail}
                      onChange={(e) => setNewAdminEmail(e.target.value)}
                      placeholder="collaborateur@gmail.com"
                      className="flex-1 min-w-[220px] min-h-[42px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0c1d29] text-sm"
                    />
                    <button
                      type="submit"
                      disabled={addingAdmin}
                      className="min-h-[42px] px-5 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-sm font-semibold disabled:opacity-50"
                    >
                      {addingAdmin ? 'Ajout...' : 'Ajouter'}
                    </button>
                  </div>
                </label>
                {adminFormError && (
                  <p className="text-xs font-semibold text-[#b42318] dark:text-[#ffb4ab]">
                    {adminFormError}
                  </p>
                )}
              </form>

              <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] divide-y divide-[#ebf2f7] dark:divide-[#1c384b]">
                {(overview?.admins ?? []).map((adm) => {
                  const isSelf =
                    normalizeAdminEmail(adm.email) === normalizeAdminEmail(account.email);
                  const canRemove = adm.source === 'db' && adm.id !== null && !isSelf;
                  return (
                    <div
                      key={adm.email}
                      className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-semibold">{adm.email}</p>
                        <p className="text-xs text-[#5e7a8f] dark:text-[#8db2c9]">
                          {adm.source === 'owner'
                            ? 'Administrateur principal'
                            : adm.source === 'env'
                              ? 'Administrateur système'
                              : `Ajouté le ${formatDate(adm.createdAt)}`}
                        </p>
                      </div>
                      {canRemove && adm.id !== null && (
                        confirmRemoveId === adm.id ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={removingAdminId === adm.id}
                              onClick={() => void handleRemoveAdmin(adm.id!)}
                              className="min-h-[34px] px-3 py-1 rounded-lg bg-[#b42318] text-white text-xs font-semibold"
                            >
                              Confirmer
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmRemoveId(null)}
                              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#c9dceb] dark:border-[#2e526b] text-xs"
                            >
                              Annuler
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveId(adm.id)}
                            className="min-h-[34px] px-3 py-1 rounded-lg border border-[#f3c2be] dark:border-[#6b2824] text-xs font-semibold text-[#b42318] dark:text-[#ffb4ab] flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Retirer</span>
                          </button>
                        )
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* SECURITY & DIAGNOSTICS SECTION */}
          {section === 'security' && (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
              {/* System Diagnostics & Maintenance */}
              <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] p-5 sm:p-6 space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold flex items-center gap-2">
                      <Activity className="w-4 h-4 text-[#0b6fa8] dark:text-[#7cc9f2]" />
                      <span>Diagnostic & entretien du système</span>
                    </h3>
                    <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] mt-0.5">
                      Vérifiez l’état de la base de données et nettoyez les sessions expirées en un clic.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={loadingDiagnostics}
                    onClick={() => void loadDiagnostics()}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] text-xs font-semibold flex items-center gap-1.5"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${loadingDiagnostics ? 'animate-spin' : ''}`}
                    />
                    <span>Vérifier</span>
                  </button>
                </div>

                {diagnostics ? (
                  <>
                    <div className="rounded-xl border border-[#b7e4c7] dark:border-[#1f5e3e] bg-[#ecfdf3] dark:bg-[#102e20] px-4 py-3 flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[#054f31] dark:text-[#d1fadf] flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4" />
                        <span>Base de données opérationnelle</span>
                      </span>
                      <span className="font-mono-num text-[#067647] dark:text-[#a6f4c5]">
                        {diagnostics.latencyMs} ms
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      {[
                        ['Ateliers', diagnostics.counts.workshops],
                        ['Commandes', diagnostics.counts.orders],
                        ['Lots', diagnostics.counts.lots],
                        ['Employés', diagnostics.counts.employees],
                        ['Sessions actives', diagnostics.counts.activeSessions],
                        ['Paiements en attente', diagnostics.counts.pendingPayments],
                        ['Sessions expirées', diagnostics.counts.expiredSessions],
                        ['Codes expirés', diagnostics.counts.cleanupableCodes],
                      ].map(([label, val]) => (
                        <div
                          key={String(label)}
                          className="rounded-xl border border-[#e2ecf4] dark:border-[#1f3d52] bg-[#f7fafd] dark:bg-[#0c1d29] p-3"
                        >
                          <p className="text-[11px] text-[#5e7a8f] dark:text-[#8db2c9]">
                            {label}
                          </p>
                          <p className="text-lg font-bold font-mono-num mt-0.5">{val}</p>
                        </div>
                      ))}
                    </div>

                    <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
                      <span className="text-[11px] text-[#5e7a8f] dark:text-[#8db2c9]">
                        Dernière vérification : {formatDateTime(diagnostics.checkedAt)}
                      </span>
                      <button
                        type="button"
                        disabled={cleaningUp}
                        onClick={() => void handleRunCleanup()}
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>
                          {cleaningUp
                            ? 'Nettoyage...'
                            : 'Nettoyer sessions & codes expirés'}
                        </span>
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-[#5e7a8f] dark:text-[#8db2c9]">
                    Chargement du diagnostic...
                  </p>
                )}
              </div>

              {/* Admin Personal 4-Digit PIN */}
              <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] p-5 sm:p-6">
                <PinSettingsSection
                  hasPin={hasPin}
                  pinUpdatedAt={pinUpdatedAt}
                  authMethod={account.authMethod}
                  userEmail={account.email}
                  onPinUpdated={onPinUpdated}
                  onFeedback={onFeedback}
                />
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Workshop Management Slide-Over Drawer */}
      <AdminWorkshopDrawer
        workshop={selectedWorkshop}
        busy={busyWorkshopId !== null}
        currentAdminEmail={account.email}
        onClose={() => setSelectedWorkshopId(null)}
        onExtendSubscription={handleExtendSubscription}
        onSetSuspended={handleSetSuspended}
        onSetPin={handleSetWorkshopPin}
        onClearPin={handleClearPin}
        onUnlockAccount={handleUnlockAccount}
        onGenerateCode={handleGenerateCodeDirect}
        onUpdateProfile={handleUpdateWorkshopProfile}
        onDeleteWorkshop={handleDeleteWorkshop}
      />

      {/* Create Workshop Modal */}
      <AdminCreateWorkshopModal
        open={createWorkshopOpen}
        busy={creatingWorkshop}
        onClose={() => setCreateWorkshopOpen(false)}
        onCreate={handleCreateWorkshop}
      />
    </div>
  );
}
