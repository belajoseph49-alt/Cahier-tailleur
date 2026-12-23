import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  AlertTriangle,
  Ban,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Download,
  Globe,
  Layers,
  LogIn,
  LogOut,
  Moon,
  Plus,
  Search,
  Settings,
  Shield,
  Sparkles,
  Sun,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import {
  auth,
  authFetch,
  clearManualSession,
  logOut,
  setManualSession,
  signInWithGoogle,
  type ManualSessionUser,
} from './lib/firebase';
import {
  calculateSubscriptionExpiry,
  computeCollectedThisMonth,
  computeSubscriptionStatus,
  computeSummary,
  createSeedData,
  currentMonthKey,
  DEFAULT_PAYMENT_SETTINGS,
  filterOrders,
  formatDateISO,
  formatMoney,
  getLangDir,
  groupOrdersByClient,
  isSafeImageDataUrl,
  LANGUAGE_OPTIONS,
  mergeBackupOrders,
  parseBackupJson,
  t,
  type AppAnnouncementRecord,
  type AtelierData,
  type AtelierProfile,
  type ClientGroup,
  type Lang,
  type LotOrder,
  type OrderFilter,
  type OrderInput,
  type PaymentMethodId,
  type PaymentSettings,
  type SavedClientRecord,
  type SubscriptionPaymentRecord,
  type SubscriptionPlanId,
  type TailorOrder,
} from './utils/tailor';
import {
  enqueueSyncItem,
  isNetworkError,
  makeQueueId,
  readSyncQueue,
  replaceOrderIdInQueue,
  writeSyncQueue,
} from './utils/offlineSync';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePWAInstall } from './hooks/usePWAInstall';
import { parseInstallIntent } from './utils/installLink';
import {
  InstallConnectModal,
  type QuickWorkshopSetupPayload,
} from './components/InstallConnectModal';
import { OrderCard } from './components/OrderCard';
import { OrderFormModal } from './components/OrderFormModal';
import { ReceiptModal } from './components/ReceiptModal';
import { ClientsView } from './components/ClientsView';
import { SettingsView } from './components/SettingsView';
import { SubscriptionView } from './components/SubscriptionView';
import { AdminView, type ActiveSessionAccount } from './components/AdminView';
import { ManualAuthCard } from './components/ManualAuthCard';
import { MonthlyHistoryView } from './components/MonthlyHistoryView';
import { LotsView } from './components/LotsView';
import { PrivacyPolicyView } from './components/PrivacyPolicyView';
import { AgentPortalView } from './components/AgentPortalView';
import type { EmployeeItem } from './components/EmployeesSettingsSection';

const STORAGE_KEY = 'cahier';
const THEME_KEY = 'cahier-theme';
const PAYMENT_SETTINGS_KEY = 'cahier-payment-settings';
const REFERRAL_CODE_KEY = 'ct_referral_agent_code';
const PENDING_SIGNUP_WHATSAPP_KEY = 'ct_pending_signup_whatsapp';
const SEEN_ANNOUNCEMENT_KEY = 'ct_seen_announcement_id';

type ActiveTab =
  | 'orders'
  | 'lots'
  | 'clients'
  | 'history'
  | 'subscription'
  | 'settings'
  | 'admin'
  | 'agent'
  | 'privacy';

function getInitialTab(): ActiveTab {
  if (typeof window === 'undefined') return 'orders';
  const path = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(window.location.search);
  const refParam = params.get('ref')?.trim().toUpperCase();
  if (refParam && /^[A-Z0-9_-]{3,32}$/.test(refParam)) {
    try {
      localStorage.setItem(REFERRAL_CODE_KEY, refParam);
    } catch {
      // ignore storage errors
    }
  }
  if (
    path === '/privacy' ||
    path === '/confidentialite' ||
    path === '/politique-confidentialite' ||
    params.get('page') === 'privacy'
  ) {
    return 'privacy';
  }
  if (path === '/agent' || path.startsWith('/agent/') || params.get('tab') === 'agent') {
    return 'agent';
  }
  if (path === '/admin' || path.startsWith('/admin/') || params.get('tab') === 'admin') {
    return 'admin';
  }
  const tabParam = params.get('tab')?.toLowerCase();
  if (
    tabParam === 'lots' ||
    tabParam === 'clients' ||
    tabParam === 'history' ||
    tabParam === 'subscription' ||
    tabParam === 'settings'
  ) {
    return tabParam;
  }
  return 'orders';
}

function readLocalData(): AtelierData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = parseBackupJson(raw);
      if (parsed) {
        let dirty = false;
        const normalized: AtelierData = {
          ...parsed,
          trialStartedAt: parsed.trialStartedAt || new Date().toISOString(),
          subscription: parsed.subscription || { plan: null, expiresAt: null, history: [] },
        };
        if (!parsed.trialStartedAt || !parsed.subscription) dirty = true;
        if (dirty) {
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
          } catch {
            // ignore quota errors
          }
        }
        return normalized;
      }
    }
  } catch {
    // ignore storage errors
  }
  const seeded = createSeedData();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
  } catch {
    // ignore quota errors
  }
  return seeded;
}

function writeLocalData(data: AtelierData): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export default function App() {
  const [data, setData] = useState<AtelierData>(() => readLocalData());
  const [localSnapshotCount, setLocalSnapshotCount] = useState<number>(() => readLocalData().cmd.length);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [manualUser, setManualUser] = useState<ManualSessionUser | null>(null);
  const manualUserRef = useRef<ManualSessionUser | null>(null);
  useEffect(() => {
    manualUserRef.current = manualUser;
  }, [manualUser]);
  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [lots, setLots] = useState<LotOrder[]>([]);
  const [employeeFilter, setEmployeeFilter] = useState<string>('all');
  const [hasPin, setHasPin] = useState(false);
  const [pinUpdatedAt, setPinUpdatedAt] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [installIntent] = useState(() =>
    typeof window !== 'undefined'
      ? parseInstallIntent(window.location.pathname, window.location.search)
      : { wantsInstall: false, wantsLogin: false, prefillEmail: '' },
  );
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [installBannerDismissed, setInstallBannerDismissed] = useState(false);
  const intentHandledRef = useRef(false);
  const { isInstallable, isInstalled, isIOS, install: triggerPwaInstall } = usePWAInstall();
  const [authReady, setAuthReady] = useState(false);
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const activeAccount = useMemo<ActiveSessionAccount | null>(() => {
    if (firebaseUser) {
      return {
        uid: firebaseUser.uid,
        email: firebaseUser.email ?? '',
        authMethod: 'firebase',
        role: 'owner',
      };
    }
    if (manualUser) {
      return {
        uid: manualUser.uid,
        email: manualUser.email,
        authMethod: manualUser.authMethod,
        role: manualUser.role ?? 'owner',
        employeeId: manualUser.employeeId,
        employeeName: manualUser.employeeName,
      };
    }
    return null;
  }, [firebaseUser, manualUser]);
  const isEmployee = activeAccount?.role === 'employee';
  const isSuspended = Boolean(data.suspendedAt);
  // Alias for minimal churn in existing cloud-sync checks
  const user = activeAccount;

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  const [tab, setTab] = useState<ActiveTab>(() => getInitialTab());
  const isOnline = useOnlineStatus();
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(() => readSyncQueue().length);
  const [searchQuery, setSearchQuery] = useState('');
  const [clientSearch, setClientSearch] = useState('');
  const [filter, setFilter] = useState<OrderFilter>('all');
  const [openClients, setOpenClients] = useState<Set<string>>(new Set());

  const [formOpen, setFormOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<TailorOrder | null>(null);
  const [prefillClient, setPrefillClient] = useState<{
    nom: string;
    tel: string;
    m: Record<string, string>;
    autres: string;
  } | null>(null);
  const [savingOrder, setSavingOrder] = useState(false);
  const [payingSubscription, setPayingSubscription] = useState(false);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>(() => {
    try {
      const raw = localStorage.getItem(PAYMENT_SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PaymentSettings>;
        if (parsed && typeof parsed.mtnNumber === 'string' && typeof parsed.orangeNumber === 'string') {
          return { ...DEFAULT_PAYMENT_SETTINGS, ...parsed };
        }
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_PAYMENT_SETTINGS;
  });
  const [receiptOrder, setReceiptOrder] = useState<TailorOrder | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ text: string; isError?: boolean } | null>(null);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const [latestAnnouncement, setLatestAnnouncement] = useState<AppAnnouncementRecord | null>(null);
  const [announcementModalOpen, setAnnouncementModalOpen] = useState(false);
  const [seenAnnouncementId, setSeenAnnouncementId] = useState<number>(() => {
    try {
      const raw = localStorage.getItem(SEEN_ANNOUNCEMENT_KEY);
      const parsed = raw ? Number.parseInt(raw, 10) : 0;
      return Number.isFinite(parsed) ? parsed : 0;
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  useEffect(() => {
    if (!isOnline) return;
    let cancelled = false;
    const fetchLatest = () => {
      fetch('/api/announcements/latest', { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((payload: { announcement?: AppAnnouncementRecord | null } | null) => {
          if (cancelled || !payload) return;
          setLatestAnnouncement(payload.announcement ?? null);
        })
        .catch(() => {
          // ignore network errors silently
        });
    };
    fetchLatest();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') fetchLatest();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [isOnline]);

  const dismissAnnouncement = useCallback((id: number) => {
    setSeenAnnouncementId(id);
    setAnnouncementModalOpen(false);
    try {
      localStorage.setItem(SEEN_ANNOUNCEMENT_KEY, String(id));
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (!isOnline) return;
    let cancelled = false;
    fetch('/api/payment-settings')
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { paymentSettings?: PaymentSettings } | null) => {
        if (cancelled || !payload?.paymentSettings) return;
        const next = { ...DEFAULT_PAYMENT_SETTINGS, ...payload.paymentSettings };
        setPaymentSettings(next);
        try {
          localStorage.setItem(PAYMENT_SETTINGS_KEY, JSON.stringify(next));
        } catch {
          // ignore storage errors
        }
      })
      .catch(() => {
        // keep cached / default deposit numbers offline
      });
    return () => {
      cancelled = true;
    };
  }, [isOnline, tab]);

  const todayISO = formatDateISO(new Date());
  const lang = data.lang;

  const navigateTab = useCallback(
    (nextTab: ActiveTab) => {
      const guardedTab: ActiveTab =
        isEmployee &&
        (nextTab === 'subscription' || nextTab === 'settings' || nextTab === 'admin')
          ? 'orders'
          : nextTab;
      setTab(guardedTab);
      try {
        const targetUrl =
          guardedTab === 'admin'
            ? '/admin'
            : guardedTab === 'agent'
              ? '/agent'
              : guardedTab === 'privacy'
                ? '/privacy'
                : '/';
        if (window.location.pathname !== targetUrl) {
          window.history.replaceState(null, '', targetUrl);
        }
      } catch {
        // ignore history errors
      }
    },
    [isEmployee],
  );

  useEffect(() => {
    if (
      isEmployee &&
      (tab === 'subscription' || tab === 'settings' || tab === 'admin')
    ) {
      setTab('orders');
    }
  }, [isEmployee, tab]);

  useEffect(() => {
    if (!authReady || intentHandledRef.current) return;
    if (!installIntent.wantsInstall && !installIntent.wantsLogin) return;
    intentHandledRef.current = true;

    if (installIntent.wantsInstall && !isInstalled) {
      setInstallModalOpen(true);
    } else if (!user) {
      setAuthModalOpen(true);
    }

    try {
      const cleanPath =
        window.location.pathname.toLowerCase().startsWith('/admin') ? '/admin' : '/';
      if (window.location.pathname !== cleanPath || window.location.search) {
        window.history.replaceState(null, '', cleanPath);
      }
    } catch {
      // ignore history errors
    }
  }, [authReady, installIntent, isInstalled, user]);

  const showToast = useCallback((text: string, isError = false) => {
    setStatusMessage({ text, isError });
  }, []);

  useEffect(() => {
    if (!statusMessage) return;
    const timer = window.setTimeout(() => setStatusMessage(null), 4500);
    return () => window.clearTimeout(timer);
  }, [statusMessage]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = getLangDir(lang);
  }, [lang]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', darkMode ? '#102433' : '#0b6fa8');
    }
    try {
      localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  const persistLocal = useCallback(
    (next: AtelierData) => {
      setData(next);
      setLocalSnapshotCount(next.cmd.length);
      if (!writeLocalData(next)) {
        showToast(t(next.lang, 'Erreur de sauvegarde'), true);
      }
    },
    [showToast],
  );

  const loadCloudData = useCallback(async () => {
    setLoadingCloud(true);
    try {
      let referralCode = '';
      try {
        referralCode = localStorage.getItem(REFERRAL_CODE_KEY) || '';
      } catch {
        referralCode = '';
      }
      const res = await authFetch('/api/atelier', {
        headers: referralCode ? { 'x-referral-code': referralCode } : undefined,
      });
      if (!res.ok) throw new Error('Failed to load');
      const cloudPayload = (await res.json()) as AtelierData & {
        hasPin?: boolean;
        pinUpdatedAt?: string | null;
        employees?: EmployeeItem[];
        lots?: LotOrder[];
        role?: 'owner' | 'employee';
      };
      setHasPin(Boolean(cloudPayload.hasPin));
      setPinUpdatedAt(cloudPayload.pinUpdatedAt ?? null);
      setEmployees(Array.isArray(cloudPayload.employees) ? cloudPayload.employees : []);
      setLots(Array.isArray(cloudPayload.lots) ? cloudPayload.lots : []);
      const {
        hasPin: _hp,
        pinUpdatedAt: _pu,
        employees: _em,
        lots: _lt,
        role: _rl,
        ...cloudData
      } = cloudPayload;
      let mergedCloudData = cloudData;
      // Persist WhatsApp number captured right before Google sign-in if not yet saved
      try {
        const pendingWa = (localStorage.getItem(PENDING_SIGNUP_WHATSAPP_KEY) || '').trim();
        if (pendingWa) {
          localStorage.removeItem(PENDING_SIGNUP_WHATSAPP_KEY);
          if (cloudPayload.role !== 'employee' && !cloudData.atelierPhone?.trim()) {
            mergedCloudData = { ...cloudData, atelierPhone: pendingWa };
            void authFetch('/api/settings', {
              method: 'PUT',
              body: JSON.stringify({ atelierPhone: pendingWa }),
            }).catch(() => {
              // ignore network errors
            });
          }
        }
      } catch {
        // ignore storage errors
      }
      persistLocal(mergedCloudData);
      // Prompt Android app or iPhone/PWA install right after account creation/first login on this device
      if (cloudPayload.role !== 'employee' && !isInstalled) {
        try {
          const accountKey = (user?.email || 'user').trim().toLowerCase();
          const promptKey = `ct_post_signup_install_v1_${accountKey}`;
          if (!localStorage.getItem(promptKey)) {
            localStorage.setItem(promptKey, '1');
            setInstallModalOpen(true);
          }
        } catch {
          // ignore storage errors
        }
      }
      setOpenClients((prev) => {
        if (prev.size > 0 || cloudData.cmd.length === 0) return prev;
        return new Set([cloudData.cmd[0].nom.trim().toLowerCase()]);
      });
    } catch {
      // Offline fallback: keep local snapshot visible
      const local = readLocalData();
      setData(local);
      setLocalSnapshotCount(local.cmd.length);
    } finally {
      setLoadingCloud(false);
    }
  }, [isInstalled, persistLocal, user?.email]);

  const flushSyncQueue = useCallback(
    async (silent = false) => {
      if (!user || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
      let queue = readSyncQueue();
      if (queue.length === 0) return;

      setSyncing(true);
      try {
        while (queue.length > 0) {
          const item = queue[0];
          let res: Response;

          if (item.type === 'create_order') {
            res = await authFetch('/api/orders', {
              method: 'POST',
              body: JSON.stringify(item.payload),
            });
            if (res.ok) {
              const { order } = (await res.json()) as { order: TailorOrder };
              queue = replaceOrderIdInQueue(queue.slice(1), item.localOrderId, order.id);
              writeSyncQueue(queue);
              setPendingSyncCount(queue.length);
              continue;
            }
          } else if (item.type === 'update_order') {
            res = await authFetch(`/api/orders/${item.orderId}`, {
              method: 'PUT',
              body: JSON.stringify(item.payload),
            });
          } else if (item.type === 'add_payment') {
            res = await authFetch(`/api/orders/${item.orderId}/payments`, {
              method: 'POST',
              body: JSON.stringify({ amount: item.amount }),
            });
          } else if (item.type === 'toggle_delivered') {
            res = await authFetch(`/api/orders/${item.orderId}/delivered`, {
              method: 'PATCH',
              body: JSON.stringify({ livre: item.livre }),
            });
          } else if (item.type === 'delete_order') {
            res = await authFetch(`/api/orders/${item.orderId}`, {
              method: 'DELETE',
            });
          } else if (item.type === 'update_settings') {
            res = await authFetch('/api/settings', {
              method: 'PUT',
              body: JSON.stringify(item.payload),
            });
          } else {
            res = await authFetch('/api/subscription/pay', {
              method: 'POST',
              body: JSON.stringify({
                plan: item.plan,
                method: item.method,
                phone: item.phone,
              }),
            });
          }

          if (res.ok) {
            queue = queue.slice(1);
            writeSyncQueue(queue);
            setPendingSyncCount(queue.length);
          } else if (res.status === 402 || res.status === 403) {
            // Suspended or expired on server — drop blocked write and notify user
            const errBody = await res.json().catch(() => ({}));
            queue = queue.slice(1);
            writeSyncQueue(queue);
            setPendingSyncCount(queue.length);
            if (res.status === 402 && !isEmployee) {
              navigateTab('subscription');
            }
            showToast(
              errBody.error ||
                (res.status === 403
                  ? 'Votre accès a été suspendu par l’administrateur.'
                  : t(lang, 'Votre essai gratuit de 7 jours est terminé.')),
              true,
            );
            break;
          } else if (res.status >= 400 && res.status < 500) {
            // Drop invalid stale item so queue cannot deadlock
            queue = queue.slice(1);
            writeSyncQueue(queue);
            setPendingSyncCount(queue.length);
          } else {
            // Server error: keep remaining queue for next retry
            break;
          }
        }

        if (readSyncQueue().length === 0) {
          await loadCloudData();
          if (!silent) {
            showToast(t(lang, 'Tout est synchronisé.'));
          }
        }
      } catch {
        // Still offline — keep queue intact
      } finally {
        setSyncing(false);
        setPendingSyncCount(readSyncQueue().length);
      }
    },
    [lang, loadCloudData, navigateTab, showToast, user],
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setFirebaseUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        clearManualSession();
        setManualUser(null);
        setAuthModalOpen(false);
        if (readSyncQueue().length > 0 && navigator.onLine) {
          void flushSyncQueue(true);
        } else {
          void loadCloudData();
        }
      } else if (!manualUserRef.current) {
        setHasPin(false);
        setPinUpdatedAt(null);
        const local = readLocalData();
        setData(local);
        setLocalSnapshotCount(local.cmd.length);
      }
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Automatically flush offline queue whenever connectivity returns
  useEffect(() => {
    if (isOnline && user && readSyncQueue().length > 0) {
      void flushSyncQueue(false);
    }
  }, [isOnline, user, flushSyncQueue]);

  // Open the first client group initially when orders exist
  useEffect(() => {
    if (openClients.size === 0 && data.cmd.length > 0 && !searchQuery.trim()) {
      const groups = groupOrdersByClient(data.cmd, todayISO);
      if (groups.length > 0) {
        setOpenClients(new Set([groups[0].key]));
      }
    }
    // Only seed on initial mount / data swap
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.cmd.length]);

  const atelierProfile = useMemo<AtelierProfile>(
    () => ({
      name: data.atelier ?? '',
      logo: isSafeImageDataUrl(data.atelierLogo) ? data.atelierLogo : '',
      phone: data.atelierPhone ?? '',
      email: data.atelierEmail ?? '',
      address: data.atelierAddress ?? '',
      country: data.atelierCountry ?? '',
      city: data.atelierCity ?? '',
      neighborhood: data.atelierNeighborhood ?? '',
      street: data.atelierStreet ?? '',
      lat: data.atelierLat ?? '',
      lng: data.atelierLng ?? '',
    }),
    [
      data.atelier,
      data.atelierLogo,
      data.atelierPhone,
      data.atelierEmail,
      data.atelierAddress,
      data.atelierCountry,
      data.atelierCity,
      data.atelierNeighborhood,
      data.atelierStreet,
      data.atelierLat,
      data.atelierLng,
    ],
  );

  const scopedOrders = useMemo(() => {
    if (isEmployee || employeeFilter === 'all') return data.cmd;
    if (employeeFilter === 'owner') {
      return data.cmd.filter((o) => !o.createdByEmployeeId);
    }
    return data.cmd.filter((o) => String(o.createdByEmployeeId ?? '') === employeeFilter);
  }, [data.cmd, employeeFilter, isEmployee]);

  const summary = useMemo(() => computeSummary(scopedOrders, todayISO), [scopedOrders, todayISO]);
  const collectedThisMonth = useMemo(() => computeCollectedThisMonth(scopedOrders), [scopedOrders]);
  const subscriptionStatus = useMemo(
    () => computeSubscriptionStatus(data.trialStartedAt, data.subscription),
    [data.trialStartedAt, data.subscription],
  );
  const allClientGroups = useMemo(
    () => groupOrdersByClient(scopedOrders, todayISO),
    [scopedOrders, todayISO],
  );
  const filteredOrders = useMemo(
    () => filterOrders(scopedOrders, searchQuery, filter, todayISO),
    [scopedOrders, searchQuery, filter, todayISO],
  );
  const visibleGroups = useMemo(
    () => groupOrdersByClient(filteredOrders, todayISO),
    [filteredOrders, todayISO],
  );

  const ensureAccessOrPrompt = useCallback((): boolean => {
    if (isSuspended) {
      showToast(
        data.suspendedReason
          ? `Votre accès est suspendu : ${data.suspendedReason}`
          : 'Votre accès a été suspendu par l’administrateur.',
        true,
      );
      return false;
    }
    if (subscriptionStatus.isAccessAllowed) return true;
    if (!isEmployee) setTab('subscription');
    showToast(t(lang, 'Votre essai gratuit de 7 jours est terminé.'), true);
    return false;
  }, [data.suspendedReason, isEmployee, isSuspended, lang, showToast, subscriptionStatus.isAccessAllowed]);

  const handleOpenNewOrder = () => {
    if (!ensureAccessOrPrompt()) return;
    setEditingOrder(null);
    setPrefillClient(null);
    setFormOpen(true);
  };

  const handleOpenNewOrderForClient = (client: ClientGroup) => {
    if (!ensureAccessOrPrompt()) return;
    setEditingOrder(null);
    setPrefillClient({
      nom: client.name,
      tel: client.phone,
      m: client.latestMeasurements,
      autres: client.latestAutres,
    });
    setFormOpen(true);
  };

  const handleEditOrder = (order: TailorOrder) => {
    if (!ensureAccessOrPrompt()) return;
    setPrefillClient(null);
    setEditingOrder(order);
    setFormOpen(true);
  };

  const handleSaveOrder = async (
    input: OrderInput,
    existingId: string | null,
  ): Promise<string | null> => {
    setSavingOrder(true);
    const todayDisplay = new Date().toLocaleDateString('fr-FR');
    const monthKey = currentMonthKey();
    const livreValue = existingId ? editingOrder?.livre ?? false : false;
    const localId = existingId || `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const actorName = isEmployee ? activeAccount?.employeeName || activeAccount?.email || '' : '';
    const buildLocalOrder = (orderId: string): TailorOrder =>
      existingId
        ? (() => {
            const prev = editingOrder as TailorOrder;
            const prevHist = Array.isArray(prev.hist) ? prev.hist : [];
            const diff = input.paye - prev.paye;
            return {
              ...prev,
              ...input,
              id: orderId,
              hist:
                diff !== 0
                  ? [...prevHist, { v: diff, m: monthKey, d: todayDisplay, ...(actorName ? { par: actorName } : {}) }]
                  : prevHist,
              dernier:
                diff > 0
                  ? { v: diff, j: todayDisplay, ...(actorName ? { par: actorName } : {}) }
                  : prev.dernier ?? null,
            };
          })()
        : {
            ...input,
            id: orderId,
            livre: false,
            ...(actorName ? { createdByName: actorName } : {}),
            hist:
              input.paye > 0
                ? [{ v: input.paye, m: monthKey, d: todayDisplay, ...(actorName ? { par: actorName } : {}) }]
                : [],
            dernier:
              input.paye > 0
                ? { v: input.paye, j: todayDisplay, ...(actorName ? { par: actorName } : {}) }
                : null,
          };

    try {
      // Save immediately on the phone first (offline-first)
      const localOrder = buildLocalOrder(localId);
      const localNextCmd = existingId
        ? data.cmd.map((c) => (c.id === existingId ? localOrder : c))
        : [...data.cmd, localOrder];
      persistLocal({ ...data, cmd: localNextCmd });

      if (user) {
        const shouldQueueOffline = !isOnline || Boolean(existingId && existingId.startsWith('tmp-'));
        if (shouldQueueOffline) {
          const q = enqueueSyncItem(
            existingId
              ? {
                  id: makeQueueId(),
                  type: 'update_order',
                  orderId: existingId,
                  payload: { ...input, livre: livreValue },
                  createdAt: Date.now(),
                }
              : {
                  id: makeQueueId(),
                  type: 'create_order',
                  localOrderId: localId,
                  payload: { ...input, livre: false },
                  createdAt: Date.now(),
                },
          );
          setPendingSyncCount(q.length);
        } else {
          try {
            const res = await authFetch(
              existingId ? `/api/orders/${existingId}` : '/api/orders',
              {
                method: existingId ? 'PUT' : 'POST',
                body: JSON.stringify({ ...input, livre: livreValue }),
              },
            );
            if (!res.ok) {
              if (res.status === 402 || res.status === 403) {
                const errJson = await res.json().catch(() => ({}));
                await loadCloudData();
                setFormOpen(false);
                setEditingOrder(null);
                setPrefillClient(null);
                if (res.status === 402 && !isEmployee) navigateTab('subscription');
                showToast(
                  errJson.error ||
                    (res.status === 403
                      ? 'Votre accès a été suspendu par l’administrateur.'
                      : t(lang, 'Votre essai gratuit de 7 jours est terminé.')),
                  true,
                );
                return null;
              }
              const errJson = await res.json().catch(() => ({}));
              return errJson.error || t(lang, 'Erreur de sauvegarde');
            }
            const { order } = (await res.json()) as { order: TailorOrder };
            const syncedCmd = existingId
              ? localNextCmd.map((c) => (c.id === existingId ? order : c))
              : localNextCmd.map((c) => (c.id === localId ? order : c));
            persistLocal({ ...data, cmd: syncedCmd });
          } catch (err) {
            if (isNetworkError(err)) {
              const q = enqueueSyncItem(
                existingId
                  ? {
                      id: makeQueueId(),
                      type: 'update_order',
                      orderId: existingId,
                      payload: { ...input, livre: livreValue },
                      createdAt: Date.now(),
                    }
                  : {
                      id: makeQueueId(),
                      type: 'create_order',
                      localOrderId: localId,
                      payload: { ...input, livre: false },
                      createdAt: Date.now(),
                    },
              );
              setPendingSyncCount(q.length);
            } else {
              return t(lang, 'Erreur de sauvegarde');
            }
          }
        }
      }

      setOpenClients((prev) => new Set(prev).add(input.nom.trim().toLowerCase()));
      setFormOpen(false);
      setEditingOrder(null);
      setPrefillClient(null);
      showToast(t(lang, 'Commande enregistrée.'));
      return null;
    } catch {
      return t(lang, 'Erreur de sauvegarde');
    } finally {
      setSavingOrder(false);
    }
  };

  const handleAddPayment = async (order: TailorOrder, amount: number) => {
    if (!ensureAccessOrPrompt()) return;
    const todayDisplay = new Date().toLocaleDateString('fr-FR');
    const monthKey = currentMonthKey();
    const actorName = isEmployee ? activeAccount?.employeeName || activeAccount?.email || '' : '';
    const localNextCmd = data.cmd.map((c) =>
      c.id === order.id
        ? {
            ...c,
            paye: c.paye + amount,
            hist: [
              ...(Array.isArray(c.hist) ? c.hist : []),
              { v: amount, m: monthKey, d: todayDisplay, ...(actorName ? { par: actorName } : {}) },
            ],
            dernier: { v: amount, j: todayDisplay, ...(actorName ? { par: actorName } : {}) },
          }
        : c,
    );
    persistLocal({ ...data, cmd: localNextCmd });

    if (user) {
      if (!isOnline || order.id.startsWith('tmp-')) {
        const q = enqueueSyncItem({
          id: makeQueueId(),
          type: 'add_payment',
          orderId: order.id,
          amount,
          createdAt: Date.now(),
        });
        setPendingSyncCount(q.length);
      } else {
        try {
          const res = await authFetch(`/api/orders/${order.id}/payments`, {
            method: 'POST',
            body: JSON.stringify({ amount }),
          });
          if (!res.ok) {
            if (res.status === 402 || res.status === 403) {
              const errJson = await res.json().catch(() => ({}));
              await loadCloudData();
              if (res.status === 402 && !isEmployee) navigateTab('subscription');
              showToast(
                errJson.error ||
                  (res.status === 403
                    ? 'Votre accès a été suspendu par l’administrateur.'
                    : t(lang, 'Votre essai gratuit de 7 jours est terminé.')),
                true,
              );
              return;
            }
            const errJson = await res.json().catch(() => ({}));
            showToast(errJson.error || t(lang, 'Vérifiez le montant'), true);
            await loadCloudData();
            return;
          }
          const { order: updated } = (await res.json()) as { order: TailorOrder };
          persistLocal({
            ...data,
            cmd: data.cmd.map((c) => (c.id === order.id ? updated : c)),
          });
        } catch (err) {
          if (isNetworkError(err)) {
            const q = enqueueSyncItem({
              id: makeQueueId(),
              type: 'add_payment',
              orderId: order.id,
              amount,
              createdAt: Date.now(),
            });
            setPendingSyncCount(q.length);
          } else {
            showToast(t(lang, 'Erreur de sauvegarde'), true);
            return;
          }
        }
      }
    }
    showToast(t(lang, 'Paiement enregistré.'));
  };

  const handleToggleDelivered = async (order: TailorOrder, nextDelivered: boolean) => {
    if (!ensureAccessOrPrompt()) return;
    const localNextCmd = data.cmd.map((c) =>
      c.id === order.id ? { ...c, livre: nextDelivered } : c,
    );
    persistLocal({ ...data, cmd: localNextCmd });

    if (user) {
      if (!isOnline || order.id.startsWith('tmp-')) {
        const q = enqueueSyncItem({
          id: makeQueueId(),
          type: 'toggle_delivered',
          orderId: order.id,
          livre: nextDelivered,
          createdAt: Date.now(),
        });
        setPendingSyncCount(q.length);
      } else {
        try {
          const res = await authFetch(`/api/orders/${order.id}/delivered`, {
            method: 'PATCH',
            body: JSON.stringify({ livre: nextDelivered }),
          });
          if (!res.ok) {
            if (res.status === 402 || res.status === 403) {
              const errJson = await res.json().catch(() => ({}));
              await loadCloudData();
              if (res.status === 402 && !isEmployee) navigateTab('subscription');
              showToast(
                errJson.error ||
                  (res.status === 403
                    ? 'Votre accès a été suspendu par l’administrateur.'
                    : t(lang, 'Votre essai gratuit de 7 jours est terminé.')),
                true,
              );
              return;
            }
            throw new Error('Failed');
          }
          const { order: updated } = (await res.json()) as { order: TailorOrder };
          persistLocal({
            ...data,
            cmd: data.cmd.map((c) => (c.id === order.id ? updated : c)),
          });
        } catch (err) {
          if (isNetworkError(err)) {
            const q = enqueueSyncItem({
              id: makeQueueId(),
              type: 'toggle_delivered',
              orderId: order.id,
              livre: nextDelivered,
              createdAt: Date.now(),
            });
            setPendingSyncCount(q.length);
          } else {
            showToast(t(lang, 'Erreur de sauvegarde'), true);
          }
        }
      }
    }
  };

  const handleDeleteOrder = async (order: TailorOrder) => {
    if (!ensureAccessOrPrompt()) return;
    persistLocal({
      ...data,
      cmd: data.cmd.filter((c) => c.id !== order.id),
    });

    if (user) {
      if (!isOnline || order.id.startsWith('tmp-')) {
        const q = enqueueSyncItem({
          id: makeQueueId(),
          type: 'delete_order',
          orderId: order.id,
          createdAt: Date.now(),
        });
        setPendingSyncCount(q.length);
      } else {
        try {
          const res = await authFetch(`/api/orders/${order.id}`, {
            method: 'DELETE',
          });
          if (!res.ok) {
            if (res.status === 402 || res.status === 403) {
              const errJson = await res.json().catch(() => ({}));
              await loadCloudData();
              if (res.status === 402 && !isEmployee) navigateTab('subscription');
              showToast(
                errJson.error ||
                  (res.status === 403
                    ? 'Votre accès a été suspendu par l’administrateur.'
                    : t(lang, 'Votre essai gratuit de 7 jours est terminé.')),
                true,
              );
              return;
            }
            throw new Error('Failed');
          }
        } catch (err) {
          if (isNetworkError(err)) {
            const q = enqueueSyncItem({
              id: makeQueueId(),
              type: 'delete_order',
              orderId: order.id,
              createdAt: Date.now(),
            });
            setPendingSyncCount(q.length);
          } else {
            showToast(t(lang, 'Erreur de sauvegarde'), true);
            return;
          }
        }
      }
    }
    showToast(t(lang, 'Commande supprimée.'));
  };

  const handleSubscriptionPay = async (
    planId: SubscriptionPlanId,
    methodId: PaymentMethodId,
    phone: string,
  ): Promise<string | null> => {
    setPayingSubscription(true);
    try {
      const nowISO = new Date().toISOString();
      const { periodStart, periodEnd, plan } = calculateSubscriptionExpiry(
        data.subscription?.expiresAt,
        planId,
      );
      const bytes = new Uint8Array(4);
      crypto.getRandomValues(bytes);
      const suffix = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase();
      const localRecord: SubscriptionPaymentRecord = {
        id: `sub-${Date.now()}-${suffix}`,
        plan: plan.id,
        method: methodId,
        amount: plan.price,
        durationDays: plan.durationDays,
        phone,
        reference: `CT-${suffix}`,
        status: 'pending',
        periodStart,
        periodEnd,
        createdAt: nowISO,
      };

      const appendPendingLocal = () => {
        persistLocal({
          ...data,
          subscription: {
            plan: data.subscription?.plan ?? null,
            expiresAt: data.subscription?.expiresAt ?? null,
            history: [localRecord, ...(data.subscription?.history ?? [])],
          },
        });
      };

      if (user && isOnline) {
        try {
          const res = await authFetch('/api/subscription/pay', {
            method: 'POST',
            body: JSON.stringify({ plan: planId, method: methodId, phone }),
          });
          if (!res.ok) {
            const errJson = await res.json().catch(() => ({}));
            return errJson.error || t(lang, 'Erreur de sauvegarde');
          }
          const payload = (await res.json()) as { subscription: AtelierData['subscription'] };
          persistLocal({ ...data, subscription: payload.subscription });
        } catch (err) {
          if (isNetworkError(err)) {
            const q = enqueueSyncItem({
              id: makeQueueId(),
              type: 'pay_subscription',
              plan: planId,
              method: methodId,
              phone,
              createdAt: Date.now(),
            });
            setPendingSyncCount(q.length);
            appendPendingLocal();
          } else {
            return t(lang, 'Erreur de sauvegarde');
          }
        }
      } else {
        if (user) {
          const q = enqueueSyncItem({
            id: makeQueueId(),
            type: 'pay_subscription',
            plan: planId,
            method: methodId,
            phone,
            createdAt: Date.now(),
          });
          setPendingSyncCount(q.length);
        }
        appendPendingLocal();
      }
      showToast(
        t(
          lang,
          'Demande envoyée. L’administrateur va vérifier et activer votre abonnement.',
        ),
      );
      return null;
    } catch {
      return t(lang, 'Erreur de sauvegarde');
    } finally {
      setPayingSubscription(false);
    }
  };

  const handleSaveProfile = async (profile: AtelierProfile) => {
    const composedAddress =
      profile.address?.trim() ||
      [profile.street, profile.neighborhood, profile.city, profile.country]
        .map((v) => (v ?? '').trim())
        .filter(Boolean)
        .join(', ');
    const nextData: AtelierData = {
      ...data,
      atelier: profile.name,
      atelierLogo: profile.logo ?? '',
      atelierPhone: profile.phone ?? '',
      atelierEmail: profile.email ?? '',
      atelierAddress: composedAddress,
      atelierCountry: profile.country ?? '',
      atelierCity: profile.city ?? '',
      atelierNeighborhood: profile.neighborhood ?? '',
      atelierStreet: profile.street ?? '',
      atelierLat: profile.lat ?? '',
      atelierLng: profile.lng ?? '',
    };
    persistLocal(nextData);

    const payload = {
      atelier: profile.name,
      atelierLogo: profile.logo ?? '',
      atelierPhone: profile.phone ?? '',
      atelierEmail: profile.email ?? '',
      atelierAddress: composedAddress,
      atelierCountry: profile.country ?? '',
      atelierCity: profile.city ?? '',
      atelierNeighborhood: profile.neighborhood ?? '',
      atelierStreet: profile.street ?? '',
      atelierLat: profile.lat ?? '',
      atelierLng: profile.lng ?? '',
    };

    if (user) {
      if (!isOnline) {
        const q = enqueueSyncItem({
          id: makeQueueId(),
          type: 'update_settings',
          payload,
          createdAt: Date.now(),
        });
        setPendingSyncCount(q.length);
      } else {
        try {
          const res = await authFetch('/api/settings', {
            method: 'PUT',
            body: JSON.stringify(payload),
          });
          if (!res.ok) throw new Error('Failed');
        } catch (err) {
          if (isNetworkError(err)) {
            const q = enqueueSyncItem({
              id: makeQueueId(),
              type: 'update_settings',
              payload,
              createdAt: Date.now(),
            });
            setPendingSyncCount(q.length);
          } else {
            showToast(t(lang, 'Erreur de sauvegarde'), true);
            return;
          }
        }
      }
    }
    showToast(t(lang, 'Enregistrer'));
  };

  const handleAddPermanentClient = async (input: {
    nom: string;
    tel: string;
    autres?: string;
  }) => {
    const cleanName = input.nom.trim();
    if (!cleanName) return;
    const key = cleanName.toLowerCase();
    const nowIso = new Date().toISOString();
    const localRecord: SavedClientRecord = {
      id: `local-${Date.now()}`,
      clientKey: key,
      nom: cleanName,
      tel: input.tel.trim(),
      m: {},
      autres: (input.autres ?? '').trim(),
      createdAt: nowIso,
      updatedAt: nowIso,
      deletedAt: null,
    };
    const existing = data.savedClients ?? [];
    const nextList = [
      localRecord,
      ...existing.filter((c) => c.clientKey !== key),
    ];
    persistLocal({ ...data, savedClients: nextList });

    if (user && isOnline) {
      try {
        const res = await authFetch('/api/clients', {
          method: 'POST',
          body: JSON.stringify({
            nom: cleanName,
            tel: input.tel.trim(),
            autres: (input.autres ?? '').trim(),
          }),
        });
        if (res.ok) {
          const body = (await res.json()) as { savedClient?: SavedClientRecord };
          if (body.savedClient) {
            persistLocal({
              ...data,
              savedClients: [
                body.savedClient,
                ...existing.filter((c) => c.clientKey !== body.savedClient!.clientKey),
              ],
            });
          }
        }
      } catch {
        // Keep local record safely
      }
    }
    showToast('Client enregistré dans votre base.');
  };

  const handleDeletePermanentClient = async (clientKey: string) => {
    const key = clientKey.trim().toLowerCase();
    if (!key) return;
    const nowIso = new Date().toISOString();
    const existing = data.savedClients ?? [];
    const hasExisting = existing.some((c) => c.clientKey === key);
    const nextList: SavedClientRecord[] = hasExisting
      ? existing.map((c) => (c.clientKey === key ? { ...c, deletedAt: nowIso } : c))
      : [
          ...existing,
          {
            id: `local-${Date.now()}`,
            clientKey: key,
            nom: key,
            tel: '',
            m: {},
            autres: '',
            createdAt: nowIso,
            updatedAt: nowIso,
            deletedAt: nowIso,
          },
        ];
    persistLocal({ ...data, savedClients: nextList });

    if (user && isOnline) {
      try {
        await authFetch(`/api/clients/${encodeURIComponent(key)}`, {
          method: 'DELETE',
        });
      } catch {
        // Keep local deletion safely
      }
    }
    showToast('Client retiré de votre base.');
  };

  const handleChangeLang = async (nextLang: Lang) => {
    persistLocal({ ...data, lang: nextLang });
    if (user) {
      if (!isOnline) {
        const q = enqueueSyncItem({
          id: makeQueueId(),
          type: 'update_settings',
          payload: { lang: nextLang },
          createdAt: Date.now(),
        });
        setPendingSyncCount(q.length);
      } else {
        try {
          await authFetch('/api/settings', {
            method: 'PUT',
            body: JSON.stringify({ lang: nextLang }),
          });
        } catch {
          const q = enqueueSyncItem({
            id: makeQueueId(),
            type: 'update_settings',
            payload: { lang: nextLang },
            createdAt: Date.now(),
          });
          setPendingSyncCount(q.length);
        }
      }
    }
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      setAuthModalOpen(false);
    } catch {
      showToast(t(lang, 'Erreur de sauvegarde'), true);
    }
  };

  const handleManualSession = async (
    token: string,
    sessionUser: ManualSessionUser,
    pinUpdated?: boolean,
  ) => {
    setManualSession(token, sessionUser);
    setManualUser(sessionUser);
    setAuthModalOpen(false);
    if (pinUpdated) {
      setHasPin(true);
      setPinUpdatedAt(new Date().toISOString());
    }
    if (readSyncQueue().length > 0 && navigator.onLine) {
      await flushSyncQueue(true);
    } else {
      await loadCloudData();
    }
    showToast(
      pinUpdated
        ? 'Connecté et code PIN à 4 chiffres mis à jour.'
        : `Connecté (${sessionUser.email}).`,
    );
  };

  const handleSignOut = async () => {
    try {
      await logOut();
      setManualUser(null);
      setEmployees([]);
      setLots([]);
      setEmployeeFilter('all');
      setHasPin(false);
      setPinUpdatedAt(null);
      setData((prev) => ({ ...prev, isAdmin: false, suspendedAt: null, suspendedReason: '' }));
      navigateTab('orders');
    } catch {
      showToast(t(lang, 'Erreur de sauvegarde'), true);
    }
  };

  const handleSyncNow = async () => {
    if (!user) return;
    if (readSyncQueue().length > 0) {
      await flushSyncQueue(false);
      return;
    }
    setSyncing(true);
    try {
      const local = readLocalData();
      const res = await authFetch('/api/import', {
        method: 'POST',
        body: JSON.stringify(local),
      });
      if (!res.ok) throw new Error('Sync failed');
      const merged = (await res.json()) as AtelierData;
      persistLocal(merged);
      showToast(t(lang, 'Synchronisation terminée.'));
    } catch {
      showToast(t(lang, 'Erreur de sauvegarde'), true);
    } finally {
      setSyncing(false);
    }
  };

  const handleExportBackup = () => {
    const file = new File([JSON.stringify(data, null, 2)], 'cahier-tailleur-sauvegarde.json', {
      type: 'application/json',
    });
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(t(lang, 'Sauvegarde téléchargée.'));
  };

  const handleImportBackup = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseBackupJson(text);
      if (!parsed) {
        showToast(t(lang, 'Ce fichier n’est pas une sauvegarde.'), true);
        return;
      }
      if (user) {
        const res = await authFetch('/api/import', {
          method: 'POST',
          body: JSON.stringify(parsed),
        });
        if (!res.ok) throw new Error('Import failed');
        const merged = (await res.json()) as AtelierData;
        setData(merged);
      } else {
        const mergedCmd = mergeBackupOrders(data.cmd, parsed.cmd);
        persistLocal({
          ...data,
          atelier: data.atelier || parsed.atelier || '',
          lang: data.lang,
          cmd: mergedCmd,
        });
      }
      showToast(t(lang, 'Sauvegarde rechargée.'));
    } catch {
      showToast(t(lang, 'Ce fichier n’est pas une sauvegarde.'), true);
    }
  };

  const handleLoadSampleData = () => {
    const seed = createSeedData(todayISO);
    persistLocal({
      ...data,
      atelier: data.atelier || seed.atelier,
      lang: data.lang,
      cmd: mergeBackupOrders(data.cmd, seed.cmd),
    });
    showToast(t(lang, 'Exemples chargés.'));
  };

  const handleClearLocal = () => {
    persistLocal({ ...data, atelier: data.atelier, lang: data.lang, cmd: [] });
    setOpenClients(new Set());
  };

  const toggleClientAccordion = (key: string) => {
    setOpenClients((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const filterTabs: { id: OrderFilter; label: string; count?: number }[] = [
    { id: 'all', label: t(lang, 'Tout'), count: summary.totalCount },
    { id: 'late', label: t(lang, 'En retard'), count: summary.lateCount },
    { id: 'unpaid', label: t(lang, 'À payer') },
    { id: 'delivered', label: t(lang, 'Livrées'), count: summary.deliveredCount },
  ];

  const brandTitle = data.atelier.trim() || t(lang, 'Cahier du tailleur');

  if (tab === 'privacy') {
    return <PrivacyPolicyView onBack={() => navigateTab('orders')} />;
  }

  if (tab === 'agent') {
    return (
      <>
        <AgentPortalView
          lang={lang}
          darkMode={darkMode}
          onToggleDark={() => setDarkMode((d) => !d)}
          onBackToApp={() => navigateTab('orders')}
          onFeedback={showToast}
        />
        {statusMessage && (
          <div
            role="status"
            aria-live="polite"
            className={`fixed bottom-5 end-5 z-[60] max-w-sm rounded-xl border px-4 py-3 text-sm font-medium shadow-lg ${
              statusMessage.isError
                ? 'border-[#f5c2c0] dark:border-[#7a2a2a] bg-[#fef3f2] dark:bg-[#3a1a1a] text-[#b42318] dark:text-[#ffb4ab]'
                : 'border-[#b9d9ea] dark:border-[#2f5b77] bg-white dark:bg-[#132b3b] text-[#0f2d42] dark:text-[#e6f4fc]'
            }`}
          >
            {statusMessage.text}
          </div>
        )}
      </>
    );
  }

  if (tab === 'admin') {
    return (
      <>
        {gmpQuotaExceeded && (
          <div
            role="alert"
            className="sticky top-0 z-[70] w-full bg-[#fffaeb] dark:bg-[#33240f] border-b border-[#f5c79e] dark:border-[#6e4f1e] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#93370d] dark:text-[#fde6c4]"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-[#b54708] dark:text-[#fdb022]" />
              <span>
                Le quota de la clé de démonstration Google Maps a été atteint. Connectez votre propre clé Google Cloud API pour continuer sans interruption.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setGmpQuotaExceeded(false)}
              className="px-2 py-0.5 rounded border border-[#e3b27e] dark:border-[#6e4f1e] font-semibold"
            >
              Fermer
            </button>
          </div>
        )}
        <AdminView
          lang={lang}
          darkMode={darkMode}
          account={activeAccount}
          hasPin={hasPin}
          pinUpdatedAt={pinUpdatedAt}
          onToggleDark={() => setDarkMode((d) => !d)}
          onSignInGoogle={handleSignIn}
          onManualSession={handleManualSession}
          onSignOut={handleSignOut}
          onBackToApp={() => navigateTab('orders')}
          onPinUpdated={(iso) => {
            setHasPin(true);
            setPinUpdatedAt(iso);
          }}
          onFeedback={showToast}
        />
        {statusMessage && (
          <div
            role="status"
            aria-live="polite"
            className={`fixed bottom-5 end-5 z-[60] max-w-sm rounded-xl border px-4 py-3 text-sm font-medium shadow-lg ${
              statusMessage.isError
                ? 'border-[#f5c2c0] dark:border-[#7a2a2a] bg-[#fef3f2] dark:bg-[#3a1a1a] text-[#b42318] dark:text-[#ffb4ab]'
                : 'border-[#b9d9ea] dark:border-[#2f5b77] bg-white dark:bg-[#132b3b] text-[#0f2d42] dark:text-[#e6f4fc]'
            }`}
          >
            {statusMessage.text}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="min-h-dvh flex flex-col bg-[#f4f8fb] dark:bg-[#0c1d29] text-[#0f2d42] dark:text-[#e6f4fc] transition-colors">
      {/* Top Bar: Brand wordmark — Nav links — Language, Theme, Account & Primary CTA */}
      <header className="sticky top-0 z-30 pt-[env(safe-area-inset-top,0px)] bg-white/95 dark:bg-[#102433]/95 backdrop-blur-md border-b border-[#d9e6f0] dark:border-[#24445a]">
        <div className="w-full px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <button
            type="button"
            onClick={() => navigateTab('orders')}
            className="font-display text-base sm:text-lg lg:text-xl font-bold tracking-tight text-[#0f2d42] dark:text-[#e6f4fc] whitespace-nowrap truncate min-w-0 max-w-[155px] sm:max-w-[230px] lg:max-w-[260px]"
          >
            {brandTitle}
          </button>

          <nav
            aria-label="Navigation principale"
            className="hidden md:flex items-center gap-3 lg:gap-5 xl:gap-6 text-xs lg:text-sm font-medium min-w-0"
          >
            <button
              type="button"
              onClick={() => navigateTab('orders')}
              className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                tab === 'orders'
                  ? 'border-[#0b6fa8] dark:border-[#7cc9f2] text-[#0f2d42] dark:text-[#e6f4fc]'
                  : 'border-transparent text-[#4b677d] dark:text-[#9dbdd2] hover:text-[#0f2d42] dark:hover:text-[#e6f4fc]'
              }`}
            >
              {t(lang, 'Commandes')}
            </button>
            <button
              type="button"
              onClick={() => navigateTab('lots')}
              className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                tab === 'lots'
                  ? 'border-[#0b6fa8] dark:border-[#7cc9f2] text-[#0f2d42] dark:text-[#e6f4fc]'
                  : 'border-transparent text-[#4b677d] dark:text-[#9dbdd2] hover:text-[#0f2d42] dark:hover:text-[#e6f4fc]'
              }`}
            >
              {t(lang, 'Lots')}
            </button>
            <button
              type="button"
              onClick={() => navigateTab('clients')}
              className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                tab === 'clients'
                  ? 'border-[#0b6fa8] dark:border-[#7cc9f2] text-[#0f2d42] dark:text-[#e6f4fc]'
                  : 'border-transparent text-[#4b677d] dark:text-[#9dbdd2] hover:text-[#0f2d42] dark:hover:text-[#e6f4fc]'
              }`}
            >
              {t(lang, 'Clients')}
            </button>
            <button
              type="button"
              onClick={() => navigateTab('history')}
              className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                tab === 'history'
                  ? 'border-[#0b6fa8] dark:border-[#7cc9f2] text-[#0f2d42] dark:text-[#e6f4fc]'
                  : 'border-transparent text-[#4b677d] dark:text-[#9dbdd2] hover:text-[#0f2d42] dark:hover:text-[#e6f4fc]'
              }`}
            >
              {t(lang, 'Historique')}
            </button>
            {!isEmployee && (
              <>
                <button
                  type="button"
                  onClick={() => navigateTab('subscription')}
                  className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    tab === 'subscription'
                      ? 'border-[#0b6fa8] dark:border-[#7cc9f2] text-[#0f2d42] dark:text-[#e6f4fc]'
                      : 'border-transparent text-[#4b677d] dark:text-[#9dbdd2] hover:text-[#0f2d42] dark:hover:text-[#e6f4fc]'
                  }`}
                >
                  {t(lang, 'Abonnement')}
                </button>
                <button
                  type="button"
                  onClick={() => navigateTab('settings')}
                  className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    tab === 'settings'
                      ? 'border-[#0b6fa8] dark:border-[#7cc9f2] text-[#0f2d42] dark:text-[#e6f4fc]'
                      : 'border-transparent text-[#4b677d] dark:text-[#9dbdd2] hover:text-[#0f2d42] dark:hover:text-[#e6f4fc]'
                  }`}
                >
                  {t(lang, 'Paramètres')}
                </button>
                {data.isAdmin && (
                  <button
                    type="button"
                    onClick={() => navigateTab('admin')}
                    className="py-1.5 border-b-2 border-transparent text-[#4b677d] dark:text-[#9dbdd2] hover:text-[#0f2d42] dark:hover:text-[#e6f4fc] transition-colors whitespace-nowrap shrink-0 flex items-center gap-1"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span className="hidden lg:inline">{t(lang, 'Administration')}</span>
                  </button>
                )}
              </>
            )}
          </nav>

          {/* Right cluster: Language icon, Theme icon, Account icon, Primary CTA */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <label
              title={t(lang, 'Langue')}
              className="relative min-h-[38px] min-w-[38px] sm:px-2.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1c394d] flex items-center justify-center gap-1 cursor-pointer transition-colors"
            >
              <Globe className="w-4 h-4 shrink-0 text-[#0b6fa8] dark:text-[#7cc9f2]" />
              <span className="hidden sm:inline text-[11px] font-bold uppercase tracking-wide">
                {lang}
              </span>
              <select
                value={lang}
                aria-label={t(lang, 'Langue')}
                onChange={(e) => void handleChangeLang(e.target.value as Lang)}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.shortLabel} · {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              title={darkMode ? t(lang, 'Clair') : t(lang, 'Sombre')}
              aria-label={darkMode ? t(lang, 'Clair') : t(lang, 'Sombre')}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1c394d] transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {isEmployee ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                title={t(lang, 'Déconnexion')}
                aria-label={t(lang, 'Déconnexion')}
                className="min-h-[38px] min-w-[38px] xl:px-3 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-xs font-semibold text-[#b42318] dark:text-[#ff9d9d] hover:bg-[#fef3f2] dark:hover:bg-[#3a1a1a] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span className="hidden xl:inline">{t(lang, 'Déconnexion')}</span>
              </button>
            ) : user ? (
              <button
                type="button"
                onClick={() => navigateTab('settings')}
                title={activeAccount?.email || 'Compte'}
                aria-label="Mon compte"
                className="min-h-[38px] min-w-[38px] xl:px-3 rounded-xl border border-[#b7e4c7] dark:border-[#1f5e3e] bg-[#ecfdf3] dark:bg-[#102e20] text-xs font-semibold text-[#067647] dark:text-[#6ce9a6] hover:bg-[#d1fadf] dark:hover:bg-[#163f2b] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <UserIcon className="w-4 h-4 shrink-0" />
                <span className="hidden xl:inline max-w-[110px] truncate">
                  {activeAccount?.email?.split('@')[0] || 'Compte'}
                </span>
              </button>
            ) : (
              authReady && (
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  title="Connexion"
                  aria-label="Connexion"
                  className="min-h-[38px] min-w-[38px] xl:px-3 rounded-xl border border-[#0b6fa8]/40 dark:border-[#7cc9f2]/40 bg-white dark:bg-[#132b3b] text-xs font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#eef7fd] dark:hover:bg-[#1b3a4e] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <LogIn className="w-4 h-4 shrink-0" />
                  <span className="hidden xl:inline">Connexion</span>
                </button>
              )
            )}

            <button
              type="button"
              onClick={handleOpenNewOrder}
              aria-label={t(lang, 'Ajouter une commande')}
              className="min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:hover:bg-[#5eb9ec] text-white dark:text-[#08202f] text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline 2xl:hidden">
                {t(lang, 'Ajouter une commande').split(' ')[0]}
              </span>
              <span className="hidden 2xl:inline">{t(lang, 'Ajouter une commande')}</span>
            </button>
          </div>
        </div>
      </header>

      {gmpQuotaExceeded && (
        <div
          role="alert"
          className="sticky top-0 z-[70] w-full bg-[#fffaeb] dark:bg-[#33240f] border-b border-[#f5c79e] dark:border-[#6e4f1e] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#93370d] dark:text-[#fde6c4]"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-[#b54708] dark:text-[#fdb022]" />
            <span>
              Le quota de la clé de démonstration Google Maps a été atteint. Connectez votre propre clé Google Cloud API pour continuer sans interruption.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setGmpQuotaExceeded(false)}
            className="px-2 py-0.5 rounded border border-[#e3b27e] dark:border-[#6e4f1e] font-semibold"
          >
            Fermer
          </button>
        </div>
      )}

      <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 pt-3 sm:pt-4 pb-24 md:pb-8 space-y-5">
        {/* Live In-App Update Announcement Banner */}
        {latestAnnouncement && latestAnnouncement.id > seenAnnouncementId && (
          <div className="rounded-2xl border border-[#b9d9ea] dark:border-[#2f5b77] bg-[#eef7fd] dark:bg-[#132b3b] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Sparkles className="w-4 h-4 text-[#0b6fa8] dark:text-[#7cc9f2] shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#0f2d42] dark:text-[#e6f4fc] truncate">
                  Nouveauté {latestAnnouncement.version} : {latestAnnouncement.title}
                </p>
                <p className="text-xs text-[#355269] dark:text-[#9dbdd2] line-clamp-1">
                  {latestAnnouncement.summary}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setAnnouncementModalOpen(true)}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-xs font-bold whitespace-nowrap"
              >
                Voir
              </button>
              <button
                type="button"
                onClick={() => dismissAnnouncement(latestAnnouncement.id)}
                aria-label="Fermer l’annonce"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-[#4b677d] dark:text-[#9dbdd2] hover:bg-white/70 dark:hover:bg-[#1c394d]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Compact Status Line (only status chips, controls moved to header) */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4b677d] dark:text-[#9dbdd2]">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {isEmployee ? (
              <span className="font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] whitespace-nowrap">
                {t(lang, 'Employé')} :{' '}
                {activeAccount?.employeeName || activeAccount?.email}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => navigateTab('subscription')}
                className={`font-semibold hover:underline underline-offset-2 whitespace-nowrap inline-flex items-baseline gap-1 ${
                  isSuspended
                    ? 'text-[#b54708] dark:text-[#fdb022]'
                    : subscriptionStatus.status === 'expired'
                      ? 'text-[#b42318] dark:text-[#ff9d9d]'
                      : subscriptionStatus.status === 'active'
                        ? 'text-[#067647] dark:text-[#6ce9a6]'
                        : 'text-[#0b6fa8] dark:text-[#7cc9f2]'
                }`}
              >
                {isSuspended ? (
                  'Abonnement suspendu'
                ) : subscriptionStatus.status === 'expired' ? (
                  t(lang, 'Essai gratuit terminé')
                ) : subscriptionStatus.status === 'active' ? (
                  <>
                    <span>{t(lang, 'Abonnement')}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num ltr-num">
                      {subscriptionStatus.daysLeft}
                    </span>
                    <span>j</span>
                  </>
                ) : (
                  <>
                    <span>{t(lang, 'Essai gratuit')}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num ltr-num">
                      {subscriptionStatus.daysLeft}
                    </span>
                    <span>j</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Direct Install Banner for unauthenticated / uninstalled users */}
        {!isInstalled && !user && !installBannerDismissed && (isInstallable || isIOS) && (
          <div className="rounded-2xl border border-[#b9d9ea] dark:border-[#2f5b77] bg-[#eef7fd] dark:bg-[#132b3b] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src="/pwa-192x192.png"
                alt=""
                className="w-9 h-9 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] shrink-0"
              />
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#0f2d42] dark:text-[#e6f4fc] leading-tight">
                  Installer l’application sur ce téléphone
                </p>
                <p className="text-xs text-[#355269] dark:text-[#9dbdd2] leading-snug">
                  Accès rapide directement depuis votre écran d’accueil.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (isInstallable) {
                    void triggerPwaInstall().then((outcome) => {
                      if (outcome === 'accepted' && !user) {
                        setAuthModalOpen(true);
                      }
                    });
                  } else {
                    setInstallModalOpen(true);
                  }
                }}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Installer</span>
              </button>
              <button
                type="button"
                onClick={() => setInstallBannerDismissed(true)}
                aria-label="Fermer"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#4b677d] dark:text-[#9dbdd2] hover:bg-white/70 dark:hover:bg-[#1c394d]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Suspended Banner (admin action) */}
        {isSuspended && (
          <div className="rounded-2xl border border-[#f3d1a9] dark:border-[#6e4f1e] bg-[#fffaeb] dark:bg-[#33240f] p-4 sm:p-5 flex items-start gap-3">
            <Ban className="w-5 h-5 text-[#b54708] dark:text-[#fdb022] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-[#93370d] dark:text-[#fdb022]">
                Votre accès a été suspendu par l’administrateur.
              </p>
              <p className="text-xs sm:text-sm text-[#7a2e0e] dark:text-[#fde6c4]">
                {data.suspendedReason
                  ? `Motif : ${data.suspendedReason}. Vos données restent lisibles.`
                  : 'Vos données restent lisibles mais les ajouts et modifications sont bloqués jusqu’à réactivation.'}
              </p>
            </div>
          </div>
        )}

        {/* Expired 7-day Trial Banner (non-popup, keeps orders readable) */}
        {!isSuspended && subscriptionStatus.status === 'expired' && tab !== 'subscription' && !isEmployee && (
          <div className="rounded-2xl border border-[#f1c4c1] dark:border-[#6e3030] bg-[#fef3f2] dark:bg-[#2d1a1a] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-[#b42318] dark:text-[#ffb4ab]">
                {t(lang, 'Votre essai gratuit de 7 jours est terminé.')}
              </p>
              <p className="text-xs sm:text-sm text-[#7a2a24] dark:text-[#f2c6c2]">
                {t(
                  lang,
                  'Choisissez une formule pour continuer à ajouter ou modifier des commandes. Vos notes restent visibles et exportables.',
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTab('subscription')}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#b42318] hover:bg-[#912018] text-white text-sm font-semibold whitespace-nowrap shrink-0"
            >
              {t(lang, 'Activer un abonnement')}
            </button>
          </div>
        )}

        {/* Toast / Status message */}
        {statusMessage && (
          <div
            role="status"
            aria-live="polite"
            className={`rounded-xl border px-4 py-3 text-sm font-medium ${
              statusMessage.isError
                ? 'border-[#f5c2c0] dark:border-[#7a2a2a] bg-[#fef3f2] dark:bg-[#3a1a1a] text-[#b42318] dark:text-[#ffb4ab]'
                : 'border-[#b9d9ea] dark:border-[#2f5b77] bg-white dark:bg-[#132b3b] text-[#0f2d42] dark:text-[#e6f4fc]'
            }`}
          >
            {statusMessage.text}
          </div>
        )}

        {tab === 'orders' && (
          <>
            {/* Simple 4-box Summary Strip */}
            <section
              aria-label={t(lang, 'À recevoir')}
              className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
            >
              <button
                type="button"
                onClick={() => setFilter(filter === 'unpaid' ? 'all' : 'unpaid')}
                className={`text-start rounded-2xl border p-4 sm:p-5 transition-colors ${
                  filter === 'unpaid'
                    ? 'border-[#0b6fa8] dark:border-[#7cc9f2] bg-[#eef7fd] dark:bg-[#173548]'
                    : 'border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] hover:border-[#0b6fa8] dark:hover:border-[#7cc9f2]'
                }`}
              >
                <span className="block text-xs sm:text-sm font-medium text-[#4b677d] dark:text-[#9dbdd2]">
                  {t(lang, 'À recevoir')}
                </span>
                <span className="block mt-1 text-xl sm:text-3xl font-bold font-mono-num text-[#0f2d42] dark:text-[#e6f4fc] whitespace-nowrap">
                  <span className="ltr-num">{formatMoney(summary.totalDue)}</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => navigateTab('history')}
                className="text-start rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] hover:border-[#067647] dark:hover:border-[#6ce9a6] p-4 sm:p-5 transition-colors"
              >
                <span className="block text-xs sm:text-sm font-medium text-[#4b677d] dark:text-[#9dbdd2]">
                  {t(lang, 'Payé ce mois')}
                </span>
                <span className="block mt-1 text-xl sm:text-3xl font-bold font-mono-num text-[#067647] dark:text-[#6ce9a6] whitespace-nowrap">
                  <span className="ltr-num">{formatMoney(collectedThisMonth)}</span>
                </span>
                <span className="block mt-1 text-[11px] sm:text-xs text-[#4b677d] dark:text-[#9dbdd2] leading-snug">
                  {t(lang, 'Total')} :{' '}
                  <span className="font-mono-num font-semibold ltr-num whitespace-nowrap">
                    {formatMoney(summary.totalPaid)}
                  </span>{' '}
                  · {t(lang, 'Historique')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setFilter(filter === 'late' ? 'all' : 'late')}
                className={`text-start rounded-2xl border p-4 sm:p-5 transition-colors ${
                  filter === 'late'
                    ? 'border-[#b42318] bg-[#fef3f2] dark:bg-[#3a1a1a]'
                    : 'border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] hover:border-[#b42318]'
                }`}
              >
                <span className="block text-xs sm:text-sm font-medium text-[#4b677d] dark:text-[#9dbdd2]">
                  {t(lang, 'En retard')}
                </span>
                <span
                  className={`block mt-1 text-xl sm:text-3xl font-bold font-mono-num ${
                    summary.lateCount > 0
                      ? 'text-[#b42318] dark:text-[#ff9d9d]'
                      : 'text-[#0f2d42] dark:text-[#e6f4fc]'
                  }`}
                >
                  <span className="ltr-num">{summary.lateCount}</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setFilter(filter === 'today' ? 'all' : 'today')}
                className={`text-start rounded-2xl border p-4 sm:p-5 transition-colors ${
                  filter === 'today'
                    ? 'border-[#b54708] bg-[#fffaeb] dark:bg-[#3a2a12]'
                    : 'border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] hover:border-[#b54708]'
                }`}
              >
                <span className="block text-xs sm:text-sm font-medium text-[#4b677d] dark:text-[#9dbdd2]">
                  {t(lang, 'Aujourd’hui')}
                </span>
                <span className="block mt-1 text-xl sm:text-3xl font-bold font-mono-num text-[#0f2d42] dark:text-[#e6f4fc]">
                  <span className="ltr-num">{summary.todayCount}</span>
                </span>
              </button>
            </section>

            {/* Search & 4 Clear Filters */}
            <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="grid grid-cols-4 sm:flex items-center gap-1 p-1 rounded-xl bg-[#e7f0f6] dark:bg-[#102433]">
                {filterTabs.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFilter(item.id)}
                    className={`min-h-[42px] px-2 sm:px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap text-center ${
                      filter === item.id
                        ? 'bg-white dark:bg-[#1b3a4e] text-[#0f2d42] dark:text-[#e6f4fc] shadow-xs'
                        : 'text-[#4b677d] dark:text-[#9dbdd2] hover:text-[#0f2d42] dark:hover:text-[#e6f4fc]'
                    }`}
                  >
                    {item.label}
                    {typeof item.count === 'number' && item.count > 0 ? (
                      <span className="ms-1 opacity-75 font-mono-num">
                        {item.count}
                      </span>
                    ) : null}
                  </button>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                {!isEmployee && employees.length > 0 && (
                  <select
                    value={employeeFilter}
                    onChange={(e) => setEmployeeFilter(e.target.value)}
                    aria-label="Filtrer par employé"
                    className="min-h-[44px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-sm font-medium text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
                  >
                    <option value="all">Toute l’équipe</option>
                    <option value="owner">Atelier principal</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={String(emp.id)}>
                        {emp.name}
                      </option>
                    ))}
                  </select>
                )}

                <div className="relative w-full lg:w-72 shrink-0">
                  <Search
                    className="w-4 h-4 text-[#698397] dark:text-[#86a8be] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="search-orders"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t(lang, 'Chercher un client')}
                    aria-label={t(lang, 'Chercher un client')}
                    className="w-full min-h-[44px] ps-10 pe-4 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-sm text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
                  />
                </div>
              </div>
            </section>

            {/* Orders Grouped by Client */}
            <section className="space-y-4">
              {loadingCloud ? (
                <div className="space-y-4">
                  {[1, 2].map((n) => (
                    <div
                      key={n}
                      className="h-28 rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white/70 dark:bg-[#132b3b]/70 animate-pulse"
                    />
                  ))}
                </div>
              ) : data.cmd.length === 0 ? (
                <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-8 space-y-4 w-full">
                  <p className="text-base text-[#0f2d42] dark:text-[#e6f4fc] whitespace-pre-line leading-relaxed">
                    {t(lang, 'help')}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleOpenNewOrder}
                      className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{t(lang, 'Ajouter une commande')}</span>
                    </button>
                    {!user && (
                      <button
                        type="button"
                        onClick={handleLoadSampleData}
                        className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] text-sm font-medium text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1c394d] whitespace-nowrap"
                      >
                        {t(lang, 'Recharger des exemples')}
                      </button>
                    )}
                  </div>
                </div>
              ) : visibleGroups.length === 0 ? (
                <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-8 text-center space-y-3">
                  <p className="text-sm text-[#4b677d] dark:text-[#9dbdd2]">
                    {t(lang, 'Aucune commande trouvée.')}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setFilter('all');
                      setSearchQuery('');
                    }}
                    className="min-h-[40px] px-4 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] text-sm font-medium text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#eef7fd] dark:hover:bg-[#1b3a4e]"
                  >
                    {t(lang, 'Réinitialiser les filtres')}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
                {visibleGroups.map((group) => {
                  const isOpen =
                    Boolean(searchQuery.trim()) ||
                    filter !== 'all' ||
                    openClients.has(group.key);
                  return (
                    <div
                      key={group.key}
                      className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => toggleClientAccordion(group.key)}
                        aria-expanded={isOpen}
                        className="w-full min-h-[68px] px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-start hover:bg-[#f6fafd] dark:hover:bg-[#173345] transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            aria-hidden="true"
                            className={`w-10 h-10 rounded-full shrink-0 flex items-center justify-center text-base font-bold uppercase ${
                              group.hasLate
                                ? 'bg-[#fee4e2] dark:bg-[#4a2020] text-[#b42318] dark:text-[#ffb4ab]'
                                : 'bg-[#e6f2fa] dark:bg-[#1c3d54] text-[#0b6fa8] dark:text-[#7cc9f2]'
                            }`}
                          >
                            {group.name.trim().charAt(0) || '?'}
                          </span>
                          <div className="min-w-0">
                            <h2
                              className={`text-base sm:text-lg font-bold leading-tight truncate ${
                                group.hasLate
                                  ? 'text-[#b42318] dark:text-[#ff9d9d]'
                                  : 'text-[#0f2d42] dark:text-[#e6f4fc]'
                              }`}
                            >
                              {group.name}
                            </h2>
                            <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                              {group.phone && (
                                <span className="font-mono-num ltr-num">{group.phone}</span>
                              )}
                              {group.phone && <span aria-hidden="true">·</span>}
                              <span>
                                {group.orders.length}{' '}
                                {group.orders.length > 1
                                  ? t(lang, 'commandes')
                                  : t(lang, 'commande')}
                              </span>
                              {group.hasLate && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-semibold text-[#b42318] dark:text-[#ff9d9d]">
                                    {t(lang, 'En retard')}
                                  </span>
                                </>
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-end">
                            <span
                              className={`block text-sm sm:text-base font-bold font-mono-num whitespace-nowrap ${
                                group.totalDue > 0
                                  ? 'text-[#0f2d42] dark:text-[#e6f4fc]'
                                  : 'text-[#067647] dark:text-[#6ce9a6]'
                              }`}
                            >
                              {group.totalDue > 0 ? (
                                <span className="ltr-num">{formatMoney(group.totalDue)}</span>
                              ) : (
                                t(lang, 'Payé')
                              )}
                            </span>
                            {group.totalDue > 0 && (
                              <span className="hidden sm:block text-xs text-[#4b677d] dark:text-[#9dbdd2]">
                                {t(lang, 'Reste')}
                              </span>
                            )}
                          </div>
                          {isOpen ? (
                            <ChevronDown className="w-5 h-5 shrink-0 text-[#698397] dark:text-[#86a8be]" />
                          ) : (
                            <ChevronRight className="w-5 h-5 shrink-0 text-[#698397] dark:text-[#86a8be]" />
                          )}
                        </div>
                      </button>

                      {isOpen && (
                        <div className="px-4 sm:px-5 pb-5 pt-2 space-y-3 border-t border-[#e5eff6] dark:border-[#1f3c50]">
                          {group.orders.map((order) => (
                            <OrderCard
                              key={order.id}
                              order={order}
                              atelierProfile={atelierProfile}
                              lang={lang}
                              todayISO={todayISO}
                              onAddPayment={handleAddPayment}
                              onToggleDelivered={handleToggleDelivered}
                              onEdit={handleEditOrder}
                              onDelete={handleDeleteOrder}
                              onOpenReceipt={setReceiptOrder}
                              onFeedback={showToast}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
                </div>
              )}
            </section>
          </>
        )}

        {tab === 'lots' && (
          <LotsView
            lots={lots}
            lang={lang}
            atelierProfile={atelierProfile}
            isEmployee={isEmployee}
            isAuthenticated={Boolean(user)}
            onRequireAuth={() => setAuthModalOpen(true)}
            onLotsChange={setLots}
            onFeedback={showToast}
            ensureAccessOrPrompt={ensureAccessOrPrompt}
          />
        )}

        {tab === 'clients' && (
          <ClientsView
            clients={allClientGroups}
            orders={scopedOrders}
            savedClients={data.savedClients ?? []}
            atelierProfile={atelierProfile}
            lang={lang}
            searchQuery={clientSearch}
            onSearchChange={setClientSearch}
            onNewOrderForClient={handleOpenNewOrderForClient}
            onOpenClientOrders={(clientName) => {
              setSearchQuery(clientName);
              setFilter('all');
              navigateTab('orders');
            }}
            onAddPermanentClient={handleAddPermanentClient}
            onDeletePermanentClient={handleDeletePermanentClient}
            onFeedback={showToast}
          />
        )}

        {tab === 'history' && (
          <MonthlyHistoryView
            orders={scopedOrders}
            lang={lang}
            isEmployee={isEmployee}
          />
        )}

        {tab === 'subscription' && !isEmployee && (
          <SubscriptionView
            lang={lang}
            status={subscriptionStatus}
            history={data.subscription?.history ?? []}
            paying={payingSubscription}
            paymentSettings={paymentSettings}
            onPay={handleSubscriptionPay}
          />
        )}

        {tab === 'settings' && !isEmployee && (
          <SettingsView
            atelierProfile={atelierProfile}
            lang={lang}
            darkMode={darkMode}
            account={activeAccount}
            hasPin={hasPin}
            pinUpdatedAt={pinUpdatedAt}
            isAdmin={Boolean(data.isAdmin)}
            isOnline={isOnline}
            pendingSyncCount={pendingSyncCount}
            localBackupCount={localSnapshotCount}
            syncing={syncing}
            onSaveProfile={handleSaveProfile}
            onChangeLang={handleChangeLang}
            onToggleDark={() => setDarkMode((d) => !d)}
            onSignIn={handleSignIn}
            onOpenAuthModal={() => setAuthModalOpen(true)}
            onSignOut={handleSignOut}
            onSyncNow={handleSyncNow}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onLoadSampleData={handleLoadSampleData}
            onClearLocal={handleClearLocal}
            onOpenAdmin={() => navigateTab('admin')}
            onOpenPrivacy={() => navigateTab('privacy')}
            onPinUpdated={(iso) => {
              setHasPin(true);
              setPinUpdatedAt(iso);
            }}
            onFeedback={showToast}
            employees={employees}
            onEmployeesChange={setEmployees}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Navigation (<= 15% viewport height cap: 64px / 844px = 7.6%) */}
      <nav
        aria-label="Navigation mobile"
        className={`md:hidden fixed bottom-0 left-0 right-0 z-40 h-[calc(4rem+env(safe-area-inset-bottom,0px))] pb-[env(safe-area-inset-bottom,0px)] bg-white/95 dark:bg-[#102433]/95 backdrop-blur-md border-t border-[#d9e6f0] dark:border-[#24445a] grid ${
          isEmployee ? 'grid-cols-4' : 'grid-cols-5'
        } items-center`}
      >
        <button
          type="button"
          onClick={() => navigateTab('orders')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium px-1 ${
            tab === 'orders'
              ? 'text-[#0b6fa8] dark:text-[#7cc9f2]'
              : 'text-[#4b677d] dark:text-[#9dbdd2]'
          }`}
        >
          <ClipboardList className="w-5 h-5" />
          <span className="truncate max-w-full">{t(lang, 'Commandes')}</span>
        </button>
        <button
          type="button"
          onClick={() => navigateTab('lots')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium px-1 ${
            tab === 'lots'
              ? 'text-[#0b6fa8] dark:text-[#7cc9f2]'
              : 'text-[#4b677d] dark:text-[#9dbdd2]'
          }`}
        >
          <Layers className="w-5 h-5" />
          <span className="truncate max-w-full">
            {t(lang, 'Lots')}
          </span>
        </button>
        <button
          type="button"
          onClick={() => navigateTab('clients')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium px-1 ${
            tab === 'clients'
              ? 'text-[#0b6fa8] dark:text-[#7cc9f2]'
              : 'text-[#4b677d] dark:text-[#9dbdd2]'
          }`}
        >
          <Users className="w-5 h-5" />
          <span className="truncate max-w-full">{t(lang, 'Clients')}</span>
        </button>
        <button
          type="button"
          onClick={() => navigateTab('history')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium px-1 ${
            tab === 'history'
              ? 'text-[#0b6fa8] dark:text-[#7cc9f2]'
              : 'text-[#4b677d] dark:text-[#9dbdd2]'
          }`}
        >
          <CalendarDays className="w-5 h-5" />
          <span className="truncate max-w-full">
            {t(lang, 'Historique')}
          </span>
        </button>
        {!isEmployee && (
          <button
            type="button"
            onClick={() => navigateTab('settings')}
            className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium px-1 ${
              tab === 'settings' || tab === 'subscription'
                ? 'text-[#0b6fa8] dark:text-[#7cc9f2]'
                : 'text-[#4b677d] dark:text-[#9dbdd2]'
            }`}
          >
            <Settings className="w-5 h-5" />
            <span className="truncate max-w-full">{t(lang, 'Paramètres')}</span>
          </button>
        )}
      </nav>

      <OrderFormModal
        open={formOpen}
        lang={lang}
        orders={data.cmd}
        editingOrder={editingOrder}
        prefillClient={prefillClient}
        saving={savingOrder}
        onClose={() => {
          setFormOpen(false);
          setEditingOrder(null);
          setPrefillClient(null);
        }}
        onSave={handleSaveOrder}
      />

      <ReceiptModal
        order={receiptOrder}
        atelierProfile={atelierProfile}
        lang={lang}
        todayISO={todayISO}
        onClose={() => setReceiptOrder(null)}
      />

      {authModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Connexion au compte"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAuthModalOpen(false);
          }}
        >
          <div className="relative w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-2xl shadow-2xl">
            <button
              type="button"
              onClick={() => setAuthModalOpen(false)}
              aria-label="Fermer"
              className="absolute top-4 end-4 z-10 w-9 h-9 rounded-lg flex items-center justify-center text-[#4b677d] dark:text-[#9dbdd2] hover:bg-[#eef5fa] dark:hover:bg-[#1b3a4e]"
            >
              <X className="w-5 h-5" />
            </button>
            <ManualAuthCard
              lang={lang}
              title="Se connecter"
              subtitle="Utilisez votre code PIN à 4 chiffres, un code e-mail ou Google."
              defaultMode="pin"
              initialEmail={installIntent.prefillEmail}
              onGoogleSignIn={handleSignIn}
              onManualSession={handleManualSession}
              onOpenPrivacy={() => {
                setAuthModalOpen(false);
                navigateTab('privacy');
              }}
            />
          </div>
        </div>
      )}

      <InstallConnectModal
        open={installModalOpen}
        prefillEmail={installIntent.prefillEmail}
        isSignedIn={Boolean(user)}
        needsWorkshopSetup={
          Boolean(user) &&
          !isEmployee &&
          (!atelierProfile.name.trim() || !(atelierProfile.phone ?? '').trim())
        }
        initialWorkshopName={atelierProfile.name}
        initialWorkshopPhone={atelierProfile.phone}
        onSaveWorkshopQuick={async (payload: QuickWorkshopSetupPayload) => {
          const composed = [payload.neighborhood, payload.city, payload.country]
            .map((v) => v.trim())
            .filter(Boolean)
            .join(', ');
          await handleSaveProfile({
            ...atelierProfile,
            name: payload.name,
            phone: payload.phone,
            country: payload.country,
            city: payload.city,
            neighborhood: payload.neighborhood,
            address: composed || atelierProfile.address,
          });
        }}
        onClose={() => setInstallModalOpen(false)}
        onContinueToLogin={() => {
          setInstallModalOpen(false);
          setAuthModalOpen(true);
        }}
      />

      {announcementModalOpen && latestAnnouncement && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="announcement-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#071824]/60"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              dismissAnnouncement(latestAnnouncement.id);
            }
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-[#d4e3ee] dark:border-[#24445a] bg-white dark:bg-[#112636] p-5 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-wide text-[#0b6fa8] dark:text-[#7cc9f2]">
                  Mise à jour {latestAnnouncement.version}
                </p>
                <h3
                  id="announcement-modal-title"
                  className="text-lg font-bold text-[#0f2d42] dark:text-[#e6f4fc]"
                >
                  {latestAnnouncement.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => dismissAnnouncement(latestAnnouncement.id)}
                aria-label="Fermer"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#4b677d] dark:text-[#9dbdd2] hover:bg-[#eef5fa] dark:hover:bg-[#1b3a4e]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-[#355269] dark:text-[#c7dceb] whitespace-pre-line leading-relaxed">
              {latestAnnouncement.summary}
            </p>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => dismissAnnouncement(latestAnnouncement.id)}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-sm font-semibold"
              >
                Compris
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
