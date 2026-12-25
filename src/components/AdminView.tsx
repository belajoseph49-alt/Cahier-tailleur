import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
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
  MessageSquareText,
  Moon,
  Plus,
  Radio,
  ReceiptText,
  RefreshCw,
  Save,
  Search,
  Settings2,
  Sparkles,
  Store,
  Sun,
  Trash2,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { authFetch, getAuthHeaders, type ManualSessionUser } from '../lib/firebase';
import { subscribeRealtimeStream } from '../lib/realtimeClient';
import {
  isNativeAndroidSmsSupported,
  readRecentNativePaymentSms,
  startNativeSmsRelayListener,
} from '../lib/mobileMoneyNative';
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

interface AdminMobileMoneyReceipt {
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
    return { text: 'Suspendu', tone: 'text-[#b92b27] dark:text-[#f27c75]' };
  }
  if (w.status === 'active') {
    const planLabel = w.subscriptionPlan
      ? t('fr', getSubscriptionPlan(w.subscriptionPlan).labelKey)
      : 'Actif';
    return {
      text: `Actif · ${planLabel} (${w.daysLeft} j)`,
      tone: 'text-[#0f5c46] dark:text-[#36c18b]',
    };
  }
  if (w.status === 'trial') {
    return {
      text: `Essai (${w.daysLeft} j)`,
      tone: 'text-[#8c641c] dark:text-[#d8b268]',
    };
  }
  return { text: 'Expiré', tone: 'text-[#9e6e1d] dark:text-[#dfb55b]' };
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
  const [agentRefreshSignal, setAgentRefreshSignal] = useState(0);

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

  // Mobile Money SMS auto-relay & receipt ledger
  const [mmReceipts, setMmReceipts] = useState<AdminMobileMoneyReceipt[]>([]);
  const [manualSmsText, setManualSmsText] = useState('');
  const [manualSmsSender, setManualSmsSender] = useState('');
  const [ingestingSms, setIngestingSms] = useState(false);
  const [scanningInbox, setScanningInbox] = useState(false);
  const [relayActive, setRelayActive] = useState(false);
  const [relayStatusNote, setRelayStatusNote] = useState<string | null>(null);
  const isAndroidNative = useMemo(() => isNativeAndroidSmsSupported(), []);

  // Diagnostics & Maintenance
  const [diagnostics, setDiagnostics] = useState<AdminDiagnostics | null>(null);
  const [loadingDiagnostics, setLoadingDiagnostics] = useState(false);
  const [cleaningUp, setCleaningUp] = useState(false);

  const adminUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/admin` : '/admin';

  const loadOverview = useCallback(
    async (silent = false) => {
      if (!account) return;
      if (!silent) {
        setLoading(true);
        setErrorCode(null);
      }
      try {
        const res = await authFetch('/api/admin/overview');
        if (!res.ok) {
          if (!silent) {
            setErrorCode(res.status);
            setOverview(null);
          }
          return;
        }
        const payload = (await res.json()) as AdminOverview;
        setOverview(payload);
        if (payload.paymentSettings && !silent) {
          setDepositForm({
            ...DEFAULT_PAYMENT_SETTINGS,
            ...payload.paymentSettings,
          });
        }
      } catch {
        if (!silent) setErrorCode(500);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [account],
  );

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

  const loadMobileMoneyReceipts = useCallback(async () => {
    if (!account) return;
    try {
      const res = await authFetch('/api/admin/mobile-money/receipts');
      if (res.ok) {
        const body = (await res.json()) as { receipts?: AdminMobileMoneyReceipt[] };
        if (Array.isArray(body.receipts)) setMmReceipts(body.receipts);
      }
    } catch {
      // ignore offline
    }
  }, [account]);

  const submitAdminSms = useCallback(
    async (
      rawBody: string,
      smsSender = '',
      silent = false,
    ): Promise<'matched' | 'stored' | 'duplicate' | 'ignored' | 'error'> => {
      try {
        const res = await authFetch('/api/admin/mobile-money/ingest-sms', {
          method: 'POST',
          body: JSON.stringify({ rawBody, smsSender }),
        });
        const body = (await res.json().catch(() => ({}))) as {
          result?: {
            status: 'stored' | 'duplicate' | 'ignored_not_payment';
            matched?: boolean;
            matchedPlan?: SubscriptionPlanId | null;
            reason?: string;
            receipt?: AdminMobileMoneyReceipt;
          };
          receipts?: AdminMobileMoneyReceipt[];
          error?: string;
        };
        if (!res.ok) {
          if (!silent) onFeedback(body.error || 'Impossible de traiter ce SMS.', true);
          return 'error';
        }
        if (Array.isArray(body.receipts)) {
          setMmReceipts(body.receipts);
        }
        if (body.result?.status === 'stored' && body.result.matched) {
          void loadOverview(true);
          if (!silent) {
            onFeedback(
              `Paiement apparié ! Abonnement ${body.result.matchedPlan ?? ''} activé automatiquement.`,
            );
          }
          return 'matched';
        }
        if (body.result?.status === 'stored') {
          if (!silent) {
            onFeedback('Reçu SMS enregistré. En attente de la demande client correspondante.');
          }
          return 'stored';
        }
        if (body.result?.status === 'duplicate') {
          if (!silent) onFeedback('Ce SMS de transaction est déjà enregistré.');
          return 'duplicate';
        }
        if (!silent) {
          onFeedback(body.result?.reason || 'SMS ignoré (non reconnu comme dépôt reçu).', true);
        }
        return 'ignored';
      } catch {
        if (!silent) onFeedback('Erreur réseau lors de l’envoi du SMS.', true);
        return 'error';
      }
    },
    [loadOverview, onFeedback],
  );

  useEffect(() => {
    if (!account) {
      setOverview(null);
      setErrorCode(null);
      setDiagnostics(null);
      setMmReceipts([]);
      setRelayActive(false);
      return;
    }
    void loadOverview(false);
    void loadMobileMoneyReceipts();
  }, [account, loadOverview, loadMobileMoneyReceipts]);

  useEffect(() => {
    if (!relayActive || !account || !isAndroidNative) return;
    let disposed = false;
    let stopFn: (() => Promise<void>) | null = null;

    void (async () => {
      try {
        stopFn = await startNativeSmsRelayListener((sms) => {
          if (disposed) return;
          void submitAdminSms(sms.body, sms.sender, false);
        });
        if (disposed && stopFn) {
          await stopFn();
          return;
        }
        setRelayStatusNote('Écoute active des SMS MTN MoMo & Orange Money.');
      } catch (err) {
        if (!disposed) {
          setRelayActive(false);
          setRelayStatusNote(
            err instanceof Error
              ? err.message
              : 'Impossible d’activer l’écoute SMS.',
          );
          onFeedback(
            err instanceof Error ? err.message : 'Autorisation SMS refusée.',
            true,
          );
        }
      }
    })();

    return () => {
      disposed = true;
      if (stopFn) void stopFn();
    };
  }, [relayActive, account, isAndroidNative, submitAdminSms, onFeedback]);

  useEffect(() => {
    if (!account || errorCode === 403 || errorCode === 401) return;
    const unsubscribe = subscribeRealtimeStream({
      url: '/api/realtime/stream',
      getHeaders: getAuthHeaders,
      onEvent: (event) => {
        void loadOverview(true);
        if (
          event.type === 'referral:linked' ||
          event.type === 'workshop:created' ||
          event.type === 'workshop:updated' ||
          event.type === 'agent:updated'
        ) {
          setAgentRefreshSignal((n) => n + 1);
        }
        if (event.type === 'payment:submitted') {
          onFeedback('Nouvelle demande de paiement reçue en temps réel.');
        } else if (event.type === 'workshop:created' && event.actor === 'agent') {
          onFeedback('Nouvel atelier enregistré par un agent terrain.');
        } else if (event.type === 'referral:linked') {
          onFeedback('Nouveau rattachement agent enregistré en temps réel.');
        }
      },
      onReconnect: () => {
        void loadOverview(true);
        setAgentRefreshSignal((n) => n + 1);
      },
    });
    return unsubscribe;
  }, [account, errorCode, loadOverview, onFeedback]);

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

  const handleScanAdminInbox = async () => {
    setScanningInbox(true);
    setRelayStatusNote(null);
    try {
      const messages = await readRecentNativePaymentSms({
        limit: 30,
        sinceMs: Date.now() - 72 * 60 * 60 * 1000,
      });
      if (messages.length === 0) {
        setRelayStatusNote('Aucun SMS MTN/Orange récent trouvé sur ce téléphone.');
        return;
      }
      let matchedCount = 0;
      let storedCount = 0;
      for (const msg of messages) {
        const outcome = await submitAdminSms(msg.body, msg.sender, true);
        if (outcome === 'matched') matchedCount += 1;
        else if (outcome === 'stored') storedCount += 1;
      }
      const summary = `${messages.length} SMS analysé(s) · ${storedCount} nouveau(x) reçu(s) · ${matchedCount} compte(s) activé(s) auto.`;
      setRelayStatusNote(summary);
      onFeedback(summary);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Impossible de lire la boîte SMS.';
      setRelayStatusNote(msg);
      onFeedback(msg, true);
    } finally {
      setScanningInbox(false);
    }
  };

  const handleManualSmsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualSmsText.trim()) return;
    setIngestingSms(true);
    try {
      const outcome = await submitAdminSms(manualSmsText.trim(), manualSmsSender.trim(), false);
      if (outcome === 'matched' || outcome === 'stored') {
        setManualSmsText('');
        setManualSmsSender('');
      }
    } finally {
      setIngestingSms(false);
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
      <div className="min-h-[100dvh] bg-[#f4f6f4] dark:bg-[#0b0f0d] text-[#101613] dark:text-[#f1f4f2] flex flex-col">
        <header className="sticky top-0 z-30 bg-[#f4f6f4]/95 dark:bg-[#0b0f0d]/95 backdrop-blur-md border-b border-[#dfe5e0] dark:border-[#232d28]">
          <div className="w-full px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onBackToApp}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-xs font-semibold text-[#101613] dark:text-[#f1f4f2] flex items-center gap-1.5 hover:bg-[#ebefec] dark:hover:bg-[#1e2722] whitespace-nowrap transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Retour au cahier</span>
              </button>
              <span className="text-base sm:text-lg font-display font-semibold tracking-tight">
                Console d’administration
              </span>
            </div>
            <button
              type="button"
              onClick={onToggleDark}
              aria-label="Changer de thème"
              className="w-9 h-9 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-[#4e5953] dark:text-[#a9b5ae] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] flex items-center justify-center transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 w-full px-4 sm:px-6 py-10 flex items-center justify-center">
          <div className="w-full max-w-lg space-y-4">
            {errorCode === 403 && account && (
              <div className="rounded-2xl border border-[#f2c4c2] dark:border-[#6e3030] bg-[#fdf2f2] dark:bg-[#2d1616] p-5 space-y-3">
                <p className="text-sm font-semibold text-[#b92b27] dark:text-[#f27c75]">
                  Accès réservé aux administrateurs
                </p>
                <p className="text-xs text-[#7a2c2c] dark:text-[#f2c4c2]">
                  Le compte <strong>{account.email}</strong> n’est pas autorisé à accéder à la console d’administration.
                </p>
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#b92b27] hover:bg-[#991b1b] text-white text-xs font-semibold transition-colors"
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
              showWorkshopWhatsApp={false}
              onGoogleSignIn={onSignInGoogle}
              onManualSession={onManualSession}
            />
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[#f4f6f4] dark:bg-[#0b0f0d] text-[#101613] dark:text-[#f1f4f2] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#f4f6f4]/95 dark:bg-[#0b0f0d]/95 backdrop-blur-md border-b border-[#dfe5e0] dark:border-[#232d28]">
        <div className="w-full px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Ouvrir le menu admin"
              className="lg:hidden w-9 h-9 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] flex items-center justify-center"
            >
              <Menu className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onBackToApp}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-xs font-semibold text-[#101613] dark:text-[#f1f4f2] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Cahier</span>
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-display font-semibold tracking-tight truncate">
                Administration
              </h1>
              <p className="text-[11px] text-[#5b665f] dark:text-[#a9b5ae] truncate hidden sm:block">
                {account.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadOverview()}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#ebefec] dark:hover:bg-[#1e2722] whitespace-nowrap transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Actualiser</span>
            </button>
            <button
              type="button"
              onClick={() => void copyAdminLink()}
              aria-label="Copier le lien admin"
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-xs font-semibold hidden md:flex items-center gap-1.5 hover:bg-[#ebefec] dark:hover:bg-[#1e2722] whitespace-nowrap transition-colors"
            >
              {copiedLink ? (
                <Check className="w-3.5 h-3.5 text-[#0f5c46] dark:text-[#36c18b]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedLink ? 'Copié' : 'Lien admin'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleDark}
              aria-label="Changer de thème"
              className="w-9 h-9 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-[#4e5953] dark:text-[#a9b5ae] flex items-center justify-center hover:bg-[#ebefec] dark:hover:bg-[#1e2722] transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => void onSignOut()}
              aria-label="Déconnexion"
              className="w-9 h-9 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-[#b92b27] dark:text-[#f27c75] hover:bg-[#fdf2f2] dark:hover:bg-[#2d1616] flex items-center justify-center transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 flex w-full">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex flex-col w-64 shrink-0 border-r border-[#dfe5e0] dark:border-[#232d28] bg-[#f4f6f4] dark:bg-[#0f1512] p-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm font-medium flex items-center justify-between gap-2 transition-colors ${
                  active
                    ? 'bg-white dark:bg-[#1e2722] text-[#101613] dark:text-[#f1f4f2] font-semibold shadow-xs border border-[#dfe5e0] dark:border-[#2a3630]'
                    : 'text-[#4e5953] dark:text-[#a9b5ae] hover:bg-[#e8ede9] dark:hover:bg-[#18201c] hover:text-[#101613] dark:hover:text-[#f1f4f2]'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active
                        ? 'text-[#8c641c] dark:text-[#d8b268]'
                        : 'text-[#6c7770] dark:text-[#6c7770]'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.count === 'number' && (
                  <span
                    className={`text-xs font-mono-num font-semibold ${
                      item.id === 'payments' && item.count > 0
                        ? 'text-[#9e6e1d] dark:text-[#dfb55b]'
                        : 'text-[#6c7770] dark:text-[#89988f]'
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
            className="lg:hidden fixed inset-0 z-50 flex bg-[#0b0f0d]/55 backdrop-blur-[2px]"
            onClick={(e) => {
              if (e.target === e.currentTarget) setMobileNavOpen(false);
            }}
          >
            <div className="w-72 max-w-[82vw] h-full bg-[#f4f6f4] dark:bg-[#0f1512] border-r border-[#dfe5e0] dark:border-[#232d28] p-4 space-y-1.5">
              <div className="flex items-center justify-between pb-3 mb-2 border-b border-[#dfe5e0] dark:border-[#232d28]">
                <span className="text-sm font-display font-semibold">Menu administration</span>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Fermer le menu"
                  className="w-8 h-8 rounded-lg border border-[#dfe5e0] dark:border-[#2a3630] flex items-center justify-center"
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
                    className={`w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm flex items-center justify-between gap-2 ${
                      active
                        ? 'bg-white dark:bg-[#1e2722] text-[#101613] dark:text-[#f1f4f2] font-semibold border border-[#dfe5e0] dark:border-[#2a3630]'
                        : 'text-[#4e5953] dark:text-[#a9b5ae]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon
                        className={`w-4 h-4 ${
                          active ? 'text-[#8c641c] dark:text-[#d8b268]' : ''
                        }`}
                      />
                      <span>{item.label}</span>
                    </span>
                    {typeof item.count === 'number' && (
                      <span className="text-xs font-mono-num font-semibold">{item.count}</span>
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
                <div className="rounded-2xl border border-[#e3d4b5] dark:border-[#5f4920] bg-[#fbf6ea] dark:bg-[#241f14] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <AlertCircle className="w-5 h-5 text-[#9e6e1d] dark:text-[#dfb55b] shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-[#82550d] dark:text-[#e9cc86]">
                        {pendingPayments.length} demande(s) d’abonnement en attente de validation
                      </p>
                      <p className="text-xs text-[#8c641c] dark:text-[#e3d4b5]">
                        Vérifiez les dépôts MTN MoMo / Orange Money et activez les ateliers en un clic.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSection('payments')}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-xs font-semibold whitespace-nowrap transition-colors"
                  >
                    Vérifier maintenant
                  </button>
                </div>
              )}

              {/* Header + single primary action */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl sm:text-2xl font-display font-semibold tracking-tight">
                    Vue d’ensemble
                  </h2>
                  <p className="text-xs sm:text-sm text-[#5b665f] dark:text-[#a9b5ae]">
                    Suivi des ateliers, abonnements et paiements.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCreateWorkshopOpen(true)}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Nouvel atelier</span>
                </button>
              </div>

              {/* Unified 4-metric couture KPI strip */}
              <div className="rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] grid grid-cols-2 xl:grid-cols-4 divide-y xl:divide-y-0 divide-x divide-[#e8ede9] dark:divide-[#1e2722] overflow-hidden">
                <button
                  type="button"
                  onClick={() => {
                    setWorkshopStatusFilter('all');
                    setSection('workshops');
                  }}
                  className="text-left p-5 hover:bg-[#f4f6f4] dark:hover:bg-[#19211d] transition-colors"
                >
                  <p className="text-xs font-medium uppercase tracking-wider text-[#6c7770] dark:text-[#89988f]">
                    Ateliers inscrits
                  </p>
                  <p className="text-2xl sm:text-3xl font-semibold font-mono-num mt-1.5 text-[#101613] dark:text-[#f1f4f2]">
                    {overview?.stats.totalWorkshops ?? 0}
                  </p>
                  <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] mt-1 font-mono-num">
                    {overview?.stats.totalOrders ?? 0} commandes
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setWorkshopStatusFilter('active');
                    setSection('workshops');
                  }}
                  className="text-left p-5 hover:bg-[#f4f6f4] dark:hover:bg-[#19211d] transition-colors"
                >
                  <p className="text-xs font-medium uppercase tracking-wider text-[#6c7770] dark:text-[#89988f]">
                    Abonnés actifs
                  </p>
                  <p className="text-2xl sm:text-3xl font-semibold font-mono-num mt-1.5 text-[#0f5c46] dark:text-[#36c18b]">
                    {overview?.stats.activeCount ?? 0}
                  </p>
                  <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] mt-1 font-mono-num">
                    {overview?.stats.pinEnabledCount ?? 0} avec PIN
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setWorkshopStatusFilter('trial');
                    setSection('workshops');
                  }}
                  className="text-left p-5 hover:bg-[#f4f6f4] dark:hover:bg-[#19211d] transition-colors"
                >
                  <p className="text-xs font-medium uppercase tracking-wider text-[#6c7770] dark:text-[#89988f]">
                    Essai / Expirés
                  </p>
                  <p className="text-2xl sm:text-3xl font-semibold font-mono-num mt-1.5 text-[#101613] dark:text-[#f1f4f2]">
                    {overview?.stats.trialCount ?? 0}
                    <span className="text-base font-medium text-[#9e6e1d] dark:text-[#dfb55b]">
                      {' '}
                      / {overview?.stats.expiredCount ?? 0}
                    </span>
                  </p>
                  <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] mt-1 font-mono-num">
                    Suspendus : {overview?.stats.suspendedCount ?? 0}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setSection('payments')}
                  className="text-left p-5 hover:bg-[#f4f6f4] dark:hover:bg-[#19211d] transition-colors"
                >
                  <p className="text-xs font-medium uppercase tracking-wider text-[#6c7770] dark:text-[#89988f]">
                    Revenus abonnements
                  </p>
                  <p className="text-xl sm:text-2xl font-semibold font-mono-num mt-1.5 text-[#8c641c] dark:text-[#d8b268]">
                    {formatMoney(overview?.stats.totalSubscriptionRevenue ?? 0)}
                  </p>
                  <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] mt-1">
                    {pendingPayments.length} en attente
                  </p>
                </button>
              </div>

              {/* Recent Workshops Quick Access */}
              <div className="rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] overflow-hidden">
                <div className="px-5 py-4 border-b border-[#e8ede9] dark:border-[#1e2722] flex items-center justify-between gap-2">
                  <h3 className="text-sm font-display font-semibold">Derniers ateliers inscrits</h3>
                  <button
                    type="button"
                    onClick={() => setSection('workshops')}
                    className="text-xs font-semibold text-[#8c641c] dark:text-[#d8b268] hover:underline"
                  >
                    Voir tous les ateliers →
                  </button>
                </div>
                {(overview?.workshops ?? []).length === 0 ? (
                  <p className="p-8 text-center text-xs text-[#6c7770] dark:text-[#89988f]">
                    Aucun atelier inscrit pour le moment.
                  </p>
                ) : (
                  <div className="divide-y divide-[#e8ede9] dark:divide-[#1e2722]">
                    {(overview?.workshops ?? []).slice(0, 6).map((w) => {
                      const st = workshopStatusText(w);
                      return (
                        <div
                          key={w.id}
                          className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-[#f4f6f4] dark:hover:bg-[#19211d] transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold truncate">
                              {w.atelierName || 'Atelier sans nom'}
                            </p>
                            <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] truncate">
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
                              className="min-h-[34px] px-3.5 py-1 rounded-lg bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-xs font-semibold transition-colors"
                            >
                              Gérer
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* WORKSHOPS SECTION */}
          {section === 'workshops' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl sm:text-2xl font-display font-semibold tracking-tight">
                    Gestion des ateliers ({filteredWorkshops.length})
                  </h2>
                  <p className="text-xs sm:text-sm text-[#5b665f] dark:text-[#a9b5ae]">
                    Modifiez l’abonnement, le PIN, les coordonnées ou débloquez l’accès d’un atelier.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={exportWorkshopsCsv}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Exporter CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreateWorkshopOpen(true)}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors"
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
                          ? 'bg-[#0f5c46] dark:bg-[#d8b268] text-white dark:text-[#0b0f0d]'
                          : 'border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-[#4e5953] dark:text-[#a9b5ae] hover:bg-[#ebefec] dark:hover:bg-[#1e2722]'
                      }`}
                    >
                      {label} ({count})
                    </button>
                  ))}
                </div>

                <div className="relative w-full md:w-80">
                  <Search className="w-4 h-4 text-[#6c7770] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={workshopSearch}
                    onChange={(e) => setWorkshopSearch(e.target.value)}
                    placeholder="Rechercher atelier, e-mail, téléphone ou agent..."
                    className="w-full min-h-[40px] ps-9 pe-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#a87e34]/30 dark:focus:ring-[#d8b268]/30"
                  />
                </div>
              </div>

              {/* Clean Scannable Table */}
              <div className="rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#e8ede9] dark:border-[#1e2722] bg-[#f4f6f4] dark:bg-[#0d1310] text-[11px] font-semibold uppercase tracking-wider text-[#6c7770] dark:text-[#89988f]">
                        <th className="py-3 px-4">Atelier &amp; contact</th>
                        <th className="py-3 px-4">Statut &amp; échéance</th>
                        <th className="py-3 px-4">Activité</th>
                        <th className="py-3 px-4">Origine / PIN</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e8ede9] dark:divide-[#1e2722] text-sm">
                      {filteredWorkshops.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="py-10 text-center text-xs text-[#6c7770] dark:text-[#89988f]"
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
                              className="hover:bg-[#f4f6f4] dark:hover:bg-[#19211d] transition-colors"
                            >
                              <td className="py-3.5 px-4">
                                <p className="font-semibold text-[#101613] dark:text-[#f1f4f2]">
                                  {w.atelierName || 'Atelier sans nom'}
                                </p>
                                <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae]">
                                  {w.email}
                                  {w.atelierPhone
                                    ? ` · ${formatPhoneDisplay(w.atelierPhone)}`
                                    : ''}
                                </p>
                                {(w.atelierNeighborhood || w.atelierCity || w.atelierCountry) && (
                                  <p className="text-[11px] text-[#6c7770] dark:text-[#89988f]">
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
                                <p className="text-[11px] text-[#6c7770] dark:text-[#89988f] font-mono-num">
                                  {w.subscriptionExpiresAt
                                    ? `Fin : ${formatDate(w.subscriptionExpiresAt)}`
                                    : `Inscrit le ${formatDate(w.createdAt)}`}
                                </p>
                                {w.pinLockedUntil && (
                                  <p className="text-[11px] font-semibold text-[#b92b27] dark:text-[#f27c75]">
                                    PIN bloqué
                                  </p>
                                )}
                              </td>

                              <td className="py-3.5 px-4 text-xs font-mono-num">
                                <p className="font-semibold">{w.ordersCount} cmd</p>
                                <p className="text-[#6c7770] dark:text-[#89988f]">
                                  {w.employeesCount ?? 0} employé(s)
                                </p>
                              </td>

                              <td className="py-3.5 px-4 text-xs">
                                <p className="font-medium text-[#101613] dark:text-[#f1f4f2]">
                                  {w.recruitedByAgentName
                                    ? `Agent : ${w.recruitedByAgentName}`
                                    : 'Inscription directe'}
                                </p>
                                <p className="text-[11px] text-[#6c7770] dark:text-[#89988f]">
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
                                      className="w-8 h-8 rounded-lg border border-[#dfe5e0] dark:border-[#2a3630] text-[#0f5c46] dark:text-[#36c18b] hover:bg-[#ebf4f0] dark:hover:bg-[#10241c] flex items-center justify-center transition-colors"
                                    >
                                      <MessageCircle className="w-4 h-4" />
                                    </a>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setSelectedWorkshopId(w.id)}
                                    className="min-h-[34px] px-3.5 py-1 rounded-lg bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-xs font-semibold transition-colors"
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
          {section === 'agents' && (
            <AdminAgentsSection
              onFeedback={onFeedback}
              refreshSignal={agentRefreshSignal}
            />
          )}

          {/* PAYMENTS SECTION */}
          {section === 'payments' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl sm:text-2xl font-display font-semibold tracking-tight">
                    Paiements &amp; numéros de dépôt
                  </h2>
                  <p className="text-xs sm:text-sm text-[#5b665f] dark:text-[#a9b5ae]">
                    Validez les paiements Mobile Money et mettez à jour vos coordonnées MTN / Orange.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={exportPaymentsCsv}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Exporter CSV</span>
                </button>
              </div>

              {/* Pending Approval Queue */}
              <div className="rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#e8ede9] dark:border-[#1e2722] flex items-center justify-between">
                  <h3 className="text-sm font-display font-semibold flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#9e6e1d] dark:text-[#dfb55b]" />
                    <span>Demandes en attente ({pendingPayments.length})</span>
                  </h3>
                </div>
                {pendingPayments.length === 0 ? (
                  <p className="p-6 text-center text-xs text-[#6c7770] dark:text-[#89988f]">
                    Aucune demande d’abonnement en attente.
                  </p>
                ) : (
                  <div className="divide-y divide-[#e8ede9] dark:divide-[#1e2722]">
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
                              <p className="text-sm font-semibold">
                                {p.atelierName || p.userEmail}
                              </p>
                              <span className="text-xs font-mono-num font-bold text-[#8c641c] dark:text-[#d8b268]">
                                {formatMoney(p.amount)}
                              </span>
                            </div>
                            <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae]">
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
                                className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] text-xs font-semibold text-[#0f5c46] dark:text-[#36c18b] hover:bg-[#ebf4f0] dark:hover:bg-[#10241c] flex items-center gap-1 transition-colors"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>WhatsApp</span>
                              </a>
                            )}
                            <button
                              type="button"
                              disabled={busyPaymentId === p.id}
                              onClick={() => void handleApprovePayment(p.id)}
                              className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] text-white text-xs font-semibold flex items-center gap-1 disabled:opacity-50 transition-colors"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Activer</span>
                            </button>
                            <button
                              type="button"
                              disabled={busyPaymentId === p.id}
                              onClick={() => void handleRejectPayment(p.id)}
                              className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[#f2c4c2] dark:border-[#6e3030] text-xs font-semibold text-[#b92b27] dark:text-[#f27c75] hover:bg-[#fdf2f2] dark:hover:bg-[#2d1616] flex items-center gap-1 disabled:opacity-50 transition-colors"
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
                className="rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 sm:p-6 space-y-4"
              >
                <div>
                  <h3 className="text-base font-display font-semibold">
                    Coordonnées de dépôt MTN MoMo &amp; Orange Money
                  </h3>
                  <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] mt-0.5">
                    Affichées aux tailleurs dans l’onglet Abonnement.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                      Numéro MTN MoMo
                    </span>
                    <input
                      type="tel"
                      value={depositForm.mtnNumber}
                      onChange={(e) =>
                        setDepositForm((d) => ({ ...d, mtnNumber: e.target.value }))
                      }
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm font-mono-num"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                      Nom bénéficiaire MTN
                    </span>
                    <input
                      type="text"
                      value={depositForm.mtnName}
                      onChange={(e) =>
                        setDepositForm((d) => ({ ...d, mtnName: e.target.value }))
                      }
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                      WhatsApp support
                    </span>
                    <input
                      type="tel"
                      value={depositForm.whatsappNumber}
                      onChange={(e) =>
                        setDepositForm((d) => ({ ...d, whatsappNumber: e.target.value }))
                      }
                      placeholder="+237 6XX XX XX XX"
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm font-mono-num"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                      Numéro Orange Money
                    </span>
                    <input
                      type="tel"
                      value={depositForm.orangeNumber}
                      onChange={(e) =>
                        setDepositForm((d) => ({ ...d, orangeNumber: e.target.value }))
                      }
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm font-mono-num"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                      Nom bénéficiaire Orange
                    </span>
                    <input
                      type="text"
                      value={depositForm.orangeName}
                      onChange={(e) =>
                        setDepositForm((d) => ({ ...d, orangeName: e.target.value }))
                      }
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                      Instruction (optionnel)
                    </span>
                    <input
                      type="text"
                      value={depositForm.note}
                      onChange={(e) =>
                        setDepositForm((d) => ({ ...d, note: e.target.value }))
                      }
                      placeholder="Ex. Activation en 5 minutes"
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm"
                    />
                  </label>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingDepositSettings}
                    className="min-h-[42px] px-5 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-xs sm:text-sm font-semibold flex items-center gap-1.5 disabled:opacity-50 transition-colors"
                  >
                    <Save className="w-4 h-4" />
                    <span>
                      {savingDepositSettings ? 'Enregistrement...' : 'Enregistrer les numéros'}
                    </span>
                  </button>
                </div>
              </form>

              {/* Native Android SMS Auto-Relay & Manual Receipt Verification */}
              <div className="rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-display font-semibold flex items-center gap-2">
                      <Radio className={`w-4 h-4 ${relayActive ? 'text-[#0f5c46] dark:text-[#36c18b] animate-pulse' : 'text-[#6c7770]'}`} />
                      <span>Relais SMS automatique (MTN MoMo &amp; Orange Money)</span>
                    </h3>
                    <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] mt-0.5">
                      Sur le téléphone Android contenant vos 2 numéros de dépôt, les SMS de paiement reçus sont relayés au serveur pour activer automatiquement les abonnements selon le montant exact (4 900 F · 27 000 F · 50 000 F).
                    </p>
                  </div>

                  {isAndroidNative ? (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleScanAdminInbox()}
                        disabled={scanningInbox}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-xs font-semibold hover:bg-[#e8ede9] dark:hover:bg-[#1a241f] disabled:opacity-60"
                      >
                        {scanningInbox ? 'Analyse...' : 'Scanner les SMS récents'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRelayStatusNote(null);
                          setRelayActive((prev) => !prev);
                        }}
                        className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                          relayActive
                            ? 'bg-[#0f5c46] text-white dark:bg-[#36c18b] dark:text-[#0b0f0d]'
                            : 'bg-[#d8b268]/20 text-[#8a651a] dark:text-[#d8b268] border border-[#d8b268]/40'
                        }`}
                      >
                        {relayActive ? 'Relais actif · Arrêter' : 'Activer l’écoute SMS'}
                      </button>
                    </div>
                  ) : (
                    <span className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-[#f4f6f4] dark:bg-[#1a241f] text-[#5b665f] dark:text-[#a9b5ae] shrink-0">
                      Écoute auto disponible dans l’APK Android
                    </span>
                  )}
                </div>

                {relayStatusNote && (
                  <p className="text-xs font-medium text-[#0f5c46] dark:text-[#36c18b] bg-[#ebf4f0] dark:bg-[#10241c] border border-[#cce3d8] dark:border-[#1f4f3c] rounded-xl px-3.5 py-2">
                    {relayStatusNote}
                  </p>
                )}

                <form
                  onSubmit={(e) => void handleManualSmsSubmit(e)}
                  className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                >
                  <label className="block space-y-1 md:col-span-7">
                    <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae] flex items-center gap-1.5">
                      <MessageSquareText className="w-3.5 h-3.5" />
                      <span>Coller un SMS reçu (MTN / Orange) pour validation immédiate</span>
                    </span>
                    <textarea
                      rows={2}
                      value={manualSmsText}
                      onChange={(e) => setManualSmsText(e.target.value)}
                      placeholder="Ex. Vous avez recu 50000 FCFA de 699123456. Ref: MP261224.1234.A56789"
                      className="w-full px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-xs resize-none"
                    />
                  </label>
                  <label className="block space-y-1 md:col-span-2">
                    <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                      Expéditeur (opt.)
                    </span>
                    <input
                      type="text"
                      value={manualSmsSender}
                      onChange={(e) => setManualSmsSender(e.target.value)}
                      placeholder="OrangeMoney"
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-xs"
                    />
                  </label>
                  <div className="md:col-span-3">
                    <button
                      type="submit"
                      disabled={ingestingSms || !manualSmsText.trim()}
                      className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-xs font-bold disabled:opacity-50"
                    >
                      {ingestingSms ? 'Enregistrement...' : 'Enregistrer & apparier'}
                    </button>
                  </div>
                </form>

                <div className="pt-3 border-t border-[#e8ede9] dark:border-[#1e2722] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                      Derniers reçus SMS ({mmReceipts.length})
                    </p>
                    <button
                      type="button"
                      onClick={() => void loadMobileMoneyReceipts()}
                      className="text-xs font-semibold text-[#0f5c46] dark:text-[#36c18b] hover:underline"
                    >
                      Actualiser
                    </button>
                  </div>
                  {mmReceipts.length === 0 ? (
                    <p className="text-xs text-[#6c7770] dark:text-[#89988f] py-1">
                      Aucun SMS Mobile Money reçu pour le moment.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#e8ede9] dark:divide-[#1e2722] max-h-60 overflow-y-auto">
                      {mmReceipts.slice(0, 15).map((r) => (
                        <div
                          key={r.id}
                          className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="font-semibold text-[#101613] dark:text-[#f1f4f2] font-mono-num ltr-num">
                              {r.provider === 'orange_money' ? 'Orange' : 'MTN'} · {r.transactionId}
                            </p>
                            <p className="text-[11px] text-[#6c7770] dark:text-[#89988f]">
                              {r.senderPhone ? `De ${r.senderPhone} · ` : ''}
                              {formatDateTime(r.receivedAt)}
                              {r.matchedPlan
                                ? ` · ${t('fr', getSubscriptionPlan(r.matchedPlan).labelKey)}`
                                : ' · Montant non standard'}
                            </p>
                          </div>
                          <div className="flex items-center gap-2.5 shrink-0">
                            <span className="font-mono-num font-bold ltr-num">
                              {formatMoney(r.amount)}
                            </span>
                            <span
                              className={`text-[11px] font-semibold ${
                                r.status === 'matched'
                                  ? 'text-[#0f5c46] dark:text-[#36c18b]'
                                  : r.status === 'ignored'
                                    ? 'text-[#6c7770]'
                                    : 'text-[#9e6e1d] dark:text-[#d8b268]'
                              }`}
                            >
                              {r.status === 'matched'
                                ? 'Apparié'
                                : r.status === 'ignored'
                                  ? 'Ignoré'
                                  : 'En attente'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Payment History Ledger */}
              <div className="rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#e8ede9] dark:border-[#1e2722] flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-sm font-display font-semibold">
                    Historique des paiements ({filteredPayments.length})
                  </h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={paymentPlanFilter}
                      onChange={(e) =>
                        setPaymentPlanFilter(e.target.value as 'all' | SubscriptionPlanId)
                      }
                      aria-label="Filtrer par formule"
                      className="min-h-[36px] px-3 py-1 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-xs"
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
                      className="min-h-[36px] px-3 py-1 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-xs"
                    />
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#e8ede9] dark:border-[#1e2722] bg-[#f4f6f4] dark:bg-[#0d1310] text-[11px] font-semibold uppercase tracking-wider text-[#6c7770] dark:text-[#89988f]">
                        <th className="py-2.5 px-4">Date</th>
                        <th className="py-2.5 px-4">Atelier</th>
                        <th className="py-2.5 px-4">Formule</th>
                        <th className="py-2.5 px-4">Montant</th>
                        <th className="py-2.5 px-4">Référence</th>
                        <th className="py-2.5 px-4">Statut</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e8ede9] dark:divide-[#1e2722] text-xs">
                      {filteredPayments.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="py-8 text-center text-[#6c7770] dark:text-[#89988f]"
                          >
                            Aucun paiement enregistré.
                          </td>
                        </tr>
                      ) : (
                        filteredPayments.map((p) => (
                          <tr key={p.id}>
                            <td className="py-3 px-4 font-mono-num whitespace-nowrap">
                              {formatDateTime(p.createdAt)}
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-semibold">{p.atelierName || '—'}</p>
                              <p className="text-[#6c7770] dark:text-[#89988f]">{p.userEmail}</p>
                            </td>
                            <td className="py-3 px-4">
                              {t('fr', getSubscriptionPlan(p.plan).labelKey)}
                            </td>
                            <td className="py-3 px-4 font-mono-num font-bold">
                              {formatMoney(p.amount)}
                            </td>
                            <td className="py-3 px-4 font-mono-num">{p.reference}</td>
                            <td className="py-3 px-4 font-semibold">
                              {p.status === 'pending'
                                ? 'En attente'
                                : p.status === 'rejected'
                                  ? 'Refusé'
                                  : p.status === 'confirmed_auto'
                                    ? 'Activé auto'
                                    : 'Confirmé'}
                            </td>
                          </tr>
                        ))
                      )}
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
                <h2 className="text-xl sm:text-2xl font-display font-semibold tracking-tight">
                  Codes d’accès uniques (6 chiffres)
                </h2>
                <p className="text-xs sm:text-sm text-[#5b665f] dark:text-[#a9b5ae]">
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
                  className="rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 sm:p-6 space-y-4"
                >
                  <h3 className="text-base font-display font-semibold">
                    Générer un code valable 15 minutes
                  </h3>
                  {codeFormError && (
                    <p className="text-xs font-semibold text-[#b92b27] dark:text-[#f27c75]">
                      {codeFormError}
                    </p>
                  )}
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                      E-mail de l’atelier
                    </span>
                    <input
                      type="email"
                      required
                      value={codeEmail}
                      onChange={(e) => setCodeEmail(e.target.value)}
                      placeholder="tailleur@gmail.com"
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setCodePurpose('login')}
                      className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                        codePurpose === 'login'
                          ? 'border-[#8c641c] dark:border-[#d8b268] bg-[#f7f1e3] dark:bg-[#262116] text-[#8c641c] dark:text-[#d8b268]'
                          : 'border-[#dfe5e0] dark:border-[#2a3630] text-[#4e5953] dark:text-[#a9b5ae]'
                      }`}
                    >
                      Connexion directe
                    </button>
                    <button
                      type="button"
                      onClick={() => setCodePurpose('pin_reset')}
                      className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                        codePurpose === 'pin_reset'
                          ? 'border-[#8c641c] dark:border-[#d8b268] bg-[#f7f1e3] dark:bg-[#262116] text-[#8c641c] dark:text-[#d8b268]'
                          : 'border-[#dfe5e0] dark:border-[#2a3630] text-[#4e5953] dark:text-[#a9b5ae]'
                      }`}
                    >
                      Réinitialiser PIN
                    </button>
                  </div>

                  {overview?.emailDeliveryConfigured ? (
                    <label className="flex items-center gap-2 text-xs text-[#5b665f] dark:text-[#a9b5ae]">
                      <input
                        type="checkbox"
                        checked={sendCodeByEmail}
                        onChange={(e) => setSendCodeByEmail(e.target.checked)}
                        className="w-4 h-4 rounded accent-[#0f5c46] dark:accent-[#d8b268]"
                      />
                      <span>Envoyer aussi par e-mail automatiquement</span>
                    </label>
                  ) : (
                    <p className="text-xs text-[#6c7770] dark:text-[#89988f]">
                      Partagez le code généré directement par WhatsApp ou en le copiant.
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={generatingCode}
                    className="min-h-[42px] px-5 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold disabled:opacity-50 transition-colors"
                  >
                    {generatingCode ? 'Génération...' : 'Générer le code'}
                  </button>
                </form>

                {generatedCode && (
                  <div className="rounded-2xl border border-[#b9decb] dark:border-[#1f4f3c] bg-[#ebf4f0] dark:bg-[#10241c] p-6 space-y-4">
                    <div>
                      <p className="text-xs font-semibold text-[#0f5c46] dark:text-[#36c18b]">
                        Code généré pour {generatedCode.email}
                      </p>
                      <p className="text-4xl font-bold font-mono-num tracking-[0.3em] text-[#093c2d] dark:text-[#cfe9dc] mt-2">
                        {generatedCode.code}
                      </p>
                      <p className="text-xs text-[#0f5c46] dark:text-[#7ed9b4] mt-1">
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
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white dark:bg-[#131916] border border-[#b9decb] dark:border-[#1f4f3c] text-xs font-semibold flex items-center gap-1.5"
                      >
                        {copiedCode ? (
                          <Check className="w-3.5 h-3.5 text-[#0f5c46]" />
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
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Envoyer sur WhatsApp</span>
                      </a>
                    </div>
                  </div>
                )}
              </div>

              {/* Recent Auth Codes Audit */}
              <div className="rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#e8ede9] dark:border-[#1e2722]">
                  <h3 className="text-sm font-display font-semibold">Derniers codes émis</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#e8ede9] dark:border-[#1e2722] bg-[#f4f6f4] dark:bg-[#0d1310] text-[11px] font-semibold uppercase tracking-wider text-[#6c7770] dark:text-[#89988f]">
                        <th className="py-2.5 px-4">E-mail</th>
                        <th className="py-2.5 px-4">Type</th>
                        <th className="py-2.5 px-4">Statut</th>
                        <th className="py-2.5 px-4">Émis par</th>
                        <th className="py-2.5 px-4">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e8ede9] dark:divide-[#1e2722]">
                      {(overview?.authCodes ?? []).length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="py-8 text-center text-[#6c7770] dark:text-[#89988f]"
                          >
                            Aucun code émis récemment.
                          </td>
                        </tr>
                      ) : (
                        (overview?.authCodes ?? []).map((c) => (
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
                            <td className="py-2.5 px-4 text-[#6c7770] dark:text-[#89988f]">
                              {c.issuedBy}
                            </td>
                            <td className="py-2.5 px-4 font-mono-num">
                              {formatDateTime(c.createdAt)}
                            </td>
                          </tr>
                        ))
                      )}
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
                <h2 className="text-xl sm:text-2xl font-display font-semibold tracking-tight">
                  Administrateurs
                </h2>
                <p className="text-xs sm:text-sm text-[#5b665f] dark:text-[#a9b5ae]">
                  Autorisez des collaborateurs de confiance à accéder à cette console.
                </p>
              </div>

              <form
                onSubmit={(e) => void handleAddAdmin(e)}
                className="rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 space-y-3"
              >
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                    Ajouter un administrateur (e-mail)
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="email"
                      required
                      value={newAdminEmail}
                      onChange={(e) => setNewAdminEmail(e.target.value)}
                      placeholder="collaborateur@gmail.com"
                      className="flex-1 min-w-[220px] min-h-[42px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm"
                    />
                    <button
                      type="submit"
                      disabled={addingAdmin}
                      className="min-h-[42px] px-5 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold disabled:opacity-50 transition-colors"
                    >
                      {addingAdmin ? 'Ajout...' : 'Ajouter'}
                    </button>
                  </div>
                </label>
                {adminFormError && (
                  <p className="text-xs font-semibold text-[#b92b27] dark:text-[#f27c75]">
                    {adminFormError}
                  </p>
                )}
              </form>

              <div className="rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] divide-y divide-[#e8ede9] dark:divide-[#1e2722]">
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
                        <p className="text-xs text-[#6c7770] dark:text-[#89988f]">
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
                              className="min-h-[34px] px-3 py-1 rounded-lg bg-[#b92b27] text-white text-xs font-semibold"
                            >
                              Confirmer
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmRemoveId(null)}
                              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#dfe5e0] dark:border-[#2a3630] text-xs"
                            >
                              Annuler
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveId(adm.id)}
                            className="min-h-[34px] px-3 py-1 rounded-lg border border-[#f2c4c2] dark:border-[#6e3030] text-xs font-semibold text-[#b92b27] dark:text-[#f27c75] hover:bg-[#fdf2f2] dark:hover:bg-[#2d1616] flex items-center gap-1 transition-colors"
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

          {/* SECURITY & MAINTENANCE SECTION */}
          {section === 'security' && (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
              {/* Maintenance & Cleanup (clean, no noisy telemetry) */}
              <div className="rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 sm:p-6 space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-display font-semibold flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#8c641c] dark:text-[#d8b268]" />
                      <span>Entretien &amp; nettoyage</span>
                    </h3>
                    <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] mt-0.5">
                      Supprimez les anciennes sessions et codes d’accès expirés en un clic.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={loadingDiagnostics}
                    onClick={() => void loadDiagnostics()}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${loadingDiagnostics ? 'animate-spin' : ''}`}
                    />
                    <span>Actualiser</span>
                  </button>
                </div>

                {diagnostics ? (
                  <>
                    <div className="rounded-xl border border-[#e8ede9] dark:border-[#1e2722] bg-[#f4f6f4] dark:bg-[#0d1310] grid grid-cols-2 divide-x divide-[#e8ede9] dark:divide-[#1e2722]">
                      <div className="p-4">
                        <p className="text-[11px] uppercase tracking-wider font-medium text-[#6c7770] dark:text-[#89988f]">
                          Sessions expirées
                        </p>
                        <p className="text-xl font-semibold font-mono-num mt-1">
                          {diagnostics.counts.expiredSessions}
                        </p>
                      </div>
                      <div className="p-4">
                        <p className="text-[11px] uppercase tracking-wider font-medium text-[#6c7770] dark:text-[#89988f]">
                          Codes expirés
                        </p>
                        <p className="text-xl font-semibold font-mono-num mt-1">
                          {diagnostics.counts.cleanupableCodes}
                        </p>
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={cleaningUp}
                        onClick={() => void handleRunCleanup()}
                        className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-xs sm:text-sm font-semibold flex items-center gap-1.5 disabled:opacity-50 transition-colors"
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
                  <p className="text-xs text-[#6c7770] dark:text-[#89988f]">
                    Chargement...
                  </p>
                )}
              </div>

              {/* Admin Personal 4-Digit PIN */}
              <div className="rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 sm:p-6">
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
