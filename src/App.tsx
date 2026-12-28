import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowUpRight,
  Ban,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  CreditCard,
  Download,
  Globe,
  Home,
  Layers,
  LogIn,
  LogOut,
  Moon,
  MoreHorizontal,
  Plus,
  Scissors,
  Search,
  Settings,
  Shield,
  Sparkles,
  Sun,
  User as UserIcon,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  isSoundEnabled,
  setSoundEnabled,
  subscribeSoundEnabled,
} from './utils/soundFx';
import {
  auth,
  authFetch,
  clearManualSession,
  completeGoogleRedirectIfNeeded,
  getAuthHeaders,
  logOut,
  restoreCookieSession,
  setManualSession,
  signInWithGoogle,
  type ManualSessionUser,
} from './lib/firebase';
import { apiFetch, isNativeCapacitorApp } from './lib/apiBase';
import { subscribeRealtimeStream } from './lib/realtimeClient';
import {
  UNPAID_TRIAL_START_MS,
  addDaysISO,
  ANNUAL_SUBSCRIPTION_PRICE,
  buildCustomGarmentCategory,
  calculateSubscriptionExpiry,
  computeAnnualSavings,
  computeCollectedThisMonth,
  computeSubscriptionStatus,
  computeSummary,
  createSeedData,
  currentMonthKey,
  DEFAULT_PAYMENT_SETTINGS,
  filterOrders,
  formatDateISO,
  formatMoney,
  getAllGarmentSuggestionLabels,
  getAvailableGarmentTypes,
  getLangDir,
  getSubscriptionPlan,
  groupOrdersByClient,
  isSafeImageDataUrl,
  LANGUAGE_OPTIONS,
  mergeBackupOrders,
  MONTHLY_SUBSCRIPTION_PRICE,
  parseBackupJson,
  readCustomGarmentCategories,
  REGISTRATION_FEE,
  t,
  writeCustomGarmentCategories,
  type AppAnnouncementRecord,
  type AtelierData,
  type AtelierProfile,
  type ClientGroup,
  type CustomGarmentCategory,
  type GarmentTypeFilter,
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
import { tf, type FeatureKey } from './utils/i18nFeatures';
import { ts, tsf } from './utils/i18nScreens';
import {
  enqueueSyncItem,
  isNetworkError,
  makeQueueId,
  readSyncQueue,
  replaceOrderIdInQueue,
  writeSyncQueue,
} from './utils/offlineSync';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePaymentSmsAutoDetect } from './hooks/usePaymentSmsAutoDetect';
import { matchPlanByAmount } from './utils/mobileMoneySms';
import { usePWAInstall } from './hooks/usePWAInstall';
import { parseInstallIntent } from './utils/installLink';
import {
  InstallConnectModal,
  type QuickWorkshopSetupPayload,
} from './components/InstallConnectModal';
import { ApkDownloadLink } from './components/ApkDownloadLink';
import { OrderCard } from './components/OrderCard';
import { OrderFormModal } from './components/OrderFormModal';
import { ReceiptModal } from './components/ReceiptModal';
import { ReminderModal } from './components/ReminderModal';
import { ClientsView } from './components/ClientsView';
import { SettingsView } from './components/SettingsView';
import {
  SubscriptionView,
  type VerifySmsOutcome,
} from './components/SubscriptionView';
import { AdminView, type ActiveSessionAccount } from './components/AdminView';
import { AtelierHomeView } from './components/AtelierHomeView';
import { ManualAuthCard } from './components/ManualAuthCard';
import { RegistrationNotice } from './components/RegistrationNotice';
import { MonthlyHistoryView } from './components/MonthlyHistoryView';
import { LotsView } from './components/LotsView';
import { PrivacyPolicyView } from './components/PrivacyPolicyView';
import { AgentPortalView } from './components/AgentPortalView';
const AtelierToolsView = lazy(() =>
  import('./components/AtelierToolsView').then((m) => ({ default: m.AtelierToolsView })),
);
const AtelierProModal = lazy(() =>
  import('./components/AtelierProModal').then((m) => ({ default: m.AtelierProModal })),
);
import {
  computeDailyAtelierAlerts,
  getActiveCurrency,
  hasAnyAtelierProData,
  readExpenses,
  readMeasurementHistory,
  readOrderMetaMap,
  readStockItems,
  readWorkerAdvances,
  sanitizeAtelierProSnapshot,
  setActiveCurrency,
  subscribeCurrency,
  triggerJsonDownload,
  writeExpenses,
  writeMeasurementHistory,
  writeOrderMetaMap,
  writeStockItems,
  writeWorkerAdvances,
  type AtelierExpense,
  type AtelierProSnapshot,
  type CurrencyCode,
  type OrderExtraMeta,
  type OrderMetaMap,
  type StockItem,
  type WorkerAdvance,
} from './utils/atelierPro';
import { ta } from './utils/i18nAtelier';
import type { EmployeeItem } from './components/EmployeesSettingsSection';
import atelierHeroBanner from './assets/images/atelier_hero_banner_1798102851715.jpg';

const STORAGE_KEY = 'cahier';
const THEME_KEY = 'cahier-theme';
const PAYMENT_SETTINGS_KEY = 'cahier-payment-settings';
const REFERRAL_CODE_KEY = 'ct_referral_agent_code';
const PENDING_SIGNUP_WHATSAPP_KEY = 'ct_pending_signup_whatsapp';
const SEEN_ANNOUNCEMENT_KEY = 'ct_seen_announcement_id';

type ActiveTab =
  | 'home'
  | 'orders'
  | 'atelier'
  | 'lots'
  | 'clients'
  | 'history'
  | 'subscription'
  | 'settings'
  | 'admin'
  | 'agent'
  | 'privacy';

function getInitialTab(): ActiveTab {
  if (typeof window === 'undefined') return 'home';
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
    tabParam === 'home' ||
    tabParam === 'orders' ||
    tabParam === 'lots' ||
    tabParam === 'clients' ||
    tabParam === 'history' ||
    tabParam === 'subscription' ||
    tabParam === 'settings'
  ) {
    return tabParam;
  }
  return 'home';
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
      : { wantsInstall: false, wantsLogin: false, prefillEmail: '', referralCode: '' },
  );
  const [apkUrl, setApkUrl] = useState<string>(() => {
    const envUrl = import.meta.env.VITE_ANDROID_APK_URL;
    return typeof envUrl === 'string' ? envUrl.trim() : '';
  });
  const [storedReferralCode, setStoredReferralCode] = useState<string>(() => {
    try {
      return localStorage.getItem(REFERRAL_CODE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [installBannerDismissed, setInstallBannerDismissed] = useState(false);
  const intentHandledRef = useRef(false);
  const { isInstallable, isInstalled, isIOS, install: triggerPwaInstall } = usePWAInstall();
  const [authReady, setAuthReady] = useState(false);
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [cloudSyncedUid, setCloudSyncedUid] = useState<string | null>(null);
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

  const [soundEnabled, setSoundEnabledState] = useState<boolean>(() => isSoundEnabled());
  useEffect(() => subscribeSoundEnabled(setSoundEnabledState), []);
  const handleToggleSound = useCallback(() => {
    setSoundEnabled(!isSoundEnabled());
  }, []);

  const [activeCurrencyState, setActiveCurrencyState] = useState<CurrencyCode>(() =>
    getActiveCurrency(),
  );
  useEffect(() => subscribeCurrency(setActiveCurrencyState), []);

  const [orderMetaMap, setOrderMetaMap] = useState<OrderMetaMap>(() => readOrderMetaMap());
  const [expenses, setExpenses] = useState<AtelierExpense[]>(() => readExpenses());
  const [stockItems, setStockItems] = useState<StockItem[]>(() => readStockItems());
  const [workerAdvances, setWorkerAdvances] = useState<WorkerAdvance[]>(() => readWorkerAdvances());
  const [atelierProOrder, setAtelierProOrder] = useState<TailorOrder | null>(null);
  const [proDirtyTick, setProDirtyTick] = useState(0);
  const proHydratedUidRef = useRef<string | null>(null);
  const skipNextProSyncRef = useRef(false);
  const lastLocalProPushAtRef = useRef(0);

  const buildCurrentProSnapshot = useCallback(
    (): AtelierProSnapshot => ({
      currency: getActiveCurrency(),
      orderMeta: orderMetaMap,
      expenses,
      stockItems,
      workerAdvances,
      measurementHistory: readMeasurementHistory(),
      updatedAt: new Date().toISOString(),
    }),
    [orderMetaMap, expenses, stockItems, workerAdvances],
  );

  const applyAtelierProSnapshot = useCallback((rawSnap: unknown) => {
    const clean = sanitizeAtelierProSnapshot(rawSnap);
    skipNextProSyncRef.current = true;
    setActiveCurrency(clean.currency);
    setOrderMetaMap(clean.orderMeta);
    writeOrderMetaMap(clean.orderMeta);
    setExpenses(clean.expenses);
    writeExpenses(clean.expenses);
    setStockItems(clean.stockItems);
    writeStockItems(clean.stockItems);
    setWorkerAdvances(clean.workerAdvances);
    writeWorkerAdvances(clean.workerAdvances);
    writeMeasurementHistory(clean.measurementHistory);
  }, []);

  const pushAtelierProCloud = useCallback(async (snap: AtelierProSnapshot) => {
    lastLocalProPushAtRef.current = Date.now();
    try {
      await authFetch('/api/atelier-pro', {
        method: 'PUT',
        body: JSON.stringify(snap),
      });
    } catch {
      // Offline / network error: local state remains intact and will sync on next change or reconnect
    }
  }, []);

  const loadAtelierProCloud = useCallback(async () => {
    try {
      const res = await authFetch('/api/atelier-pro');
      if (!res.ok) return;
      const payload = (await res.json()) as { atelierPro?: unknown };
      if (!payload.atelierPro) return;
      const clean = sanitizeAtelierProSnapshot(payload.atelierPro);
      if (hasAnyAtelierProData(clean)) {
        applyAtelierProSnapshot(clean);
      }
    } catch {
      // ignore offline errors
    }
  }, [applyAtelierProSnapshot]);

  useEffect(() => {
    const onProDirty = () => setProDirtyTick((n) => n + 1);
    window.addEventListener('ct:atelier-pro-dirty', onProDirty);
    return () => window.removeEventListener('ct:atelier-pro-dirty', onProDirty);
  }, []);

  // Filled once ensureAccessOrPrompt exists below: every change to the workshop asks it first.
  const accessGateRef = useRef<() => boolean>(() => false);

  const handleSaveOrderMeta = useCallback(
    (orderId: string, nextMeta: OrderExtraMeta): boolean => {
      if (!accessGateRef.current()) return false;
      const updated = { ...orderMetaMap, [orderId]: nextMeta };
      const ok = writeOrderMetaMap(updated);
      if (ok) {
        setOrderMetaMap(updated);
      }
      return ok;
    },
    [orderMetaMap],
  );

  const handleAddExpense = useCallback(
    (item: Omit<AtelierExpense, 'id'>) => {
      if (!accessGateRef.current()) return;
      setExpenses((prev) => {
        const updated = [{ ...item, id: `exp-${Date.now()}` }, ...prev];
        writeExpenses(updated);
        return updated;
      });
    },
    [],
  );

  const handleDeleteExpense = useCallback((id: string) => {
    if (!accessGateRef.current()) return;
    setExpenses((prev) => {
      const updated = prev.filter((e) => e.id !== id);
      writeExpenses(updated);
      return updated;
    });
  }, []);

  const handleAddStock = useCallback((item: Omit<StockItem, 'id'>) => {
    if (!accessGateRef.current()) return;
    setStockItems((prev) => {
      const updated = [{ ...item, id: `stk-${Date.now()}` }, ...prev];
      writeStockItems(updated);
      return updated;
    });
  }, []);

  const handleUpdateStockQty = useCallback((id: string, nextQty: number) => {
    if (!accessGateRef.current()) return;
    setStockItems((prev) => {
      const updated = prev.map((s) => (s.id === id ? { ...s, qty: Math.max(0, nextQty) } : s));
      writeStockItems(updated);
      return updated;
    });
  }, []);

  const handleDeleteStock = useCallback((id: string) => {
    if (!accessGateRef.current()) return;
    setStockItems((prev) => {
      const updated = prev.filter((s) => s.id !== id);
      writeStockItems(updated);
      return updated;
    });
  }, []);

  const handleAddAdvance = useCallback((item: Omit<WorkerAdvance, 'id'>) => {
    if (!accessGateRef.current()) return;
    setWorkerAdvances((prev) => {
      const updated = [{ ...item, id: `adv-${Date.now()}` }, ...prev];
      writeWorkerAdvances(updated);
      return updated;
    });
  }, []);

  const handleDeleteAdvance = useCallback((id: string) => {
    if (!accessGateRef.current()) return;
    setWorkerAdvances((prev) => {
      const updated = prev.filter((a) => a.id !== id);
      writeWorkerAdvances(updated);
      return updated;
    });
  }, []);

  const [tab, setTab] = useState<ActiveTab>(() => getInitialTab());
  const isOnline = useOnlineStatus();
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(() => readSyncQueue().length);
  const [searchQuery, setSearchQuery] = useState('');
  const [clientSearch, setClientSearch] = useState('');
  const [filter, setFilter] = useState<OrderFilter>('all');
  const [garmentFilter, setGarmentFilter] = useState<GarmentTypeFilter>('all');
  const [customGarments, setCustomGarments] = useState<CustomGarmentCategory[]>(() =>
    readCustomGarmentCategories(),
  );
  const [addingGarment, setAddingGarment] = useState(false);
  const [newGarmentLabel, setNewGarmentLabel] = useState('');
  const [garmentError, setGarmentError] = useState<string | null>(null);
  const [openClients, setOpenClients] = useState<Set<string>>(new Set());
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);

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
  const [reminderOrder, setReminderOrder] = useState<TailorOrder | null>(null);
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
      apiFetch('/api/announcements/latest', { cache: 'no-store' })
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
    apiFetch('/api/payment-settings')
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

  const refreshAppDistribution = useCallback(async () => {
    try {
      const res = await apiFetch('/api/app-distribution', { cache: 'no-store' });
      if (!res.ok) return;
      const payload = (await res.json()) as { apkUrl?: string | null };
      if (typeof payload?.apkUrl === 'string' && payload.apkUrl.trim()) {
        setApkUrl(payload.apkUrl.trim());
      } else {
        setApkUrl('');
      }
    } catch {
      // keep existing fallback if offline
    }
  }, []);

  useEffect(() => {
    if (!isOnline) return;
    void refreshAppDistribution();
  }, [isOnline, refreshAppDistribution]);

  useEffect(() => {
    if (!installIntent.referralCode) return;
    setStoredReferralCode(installIntent.referralCode);
    try {
      localStorage.setItem(REFERRAL_CODE_KEY, installIntent.referralCode);
    } catch {
      // ignore storage errors
    }
  }, [installIntent.referralCode]);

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
      metaTheme.setAttribute('content', darkMode ? '#0b0f0d' : '#f4f6f4');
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

  const loadCloudData = useCallback(
    async (silent = false) => {
      if (!silent) setLoadingCloud(true);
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
          atelierPro?: unknown;
        };
        setHasPin(Boolean(cloudPayload.hasPin));
        setPinUpdatedAt(cloudPayload.pinUpdatedAt ?? null);
        setEmployees(Array.isArray(cloudPayload.employees) ? cloudPayload.employees : []);
        setLots(Array.isArray(cloudPayload.lots) ? cloudPayload.lots : []);
        if (cloudPayload.atelierPro !== undefined) {
          const cloudPro = sanitizeAtelierProSnapshot(cloudPayload.atelierPro);
          if (hasAnyAtelierProData(cloudPro)) {
            applyAtelierProSnapshot(cloudPro);
          } else {
            const localPro = buildCurrentProSnapshot();
            if (hasAnyAtelierProData(localPro) && cloudPayload.role !== 'employee') {
              void pushAtelierProCloud(localPro);
            }
          }
          if (user?.uid) {
            proHydratedUidRef.current = user.uid;
          }
        }
        const {
          hasPin: _hp,
          pinUpdatedAt: _pu,
          employees: _em,
          lots: _lt,
          role: _rl,
          atelierPro: _ap,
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
        if (user?.uid) {
          setCloudSyncedUid(user.uid);
        }
        // Prompt Android app or iPhone/PWA install right after account creation/first login on this device
        if (!silent && cloudPayload.role !== 'employee' && !isInstalled) {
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
        if (!silent) {
          const local = readLocalData();
          setData(local);
          setLocalSnapshotCount(local.cmd.length);
        }
      } finally {
        if (!silent) setLoadingCloud(false);
      }
    },
    [
      applyAtelierProSnapshot,
      buildCurrentProSnapshot,
      isInstalled,
      persistLocal,
      pushAtelierProCloud,
      user?.email,
      user?.uid,
    ],
  );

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
                  ? ts(lang, 'suspendedTitle')
                  : t(lang, 'Votre essai gratuit d’un mois est terminé.')),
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
    let active = true;
    void completeGoogleRedirectIfNeeded();

    const unsub = onAuthStateChanged(auth, (nextUser) => {
      if (!active) return;
      setFirebaseUser(nextUser);
      if (nextUser) {
        setAuthReady(true);
        clearManualSession();
        setManualUser(null);
        setAuthModalOpen(false);
        if (nextUser.email) {
          try {
            localStorage.setItem('ct_registered_email', nextUser.email.trim().toLowerCase());
          } catch {
            // ignore
          }
        }
        if (readSyncQueue().length > 0 && navigator.onLine) {
          void flushSyncQueue(true);
        } else {
          void loadCloudData();
        }
      } else if (!manualUserRef.current) {
        // Attempt to restore a persistent HttpOnly PIN/code session cookie across app restarts
        void restoreCookieSession().then((restored) => {
          if (!active) return;
          setAuthReady(true);
          if (restored) {
            setManualUser(restored);
            setAuthModalOpen(false);
            if (restored.email) {
              try {
                localStorage.setItem('ct_registered_email', restored.email.trim().toLowerCase());
              } catch {
                // ignore
              }
            }
            if (readSyncQueue().length > 0 && navigator.onLine) {
              void flushSyncQueue(true);
            } else {
              void loadCloudData();
            }
          } else {
            setHasPin(false);
            setPinUpdatedAt(null);
            const local = readLocalData();
            setData(local);
            setLocalSnapshotCount(local.cmd.length);
          }
        });
      } else {
        setAuthReady(true);
      }
    });
    return () => {
      active = false;
      unsub();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Automatically flush offline queue whenever connectivity returns
  useEffect(() => {
    if (isOnline && user && readSyncQueue().length > 0) {
      void flushSyncQueue(false);
    }
  }, [isOnline, user, flushSyncQueue]);

  // Debounced cross-device sync for Atelier Pro data (expenses, stock, advances, meta, currency, measurements)
  useEffect(() => {
    if (!user?.uid) {
      proHydratedUidRef.current = null;
      return;
    }
    if (!isOnline || proHydratedUidRef.current !== user.uid) return;
    if (skipNextProSyncRef.current) {
      skipNextProSyncRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      void pushAtelierProCloud(buildCurrentProSnapshot());
    }, 600);
    return () => window.clearTimeout(timer);
  }, [
    user?.uid,
    isOnline,
    activeCurrencyState,
    orderMetaMap,
    expenses,
    stockItems,
    workerAdvances,
    proDirtyTick,
    buildCurrentProSnapshot,
    pushAtelierProCloud,
  ]);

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

  const needsWorkshopSetup = Boolean(
    user &&
      !isEmployee &&
      cloudSyncedUid === user.uid &&
      (!atelierProfile.name.trim() ||
        (atelierProfile.phone ?? '').replace(/\D/g, '').length < 8),
  );

  // Enforce mandatory first-step workshop configuration (including WhatsApp number)
  useEffect(() => {
    if (!user) {
      setCloudSyncedUid(null);
      return;
    }
    if (needsWorkshopSetup && tab !== 'admin' && tab !== 'agent' && tab !== 'privacy') {
      setInstallModalOpen(true);
    }
  }, [user, needsWorkshopSetup, tab]);

  // Instant server-pushed live sync when admin validates payment/subscription or workshop changes
  useEffect(() => {
    if (!user || !isOnline || tab === 'admin' || tab === 'agent') return;
    const unsubscribe = subscribeRealtimeStream({
      url: '/api/realtime/stream',
      getHeaders: getAuthHeaders,
      onEvent: (event) => {
        if (event.type === 'distribution:updated') {
          void refreshAppDistribution();
        }
        if (event.type === 'atelier-pro:updated') {
          if (Date.now() - lastLocalProPushAtRef.current > 2500) {
            void loadAtelierProCloud();
          }
        }
        if (
          event.type === 'payment:reviewed' ||
          event.type === 'subscription:updated' ||
          event.type === 'workshop:updated' ||
          event.type === 'referral:linked'
        ) {
          void loadCloudData(true);
          if (event.message) {
            showToast(event.message, event.status === 'rejected');
          }
        }
      },
      onReconnect: () => {
        void loadCloudData(true);
        void refreshAppDistribution();
      },
    });
    return unsubscribe;
  }, [user, isOnline, tab, loadCloudData, loadAtelierProCloud, refreshAppDistribution, showToast]);

  const scopedOrders = useMemo(() => {
    if (isEmployee || employeeFilter === 'all') return data.cmd;
    if (employeeFilter === 'owner') {
      return data.cmd.filter((o) => !o.createdByEmployeeId);
    }
    return data.cmd.filter((o) => String(o.createdByEmployeeId ?? '') === employeeFilter);
  }, [data.cmd, employeeFilter, isEmployee]);

  const summary = useMemo(() => computeSummary(scopedOrders, todayISO), [scopedOrders, todayISO]);
  const collectedThisMonth = useMemo(() => computeCollectedThisMonth(scopedOrders), [scopedOrders]);
  const tomorrowISO = useMemo(() => addDaysISO(todayISO, 1), [todayISO]);
  const activeMonthKey = useMemo(() => currentMonthKey(), []);
  const dailyAlerts = useMemo(
    () =>
      computeDailyAtelierAlerts(scopedOrders, orderMetaMap, stockItems, todayISO, tomorrowISO),
    [scopedOrders, orderMetaMap, stockItems, todayISO, tomorrowISO],
  );
  const subscriptionStatus = useMemo(
    () => computeSubscriptionStatus(data.trialStartedAt, data.subscription),
    [data.trialStartedAt, data.subscription],
  );
  // The server starts an unpaid account's trial at UNPAID_TRIAL_START_MS.
  const isUnregistered =
    new Date(data.trialStartedAt).getTime() === UNPAID_TRIAL_START_MS &&
    subscriptionStatus.status === 'expired';
  const allClientGroups = useMemo(
    () => groupOrdersByClient(scopedOrders, todayISO),
    [scopedOrders, todayISO],
  );
  const ordersBeforeGarmentFilter = useMemo(
    () => filterOrders(scopedOrders, searchQuery, filter, todayISO, 'all', customGarments),
    [scopedOrders, searchQuery, filter, todayISO, customGarments],
  );
  const availableGarmentTypes = useMemo(
    () => getAvailableGarmentTypes(ordersBeforeGarmentFilter, customGarments),
    [ordersBeforeGarmentFilter, customGarments],
  );
  const garmentSuggestions = useMemo(
    () => getAllGarmentSuggestionLabels(customGarments),
    [customGarments],
  );
  const filteredOrders = useMemo(
    () =>
      filterOrders(
        scopedOrders,
        searchQuery,
        filter,
        todayISO,
        garmentFilter,
        customGarments,
      ),
    [scopedOrders, searchQuery, filter, todayISO, garmentFilter, customGarments],
  );
  const visibleGroups = useMemo(
    () => groupOrdersByClient(filteredOrders, todayISO),
    [filteredOrders, todayISO],
  );

  const handleAddCustomGarment = (e: React.FormEvent) => {
    e.preventDefault();
    setGarmentError(null);
    if (!accessGateRef.current()) return;
    const { category, error } = buildCustomGarmentCategory(
      newGarmentLabel,
      customGarments,
    );
    if (error || !category) {
      if (newGarmentLabel.trim().length < 2) {
        setGarmentError(tf(lang, 'catErrMin2'));
      } else if (error && error.includes('existe déjà')) {
        setGarmentError(tf(lang, 'catErrExists', { name: newGarmentLabel.trim() }));
      } else {
        setGarmentError(tf(lang, 'invalidName'));
      }
      return;
    }
    const next = [...customGarments, category].slice(0, 20);
    setCustomGarments(next);
    writeCustomGarmentCategories(next);
    setNewGarmentLabel('');
    setAddingGarment(false);
    setGarmentFilter(category.id);
    showToast(tf(lang, 'categoryAdded', { name: category.label }));
  };

  const handleRemoveCustomGarment = (category: CustomGarmentCategory) => {
    if (!accessGateRef.current()) return;
    const next = customGarments.filter((item) => item.id !== category.id);
    setCustomGarments(next);
    writeCustomGarmentCategories(next);
    if (garmentFilter === category.id) {
      setGarmentFilter('all');
    }
    showToast(tf(lang, 'categoryRemoved', { name: category.label }));
  };

  const ensureAccessOrPrompt = useCallback((): boolean => {
    if (isSuspended) {
      showToast(
        data.suspendedReason
          ? tsf(lang, 'suspendedReasonLine', { reason: data.suspendedReason })
          : ts(lang, 'suspendedTitle'),
        true,
      );
      return false;
    }
    // Without an account there is nothing to register: nobody works without one.
    if (!user && !isEmployee) {
      setAuthModalOpen(true);
      showToast(
        lang === 'en' ? 'Create your account to continue.' : 'Créez votre compte pour continuer.',
        true,
      );
      return false;
    }
    if (subscriptionStatus.isAccessAllowed) return true;
    if (!isEmployee) setTab('subscription');
    showToast(
      isUnregistered
        ? lang === 'en'
          ? 'Pay the sign-up fee to open your account.'
          : 'Payez l’inscription pour ouvrir votre compte.'
        : t(lang, 'Votre essai gratuit d’un mois est terminé.'),
      true,
    );
    return false;
  }, [data.suspendedReason, isEmployee, isSuspended, isUnregistered, user, lang, showToast, subscriptionStatus.isAccessAllowed]);

  accessGateRef.current = ensureAccessOrPrompt;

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
                      ? ts(lang, 'suspendedTitle')
                      : t(lang, 'Votre essai gratuit d’un mois est terminé.')),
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
                    ? ts(lang, 'suspendedTitle')
                    : t(lang, 'Votre essai gratuit d’un mois est terminé.')),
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
                    ? ts(lang, 'suspendedTitle')
                    : t(lang, 'Votre essai gratuit d’un mois est terminé.')),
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
                    ? ts(lang, 'suspendedTitle')
                    : t(lang, 'Votre essai gratuit d’un mois est terminé.')),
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
      showToast(ts(lang, 'subReqSentToast'));
      return null;
    } catch {
      return t(lang, 'Erreur de sauvegarde');
    } finally {
      setPayingSubscription(false);
    }
  };

  const handleVerifySubscriptionSms = async (payload: {
    planId: SubscriptionPlanId;
    methodId: PaymentMethodId;
    phone: string;
    transactionCode: string;
    smsText: string;
  }): Promise<VerifySmsOutcome> => {
    if (!user) {
      return {
        status: 'error',
        message: ts(lang, 'smsNeedLoginErr'),
      };
    }
    if (!isOnline) {
      return {
        status: 'error',
        message: ts(lang, 'smsNeedNetErr'),
      };
    }

    try {
      const res = await authFetch('/api/subscription/verify-sms', {
        method: 'POST',
        body: JSON.stringify({
          plan: payload.planId,
          method: payload.methodId,
          phone: payload.phone,
          transactionCode: payload.transactionCode,
          smsText: payload.smsText,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        status?: 'confirmed_auto' | 'pending';
        subscription?: AtelierData['subscription'];
        plan?: SubscriptionPlanId;
        amount?: number;
        transactionId?: string;
        detectedPlan?: SubscriptionPlanId | null;
        alreadyPending?: boolean;
        error?: string;
      };

      if (!res.ok) {
        return {
          status: 'error',
          message: body.error || ts(lang, 'smsVerifyFailErr'),
        };
      }

      if (body.subscription) {
        persistLocal({ ...data, subscription: body.subscription });
      }

      if (body.status === 'confirmed_auto' && body.plan) {
        const planLabel = t(lang, getSubscriptionPlan(body.plan).labelKey);
        const msg = tsf(lang, 'smsConfirmedToast', {
          amount: formatMoney(body.amount ?? getSubscriptionPlan(body.plan).price),
          plan: planLabel,
        });
        showToast(msg);
        return {
          status: 'confirmed_auto',
          message: msg,
          detectedPlan: body.plan,
        };
      }

      const pendingMsg = tsf(lang, 'smsPendingWaitMsg', {
        code: body.transactionId ?? payload.transactionCode,
      });
      showToast(ts(lang, 'smsPendingToast'));
      return {
        status: 'pending',
        message: pendingMsg,
        detectedPlan: body.detectedPlan ?? null,
      };
    } catch {
      return {
        status: 'error',
        message: ts(lang, 'smsNeedNetErr'),
      };
    }
  };

  usePaymentSmsAutoDetect({
    enabled: Boolean(user) && !isEmployee && isOnline,
    direction: data.isAdmin ? 'received' : 'sent',
    settings: paymentSettings,
    submit: async (sms, parsed) => {
      if (data.isAdmin) {
        const res = await authFetch('/api/admin/mobile-money/ingest-sms', {
          method: 'POST',
          body: JSON.stringify({ rawBody: sms.body, smsSender: sms.sender }),
        });
        return res.ok;
      }
      const outcome = await handleVerifySubscriptionSms({
        planId: matchPlanByAmount(parsed.amount!) ?? '1m',
        methodId: parsed.provider === 'mtn_momo' ? 'mtn_momo' : 'orange_money',
        phone: '',
        transactionCode: parsed.transactionId!,
        smsText: sms.body,
      });
      if (outcome.status === 'error') {
        showToast(outcome.message, true);
        return false;
      }
      return true;
    },
  });

  const handleSaveProfile =async (profile: AtelierProfile) => {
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
    if (!accessGateRef.current()) return;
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
    showToast(ts(lang, 'clientSavedToast'));
  };

  const handleDeletePermanentClient = async (clientKey: string) => {
    if (!accessGateRef.current()) return;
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
    showToast(ts(lang, 'clientRemovedToast'));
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
      const result = await signInWithGoogle();
      if (result) {
        setAuthModalOpen(false);
      }
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code || '')
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      if (code === 'auth/webview-not-supported') {
        setAuthModalOpen(true);
        showToast(ts(lang, 'authApkGoogleHint'), true);
        return;
      }
      showToast(ts(lang, 'authGoogleFailedErr'), true);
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
    if (sessionUser.email) {
      try {
        localStorage.setItem('ct_registered_email', sessionUser.email.trim().toLowerCase());
      } catch {
        // ignore
      }
    }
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
        ? ts(lang, 'connectedPinUpdatedToast')
        : tsf(lang, 'connectedAsToast', { email: sessionUser.email }),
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
      await pushAtelierProCloud(buildCurrentProSnapshot());
      showToast(t(lang, 'Synchronisation terminée.'));
    } catch {
      showToast(t(lang, 'Erreur de sauvegarde'), true);
    } finally {
      setSyncing(false);
    }
  };

  const handleExportFullBackup = useCallback(() => {
    const payload = {
      ...data,
      atelierPro: buildCurrentProSnapshot(),
      exportedAt: new Date().toISOString(),
    };
    triggerJsonDownload(`cahier-du-tailleur-backup-${todayISO}.json`, payload);
    showToast(ta(lang, 'backupExportedMsg'));
  }, [buildCurrentProSnapshot, data, lang, showToast, todayISO]);

  const handleImportFullBackup = useCallback(
    async (file: File) => {
    if (!accessGateRef.current()) return;
      try {
        const rawText = await file.text();
        let rawObj: Record<string, unknown> | null = null;
        try {
          const parsedAny = JSON.parse(rawText);
          if (parsedAny && typeof parsedAny === 'object' && !Array.isArray(parsedAny)) {
            rawObj = parsedAny as Record<string, unknown>;
          }
        } catch {
          rawObj = null;
        }
        if (!rawObj) {
          showToast(ta(lang, 'backupInvalidMsg'), true);
          return;
        }

        const parsedOrders = parseBackupJson(rawText);
        const hasProBlock = rawObj.atelierPro !== undefined;
        if (!parsedOrders && !hasProBlock) {
          showToast(ta(lang, 'backupInvalidMsg'), true);
          return;
        }

        if (parsedOrders) {
          if (user && isOnline && !isEmployee) {
            const res = await authFetch('/api/import', {
              method: 'POST',
              body: JSON.stringify(parsedOrders),
            });
            if (res.ok) {
              const merged = (await res.json()) as AtelierData;
              persistLocal(merged);
            } else {
              persistLocal({
                ...data,
                atelier: data.atelier || parsedOrders.atelier,
                cmd: mergeBackupOrders(data.cmd, parsedOrders.cmd),
              });
            }
          } else {
            persistLocal({
              ...data,
              atelier: data.atelier || parsedOrders.atelier,
              cmd: mergeBackupOrders(data.cmd, parsedOrders.cmd),
            });
          }
        }

        if (hasProBlock) {
          const cleanPro = sanitizeAtelierProSnapshot(rawObj.atelierPro);
          applyAtelierProSnapshot(cleanPro);
          if (user && isOnline) {
            await pushAtelierProCloud(cleanPro);
          }
        }

        showToast(ta(lang, 'backupImportedMsg'));
      } catch {
        showToast(ta(lang, 'backupInvalidMsg'), true);
      }
    },
    [applyAtelierProSnapshot, data, isEmployee, isOnline, lang, persistLocal, pushAtelierProCloud, showToast, user],
  );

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
    return <PrivacyPolicyView lang={lang} onBack={() => navigateTab('orders')} />;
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
                : 'border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] text-[#101613] dark:text-[#f1f4f2]'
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
                : 'border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] text-[#101613] dark:text-[#f1f4f2]'
            }`}
          >
            {statusMessage.text}
          </div>
        )}
      </>
    );
  }

  const currentSectionTitle =
    tab === 'home'
      ? t(lang, 'Accueil')
      : tab === 'orders'
        ? t(lang, 'Commandes')
        : tab === 'atelier'
          ? ta(lang, 'navAtelier')
          : tab === 'lots'
            ? t(lang, 'Lots')
            : tab === 'clients'
              ? t(lang, 'Clients')
              : tab === 'history'
                ? t(lang, 'Tableau de bord')
                : tab === 'subscription'
                  ? t(lang, 'Abonnement')
                  : t(lang, 'Paramètres');

  const atelierBadgeCount =
    dailyAlerts.fittingsSoon + dailyAlerts.openAlterations + dailyAlerts.lowStockCount;

  const sidebarItems: {
    id: ActiveTab;
    label: string;
    icon: typeof ClipboardList;
    iconAnim: string;
    sound: string;
    badge?: number;
    badgeTone?: 'late' | 'neutral';
  }[] = [
    {
      id: 'home',
      label: t(lang, 'Accueil'),
      icon: Home,
      iconAnim: 'fx-ico-home',
      sound: 'tap',
    },
    {
      id: 'orders',
      label: t(lang, 'Commandes'),
      icon: ClipboardList,
      iconAnim: 'fx-ico-doc',
      sound: 'pop',
      badge: summary.lateCount > 0 ? summary.lateCount : summary.totalCount || undefined,
      badgeTone: summary.lateCount > 0 ? 'late' : 'neutral',
    },
    {
      id: 'atelier',
      label: ta(lang, 'navAtelier'),
      icon: Scissors,
      iconAnim: 'fx-ico-snip',
      sound: 'snip',
      badge: atelierBadgeCount || undefined,
      badgeTone: dailyAlerts.lowStockCount > 0 || dailyAlerts.openAlterations > 0 ? 'late' : 'neutral',
    },
    {
      id: 'clients',
      label: t(lang, 'Clients'),
      icon: Users,
      iconAnim: 'fx-ico-users',
      sound: 'pop',
      badge: allClientGroups.length || undefined,
      badgeTone: 'neutral',
    },
    {
      id: 'history',
      label: t(lang, 'Tableau de bord'),
      icon: BarChart3,
      iconAnim: 'fx-ico-chart',
      sound: 'coin',
    },
    {
      id: 'lots',
      label: t(lang, 'Lots'),
      icon: Layers,
      iconAnim: 'fx-ico-layers',
      sound: 'pop',
      badge: lots.length || undefined,
      badgeTone: 'neutral',
    },
    ...(!isEmployee
      ? [
          {
            id: 'subscription' as ActiveTab,
            label: t(lang, 'Abonnement'),
            icon: CreditCard,
            iconAnim: 'fx-ico-card',
            sound: 'coin',
          },
          {
            id: 'settings' as ActiveTab,
            label: t(lang, 'Paramètres'),
            icon: Settings,
            iconAnim: 'fx-ico-gear',
            sound: 'toggle',
          },
          ...(data.isAdmin
            ? [
                {
                  id: 'admin' as ActiveTab,
                  label: t(lang, 'Administration'),
                  icon: Shield,
                  iconAnim: 'fx-ico-check',
                  sound: 'tap',
                },
              ]
            : []),
        ]
      : []),
  ];

  const brandInitial = (brandTitle.trim().charAt(0) || 'C').toUpperCase();
  const totalBilledAll = summary.totalPaid + summary.totalDue;
  const collectionRate =
    totalBilledAll > 0 ? Math.min(100, Math.round((summary.totalPaid / totalBilledAll) * 100)) : 0;
  const monthProgressPct =
    summary.totalPaid > 0
      ? Math.min(100, Math.round((collectedThisMonth / summary.totalPaid) * 100))
      : collectedThisMonth > 0
        ? 100
        : 0;
  const ringRadius = 22;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - monthProgressPct / 100);

  return (
    <div className="min-h-dvh flex bg-[#f4f6f4] dark:bg-[#0b0f0d] text-[#101613] dark:text-[#f1f4f2] transition-colors">
      {/* Desktop Left Sidebar — Deep Forest-Emerald Atelier Rail */}
      <aside className="hidden lg:flex lg:flex-col w-[264px] shrink-0 sticky top-0 h-dvh bg-[#0a2b1e] dark:bg-[#071610] text-[#eef4f0] border-e border-white/10">
        {/* Brand Lockup */}
        <div className="px-6 h-[72px] flex items-center gap-3 border-b border-white/10 shrink-0">
          <button
            type="button"
            onClick={() => navigateTab('home')}
            className="flex items-center gap-3 min-w-0 text-start group focus-visible:outline-none cursor-pointer"
          >
            {atelierProfile.logo ? (
              <img
                src={atelierProfile.logo}
                alt={brandTitle}
                className="w-9 h-9 rounded-xl object-cover border border-white/15 shrink-0"
              />
            ) : (
              <span
                aria-hidden="true"
                className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#d8b268] to-[#a87e34] text-[#0c110f] font-display text-base font-bold flex items-center justify-center shrink-0 shadow-sm"
              >
                {brandInitial}
              </span>
            )}
            <span className="font-display text-[17px] font-semibold tracking-tight text-white truncate">
              {brandTitle}
            </span>
          </button>
        </div>

        {/* Vertical Navigation */}
        <nav
          aria-label={tf(lang, 'navMainAria')}
          className="flex-1 overflow-y-auto px-3.5 py-6 space-y-1"
        >
          {sidebarItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-sound={item.sound}
                onClick={() => navigateTab(item.id)}
                className={`group fx-btn relative w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-[13.5px] font-medium flex items-center justify-between gap-2 transition-all duration-150 whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-white/10 text-white font-semibold'
                    : 'text-[#9aa7a0] hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-[18px] h-[18px] shrink-0 transition-colors ${item.iconAnim} ${
                      active ? 'text-[#d8b268]' : 'text-[#6c7b73]'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    className={`text-[11px] font-mono-num font-semibold shrink-0 px-1.5 py-0.5 rounded-md ${
                      item.badgeTone === 'late'
                        ? 'bg-[#c0262d]/25 text-[#ff9b96]'
                        : active
                          ? 'bg-white/12 text-[#e8ece9]'
                          : 'text-[#84948b]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer: Subscription Meter + Utility Controls */}
        <div className="p-4 border-t border-white/8 space-y-3 shrink-0">
          {isEmployee ? (
            <div className="px-2 py-1 text-xs font-medium text-[#9aa7a0] truncate">
              {t(lang, 'Employé')} · {activeAccount?.employeeName || activeAccount?.email}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => navigateTab('subscription')}
              className={`w-full p-3.5 rounded-xl border text-start transition-colors cursor-pointer space-y-2 ${
                isSuspended
                  ? 'border-[#b7791f]/40 bg-[#b7791f]/15 text-[#f6d58e]'
                  : subscriptionStatus.status === 'expired'
                    ? 'border-[#e05252]/40 bg-[#e05252]/15 text-[#ffb4ab]'
                    : subscriptionStatus.status === 'active'
                      ? 'border-[#2fae7c]/30 bg-[#2fae7c]/12 text-[#8fe4be] hover:bg-[#2fae7c]/18'
                      : 'border-white/10 bg-white/[0.04] text-[#dbe2de] hover:bg-white/[0.08]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-medium">
                <span className="truncate">
                  {isSuspended
                    ? ts(lang, 'subSuspendedBadge')
                    : subscriptionStatus.status === 'expired'
                      ? t(lang, 'Essai gratuit terminé')
                      : subscriptionStatus.status === 'active'
                        ? t(lang, 'Abonnement')
                        : t(lang, 'Essai gratuit')}
                </span>
                {!isSuspended && subscriptionStatus.status !== 'expired' && (
                  <span className="font-mono-num font-semibold text-[#d8b268] shrink-0">
                    {subscriptionStatus.daysLeft} {t(lang, 'j_short')}
                  </span>
                )}
              </div>
              {!isSuspended && subscriptionStatus.status !== 'expired' && (
                <div className="h-1 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      subscriptionStatus.status === 'active' ? 'bg-[#36c18b]' : 'bg-[#d8b268]'
                    }`}
                    style={{ width: `${Math.max(10, Math.min(100, (subscriptionStatus.daysLeft / 30) * 100))}%` }}
                  />
                </div>
              )}
            </button>
          )}

          {/* Utility Controls: Row 1 (Language, Sound, Theme) + Row 2 (Account) */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <label
                title={t(lang, 'Langue')}
                className="group relative flex-1 min-w-0 min-h-[38px] px-2.5 rounded-xl border border-white/10 bg-white/[0.04] text-[#e6ece8] hover:bg-white/10 flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Globe className="w-3.5 h-3.5 shrink-0 text-[#d8b268] fx-ico-globe" />
                <span className="text-[11px] font-semibold uppercase tracking-wide truncate">{lang}</span>
                <select
                  value={lang}
                  aria-label={t(lang, 'Langue')}
                  onChange={(e) => void handleChangeLang(e.target.value as Lang)}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                >
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code} className="text-[#101613]">
                      {opt.shortLabel} · {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                data-sound="none"
                onClick={handleToggleSound}
                aria-pressed={soundEnabled}
                title={soundEnabled ? tf(lang, 'soundOn') : tf(lang, 'soundOff')}
                aria-label={tf(lang, 'soundToggleAria')}
                className={`fx-btn min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border transition-colors shrink-0 cursor-pointer ${
                  soundEnabled
                    ? 'border-[#d8b268]/35 bg-[#d8b268]/12 text-[#f0d48a] hover:bg-[#d8b268]/22'
                    : 'border-white/10 bg-white/[0.04] text-[#84948b] hover:bg-white/10 hover:text-white'
                }`}
              >
                {soundEnabled ? (
                  <Volume2 className="w-4 h-4 fx-ico-sound" />
                ) : (
                  <VolumeX className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                data-sound="toggle"
                onClick={() => setDarkMode((d) => !d)}
                title={darkMode ? t(lang, 'Clair') : t(lang, 'Sombre')}
                aria-label={darkMode ? t(lang, 'Clair') : t(lang, 'Sombre')}
                className="fx-btn min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-[#e6ece8] hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
              >
                {darkMode ? (
                  <Sun className="w-4 h-4 text-[#d8b268] fx-ico-sun" />
                ) : (
                  <Moon className="w-4 h-4 text-[#b7c2bc] fx-ico-moon" />
                )}
              </button>
            </div>

            {isEmployee ? (
              <button
                type="button"
                data-sound="tap"
                onClick={() => void handleSignOut()}
                title={t(lang, 'Déconnexion')}
                aria-label={t(lang, 'Déconnexion')}
                className="fx-btn w-full min-h-[38px] px-3 rounded-xl border border-[#e05252]/30 bg-[#e05252]/12 text-xs font-semibold text-[#ff9b96] hover:bg-[#e05252]/20 flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap truncate cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{t(lang, 'Déconnexion')}</span>
              </button>
            ) : user ? (
              <button
                type="button"
                data-sound="tap"
                onClick={() => navigateTab('settings')}
                title={activeAccount?.email || ts(lang, 'accountShort')}
                aria-label={ts(lang, 'myAccountAria')}
                className="fx-btn w-full min-h-[38px] px-3 rounded-xl border border-white/10 bg-white/[0.04] text-xs font-semibold text-[#e6ece8] hover:bg-white/10 flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap min-w-0 cursor-pointer"
              >
                <UserIcon className="w-3.5 h-3.5 shrink-0 text-[#d8b268]" />
                <span className="truncate">
                  {activeAccount?.email?.split('@')[0] || ts(lang, 'accountShort')}
                </span>
              </button>
            ) : (
              authReady && (
                <button
                  type="button"
                  data-sound="primary"
                  onClick={() => setAuthModalOpen(true)}
                  title={t(lang, 'Connexion')}
                  aria-label={t(lang, 'Connexion')}
                  className="fx-sheen fx-btn w-full min-h-[38px] px-3 rounded-xl border border-[#d8b268]/35 bg-[#d8b268]/15 text-xs font-semibold text-[#f3dfb0] hover:bg-[#d8b268]/25 flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <LogIn className="relative z-10 w-3.5 h-3.5 shrink-0 text-[#d8b268]" />
                  <span className="relative z-10">{t(lang, 'Connexion')}</span>
                </button>
              )
            )}
          </div>
        </div>
      </aside>

      {/* Right Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {gmpQuotaExceeded && (
          <div
            role="alert"
            className="sticky top-0 z-[70] w-full bg-[#fff8ea] dark:bg-[#2a2012] border-b border-[#e8cfa5] dark:border-[#634822] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#8a5112] dark:text-[#f2d091]"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-[#a16207] dark:text-[#e6b95c]" />
              <span>
                Le quota de la clé de démonstration Google Maps a été atteint. Connectez votre propre clé Google Cloud API pour continuer sans interruption.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setGmpQuotaExceeded(false)}
              className="px-2 py-0.5 rounded border border-[#dfc190] dark:border-[#634822] font-semibold"
            >
              Fermer
            </button>
          </div>
        )}

        {/* Architectural Top Bar (3-zone contract, <= 72px desktop / 56px mobile) */}
        <header className="sticky top-0 z-30 pt-[env(safe-area-inset-top,0px)] bg-[#f4f6f4]/90 dark:bg-[#0b0f0d]/90 backdrop-blur-md border-b border-[#dfe5e0] dark:border-[#1e2723]">
          <div className="w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 h-14 lg:h-[72px] flex items-center justify-between gap-4">
            {/* Left Zone: Mobile brand mark / Desktop section title */}
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => navigateTab('home')}
                className="lg:hidden flex items-center gap-2.5 min-w-0 max-w-[190px] md:max-w-[175px] cursor-pointer"
              >
                <span
                  aria-hidden="true"
                  className="w-7 h-7 rounded-lg bg-[#0f1512] dark:bg-[#d8b268] text-[#d8b268] dark:text-[#0c110f] font-display text-xs font-bold flex items-center justify-center shrink-0"
                >
                  {brandInitial}
                </span>
                <span className="font-display text-[17px] font-semibold tracking-tight text-[#101613] dark:text-[#f1f4f2] whitespace-nowrap truncate">
                  {brandTitle}
                </span>
              </button>
              <div className="hidden lg:flex items-baseline gap-3 min-w-0">
                <h1 className="font-display text-[26px] font-semibold tracking-tight text-[#101613] dark:text-[#f1f4f2] whitespace-nowrap truncate">
                  {currentSectionTitle}
                </h1>
                {tab === 'orders' && summary.totalCount > 0 && (
                  <span className="text-xs font-medium text-[#6c7770] dark:text-[#7f8d85] whitespace-nowrap">
                    {summary.totalCount} {summary.totalCount > 1 ? t(lang, 'commandes') : t(lang, 'commande')} · {allClientGroups.length} {allClientGroups.length > 1 ? t(lang, 'clients') : t(lang, 'client')}
                  </span>
                )}
              </div>
            </div>

            {/* Middle Zone: Tablet-only horizontal underline nav (md to < lg) */}
            <nav
              aria-label="Navigation tablette"
              className="hidden md:flex lg:hidden items-center gap-3.5 text-xs font-medium min-w-0 overflow-x-auto"
            >
              {sidebarItems.slice(0, 6).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTab(item.id)}
                  className={`py-2 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    tab === item.id
                      ? 'border-[#0f5c46] dark:border-[#d8b268] text-[#101613] dark:text-[#f1f4f2] font-semibold'
                      : 'border-transparent text-[#5a6660] dark:text-[#8c9a92] hover:text-[#101613] dark:hover:text-[#f1f4f2]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>

            {/* Right Zone: Mobile Sound Toggle + Single Dominant Primary Action */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                data-sound="none"
                onClick={handleToggleSound}
                aria-pressed={soundEnabled}
                title={soundEnabled ? tf(lang, 'soundOn') : tf(lang, 'soundOff')}
                aria-label={tf(lang, 'soundToggleAria')}
                className={`lg:hidden fx-btn min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border transition-colors shrink-0 cursor-pointer ${
                  soundEnabled
                    ? 'border-[#b9decb] dark:border-[#4b3e24] bg-[#ebf4f0] dark:bg-[#241f14] text-[#0f5c46] dark:text-[#d8b268]'
                    : 'border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#161e1a] text-[#6c7770] dark:text-[#8c9a92]'
                }`}
              >
                {soundEnabled ? (
                  <Volume2 className="w-4 h-4 fx-ico-sound" />
                ) : (
                  <VolumeX className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                data-sound="primary"
                onClick={handleOpenNewOrder}
                aria-label={t(lang, 'Ajouter une commande')}
                className="group fx-sheen fx-btn min-h-[40px] lg:min-h-[44px] px-3 lg:px-5 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0c110f] text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 shadow-[0_1px_2px_rgba(15,92,70,0.22)] cursor-pointer"
              >
                <Plus className="relative z-10 w-4 h-4 shrink-0 stroke-[2.5] fx-ico-plus" />
                <span className="relative z-10 hidden lg:inline">{t(lang, 'Ajouter une commande')}</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-28 md:pb-12 space-y-6">
          {/* Live In-App Update Announcement Banner */}
          {latestAnnouncement && latestAnnouncement.id > seenAnnouncementId && (
            <div className="rounded-2xl border border-[#cde0d6] dark:border-[#244236] bg-[#ebf4f0] dark:bg-[#10241c] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Sparkles className="w-4 h-4 text-[#0f5c46] dark:text-[#36c18b] shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#101613] dark:text-[#f1f4f2] truncate">
                    Nouveauté {latestAnnouncement.version} · {latestAnnouncement.title}
                  </p>
                  <p className="text-xs text-[#4e5953] dark:text-[#a9b5ae] line-clamp-1">
                    {latestAnnouncement.summary}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setAnnouncementModalOpen(true)}
                  className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:text-[#0c110f] text-white text-xs font-semibold whitespace-nowrap"
                >
                  Voir
                </button>
                <button
                  type="button"
                  onClick={() => dismissAnnouncement(latestAnnouncement.id)}
                  aria-label="Fermer l’annonce"
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-[#4e5953] dark:text-[#a9b5ae] hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Mobile / Tablet Compact Status Line */}
          <div className="lg:hidden flex flex-wrap items-center justify-between gap-2 text-xs text-[#4e5953] dark:text-[#9aa7a0]">
            {isEmployee ? (
              <>
                <span className="font-semibold text-[#0f5c46] dark:text-[#d8b268] whitespace-nowrap">
                  {t(lang, 'Employé')} · {activeAccount?.employeeName || activeAccount?.email}
                </span>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="inline-flex items-center gap-1 font-semibold text-[#b92b27] dark:text-[#f27c75] hover:underline whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5 shrink-0" />
                  <span>{t(lang, 'Déconnexion')}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => navigateTab('subscription')}
                className={`font-semibold hover:underline underline-offset-2 whitespace-nowrap inline-flex items-baseline gap-1 ${
                  isSuspended
                    ? 'text-[#a16207] dark:text-[#e6b95c]'
                    : subscriptionStatus.status === 'expired'
                      ? 'text-[#b92b27] dark:text-[#f27c75]'
                      : subscriptionStatus.status === 'active'
                        ? 'text-[#0f5c46] dark:text-[#36c18b]'
                        : 'text-[#8c6626] dark:text-[#d8b268]'
                }`}
              >
                {isSuspended ? (
                  ts(lang, 'subSuspendedBadge')
                ) : subscriptionStatus.status === 'expired' ? (
                  t(lang, 'Essai gratuit terminé')
                ) : subscriptionStatus.status === 'active' ? (
                  <>
                    <span>{t(lang, 'Abonnement')}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num ltr-num">{subscriptionStatus.daysLeft}</span>
                    <span>{t(lang, 'j_short')}</span>
                  </>
                ) : (
                  <>
                    <span>{t(lang, 'Essai gratuit')}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num ltr-num">{subscriptionStatus.daysLeft}</span>
                    <span>{ts(lang, 'daysShort')}</span>
                  </>
                )}
              </button>
            )}
          </div>

          {/* Slim APK / PWA Install Strip (Home / Accueil only) */}
          {tab === 'home' && !isInstalled && !user && !installBannerDismissed && (Boolean(apkUrl && !isIOS) || isInstallable || isIOS) && (
            <div className="rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src="/pwa-192x192.png"
                  alt="Cahier du tailleur"
                  className="w-9 h-9 rounded-xl shrink-0 border border-[#dfe5e0] dark:border-[#2a3630]"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#101613] dark:text-[#f1f4f2] leading-tight">
                    {apkUrl && !isIOS
                      ? t(lang, 'Télécharger l’application Android (APK)')
                      : t(lang, 'Installer l’application sur ce téléphone')}
                  </p>
                  <p className="text-xs text-[#6c7770] dark:text-[#8c9a92] leading-snug">
                    {apkUrl && !isIOS
                      ? t(lang, 'Installez directement le fichier APK Android sur votre téléphone.')
                      : t(lang, 'Accès rapide directement depuis votre écran d’accueil.')}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {apkUrl && !isIOS ? (
                  <ApkDownloadLink
                    apkUrl={apkUrl}
                    lang={lang}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#0f1512] hover:bg-[#1d2722] dark:bg-[#d8b268] dark:text-[#0c110f] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{t(lang, 'Télécharger l’APK')}</span>
                  </ApkDownloadLink>
                ) : (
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
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#0f1512] hover:bg-[#1d2722] dark:bg-[#d8b268] dark:text-[#0c110f] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{t(lang, 'Installer')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setInstallBannerDismissed(true)}
                  aria-label={t(lang, 'Fermer')}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#6c7770] dark:text-[#8c9a92] hover:bg-[#ebefec] dark:hover:bg-[#1b231f]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Suspended Banner */}
          {isSuspended && (
            <div className="rounded-2xl border border-[#e7c496] dark:border-[#634720] bg-[#fdf6ec] dark:bg-[#2a2013] p-4 sm:p-5 flex items-start gap-3">
              <Ban className="w-5 h-5 text-[#a16207] dark:text-[#e6b95c] shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-[#8a5112] dark:text-[#e6b95c]">
                  {ts(lang, 'suspendedTitle')}
                </p>
                <p className="text-xs sm:text-sm text-[#7a4b14] dark:text-[#ebd4a6]">
                  {data.suspendedReason
                    ? tsf(lang, 'suspendedReasonLine', { reason: data.suspendedReason })
                    : ts(lang, 'suspendedDefaultDesc')}
                </p>
              </div>
            </div>
          )}

          {/* Expired Trial Banner */}
          {!isSuspended && !isEmployee && (!user || isUnregistered) && (
            <RegistrationNotice
              lang={lang}
              signedIn={Boolean(user)}
              settings={paymentSettings}
              onAction={() => (user ? setTab('subscription') : setAuthModalOpen(true))}
            />
          )}

          {!isSuspended && !isUnregistered && subscriptionStatus.status === 'expired' && tab !== 'subscription' && !isEmployee && (
            <div className="rounded-2xl border border-[#f2c8c6] dark:border-[#6e3030] bg-[#fef3f2] dark:bg-[#2d1a1a] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-[#b92b27] dark:text-[#f27c75]">
                  {t(lang, 'Votre essai gratuit d’un mois est terminé.')}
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
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#b92b27] hover:bg-[#96211e] text-white text-sm font-semibold whitespace-nowrap shrink-0"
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
                  ? 'border-[#f2c8c6] dark:border-[#6e3030] bg-[#fef3f2] dark:bg-[#2d1a1a] text-[#b92b27] dark:text-[#f27c75]'
                  : 'border-[#cde0d6] dark:border-[#244236] bg-[#ebf4f0] dark:bg-[#10241c] text-[#0f5c46] dark:text-[#65c895]'
              }`}
            >
              {statusMessage.text}
            </div>
          )}

          {tab === 'home' && (
            <AtelierHomeView
              brandTitle={brandTitle}
              lang={lang}
              orders={scopedOrders}
              summary={summary}
              clientsCount={allClientGroups.length}
              lotsCount={lots.length}
              collectedThisMonth={collectedThisMonth}
              todayISO={todayISO}
              isEmployee={isEmployee}
              alerts={dailyAlerts}
              metaMap={orderMetaMap}
              onOpenAtelier={() => navigateTab('atelier')}
              onNewOrder={handleOpenNewOrder}
              onOpenOrders={(preset) => {
                setFilter(preset ?? 'all');
                setGarmentFilter('all');
                navigateTab('orders');
              }}
              onOpenClients={() => navigateTab('clients')}
              onOpenHistory={() => navigateTab('history')}
              onOpenLots={() => navigateTab('lots')}
              onOpenSettings={() => navigateTab('settings')}
              onOpenSubscription={() => navigateTab('subscription')}
            />
          )}

          {tab === 'orders' && (
            <>
              {/* Editorial Asymmetric Atelier Hero Cockpit */}
              <section
                aria-label={t(lang, 'À recevoir')}
                className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch"
              >
                {/* Dominant Left Hero Card — Obsidian-Emerald Photographic Ledger */}
                <button
                  type="button"
                  onClick={() => setFilter(filter === 'unpaid' ? 'all' : 'unpaid')}
                  className={`group relative lg:col-span-7 xl:col-span-8 min-h-[210px] sm:min-h-[232px] rounded-3xl overflow-hidden bg-[#0e1713] text-start p-6 sm:p-8 flex flex-col justify-between gap-6 border transition-all cursor-pointer ${
                    filter === 'unpaid'
                      ? 'border-[#d8b268] ring-2 ring-[#d8b268]/35'
                      : 'border-[#1d2b24] dark:border-[#23322b] hover:border-[#2d4338]'
                  }`}
                >
                  {/* Bespoke Atelier Photography + Measured Contrast Scrim */}
                  <img
                    src={atelierHeroBanner}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full object-cover object-center opacity-55 transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-r from-[#0b120f]/95 via-[#0b120f]/82 to-[#0b120f]/35"
                  />

                  <div className="relative z-10 flex items-start justify-between gap-4">
                    <div className="flex flex-col items-start gap-2">
                      <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#b9c7bf]">
                        {t(lang, 'À recevoir')}
                        {filter === 'unpaid' ? ' · Filtre actif' : ''}
                      </span>
                      <p className="block font-mono-num text-3xl sm:text-5xl font-semibold text-white tracking-tight leading-none">
                        <span className="ltr-num">{formatMoney(summary.totalDue)}</span>
                      </p>
                    </div>
                    <span className="w-10 h-10 rounded-full bg-white/10 backdrop-blur-xs border border-white/15 flex items-center justify-center text-[#d8b268] shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                      <ArrowUpRight className="w-4 h-4" />
                    </span>
                  </div>

                  {/* Live Collection Progress Bar */}
                  <div className="relative z-10 space-y-2.5 max-w-xl">
                    <div className="flex items-baseline justify-between gap-3 text-xs text-[#cfd8d2]">
                      <span>
                        {t(lang, 'Total')} :{' '}
                        <strong className="font-mono-num text-white ltr-num">
                          {formatMoney(summary.totalPaid)}
                        </strong>{' '}
                        / <span className="font-mono-num ltr-num">{formatMoney(totalBilledAll)}</span>
                      </span>
                      <span className="font-mono-num font-semibold text-[#d8b268] ltr-num">
                        {collectionRate}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#2fae7c] to-[#d8b268] transition-all duration-300"
                        style={{ width: `${collectionRate}%` }}
                      />
                    </div>
                  </div>
                </button>

                {/* Right Stacked Pulse Tiles */}
                <div className="lg:col-span-5 xl:col-span-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
                  {/* Collected This Month with SVG Circular Progress Ring */}
                  <button
                    type="button"
                    onClick={() => navigateTab('history')}
                    className="group rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] hover:border-[#b7cec2] dark:hover:border-[#345446] p-5 sm:p-6 flex items-center justify-between gap-4 text-start transition-colors cursor-pointer"
                  >
                    <div className="min-w-0 space-y-1">
                      <span className="block text-xs font-medium text-[#6c7770] dark:text-[#8c9a92]">
                        {t(lang, 'Payé ce mois')}
                      </span>
                      <span className="block font-mono-num text-2xl sm:text-[26px] font-semibold text-[#0f5c46] dark:text-[#36c18b] leading-tight whitespace-nowrap ltr-num">
                        {formatMoney(collectedThisMonth)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#4e5953] dark:text-[#a9b5ae] group-hover:text-[#0f5c46] dark:group-hover:text-[#36c18b] transition-colors">
                        <span>{t(lang, 'Historique')}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </span>
                    </div>

                    <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
                      <svg className="w-14 h-14 -rotate-90" viewBox="0 0 56 56" aria-hidden="true">
                        <circle
                          cx="28"
                          cy="28"
                          r={ringRadius}
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="4.5"
                          className="text-[#e6ece8] dark:text-[#1f2924]"
                        />
                        <circle
                          cx="28"
                          cy="28"
                          r={ringRadius}
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="4.5"
                          strokeLinecap="round"
                          strokeDasharray={ringCircumference}
                          strokeDashoffset={ringDashOffset}
                          className="text-[#0f5c46] dark:text-[#36c18b] transition-all duration-300"
                        />
                      </svg>
                      <span className="absolute text-[11px] font-mono-num font-semibold text-[#101613] dark:text-[#f1f4f2] ltr-num">
                        {monthProgressPct}%
                      </span>
                    </div>
                  </button>

                  {/* Deadlines Split Row: En retard / Aujourd'hui */}
                  <div className="rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] grid grid-cols-2 divide-x divide-[#ebefec] dark:divide-[#232d28] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setFilter(filter === 'late' ? 'all' : 'late')}
                      className={`p-5 text-start transition-colors cursor-pointer ${
                        filter === 'late'
                          ? 'bg-[#fef2f1] dark:bg-[#2c1918]'
                          : 'hover:bg-[#f8faf8] dark:hover:bg-[#19211d]'
                      }`}
                    >
                      <span className="block text-xs font-medium text-[#6c7770] dark:text-[#8c9a92]">
                        {t(lang, 'En retard')}
                      </span>
                      <span
                        className={`block mt-1.5 font-mono-num text-2xl sm:text-3xl font-semibold leading-none ltr-num ${
                          summary.lateCount > 0
                            ? 'text-[#b92b27] dark:text-[#f27c75]'
                            : 'text-[#101613] dark:text-[#f1f4f2]'
                        }`}
                      >
                        {summary.lateCount}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFilter(filter === 'today' ? 'all' : 'today')}
                      className={`p-5 text-start transition-colors cursor-pointer ${
                        filter === 'today'
                          ? 'bg-[#f7f1e3] dark:bg-[#262116]'
                          : 'hover:bg-[#f8faf8] dark:hover:bg-[#19211d]'
                      }`}
                    >
                      <span className="block text-xs font-medium text-[#6c7770] dark:text-[#8c9a92]">
                        {t(lang, 'Aujourd’hui')}
                      </span>
                      <span className="block mt-1.5 font-mono-num text-2xl sm:text-3xl font-semibold text-[#101613] dark:text-[#f1f4f2] leading-none ltr-num">
                        {summary.todayCount}
                      </span>
                    </button>
                  </div>
                </div>
              </section>

              {/* Segmented Filter Tabs & Search Toolbar */}
              <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="grid grid-cols-4 sm:flex items-center gap-1 p-1 rounded-2xl bg-[#e9edea] dark:bg-[#161e1a] border border-[#dce2dd] dark:border-[#232d28]">
                  {filterTabs.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setFilter(item.id)}
                      className={`min-h-[40px] px-2.5 sm:px-4 py-1.5 rounded-xl text-xs sm:text-sm font-medium transition-all whitespace-nowrap text-center cursor-pointer ${
                        filter === item.id
                          ? 'bg-white dark:bg-[#232d28] text-[#101613] dark:text-white font-semibold shadow-[0_1px_2px_rgba(16,22,19,0.08)]'
                          : 'text-[#5a6660] dark:text-[#98a69e] hover:text-[#101613] dark:hover:text-white'
                      }`}
                    >
                      {item.label}
                      {typeof item.count === 'number' && item.count > 0 ? (
                        <span className="ms-1.5 opacity-65 font-mono-num text-xs">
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
                      aria-label={ts(lang, 'filterByEmployeeAria')}
                      className="min-h-[44px] px-3.5 py-2 rounded-2xl border border-[#d6ddd8] dark:border-[#27332d] bg-white dark:bg-[#131916] text-sm font-medium text-[#101613] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#0f5c46] dark:focus:ring-[#d8b268]"
                    >
                      <option value="all">{ts(lang, 'allTeamOption')}</option>
                      <option value="owner">{ts(lang, 'mainWorkshopOption')}</option>
                      {employees.map((emp) => (
                        <option key={emp.id} value={String(emp.id)}>
                          {emp.name}
                        </option>
                      ))}
                    </select>
                  )}

                  <div className="relative w-full lg:w-72 shrink-0">
                    <Search
                      className="w-4 h-4 text-[#7c8881] dark:text-[#7f8d85] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="search-orders"
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t(lang, 'Chercher un client')}
                      aria-label={t(lang, 'Chercher un client')}
                      className="w-full min-h-[44px] ps-10 pe-4 py-2 rounded-2xl border border-[#d6ddd8] dark:border-[#27332d] bg-white dark:bg-[#131916] text-sm text-[#101613] dark:text-[#f1f4f2] placeholder:text-[#7c8881] focus:outline-none focus:ring-2 focus:ring-[#0f5c46] dark:focus:ring-[#d8b268]"
                    />
                  </div>
                </div>
              </section>

              {/* Quick Garment Type Filter Row + Custom Category Creator */}
              {data.cmd.length > 0 && (
                <section aria-label={tf(lang, 'filterByGarmentAria')} className="space-y-2">
                  <div className="flex items-center gap-2 overflow-x-auto sm:flex-wrap sm:overflow-visible pb-1 -mx-1 px-1">
                    <button
                      type="button"
                      aria-pressed={garmentFilter === 'all'}
                      onClick={() => setGarmentFilter('all')}
                      className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 border cursor-pointer ${
                        garmentFilter === 'all'
                          ? 'bg-[#0f5c46] border-[#0f5c46] text-white dark:bg-[#d8b268] dark:border-[#d8b268] dark:text-[#0b0f0d] shadow-xs'
                          : 'bg-white dark:bg-[#131916] border-[#dce2dd] dark:border-[#232d28] text-[#4a5650] dark:text-[#a9b5ae] hover:border-[#0f5c46]/40 dark:hover:border-[#d8b268]/40'
                      }`}
                    >
                      <span>{tf(lang, 'style_all')}</span>
                      <span className="ms-1.5 opacity-75 font-mono-num">
                        {ordersBeforeGarmentFilter.length}
                      </span>
                    </button>

                    {availableGarmentTypes.map((item) => {
                      const active = garmentFilter === item.id;
                      const customObj = item.isCustom
                        ? customGarments.find((c) => c.id === item.id) ?? null
                        : null;

                      if (customObj) {
                        return (
                          <div
                            key={item.id}
                            role="group"
                            aria-label={item.label}
                            className={`inline-flex items-center rounded-xl border shrink-0 transition-all overflow-hidden ${
                              active
                                ? 'bg-[#0f5c46] border-[#0f5c46] text-white dark:bg-[#d8b268] dark:border-[#d8b268] dark:text-[#0b0f0d] shadow-xs'
                                : 'bg-white dark:bg-[#131916] border-[#c8d8cf] dark:border-[#2b3c33] text-[#101613] dark:text-[#e6ece8] hover:border-[#0f5c46]/50 dark:hover:border-[#d8b268]/50'
                            }`}
                          >
                            <button
                              type="button"
                              aria-pressed={active}
                              onClick={() =>
                                setGarmentFilter((prev) => (prev === item.id ? 'all' : item.id))
                              }
                              className="min-h-[34px] ps-3.5 pe-2 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
                            >
                              <span>{item.label}</span>
                              {item.count > 0 && (
                                <span className="ms-1.5 opacity-70 font-mono-num">
                                  {item.count}
                                </span>
                              )}
                            </button>
                            <button
                              type="button"
                              aria-label={tf(lang, 'removeCategoryAria', { name: item.label })}
                              title={tf(lang, 'removeCategoryAria', { name: item.label })}
                              onClick={() => handleRemoveCustomGarment(customObj)}
                              className={`min-h-[34px] px-2 py-1.5 flex items-center justify-center transition-colors cursor-pointer ${
                                active
                                  ? 'hover:bg-white/15 dark:hover:bg-black/15'
                                  : 'text-[#6c7770] hover:text-[#b92b27] dark:text-[#89988f] dark:hover:text-[#f27c75] hover:bg-[#fdf2f2] dark:hover:bg-[#2d1616]'
                              }`}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      }

                      return (
                        <button
                          key={item.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            setGarmentFilter((prev) => (prev === item.id ? 'all' : item.id))
                          }
                          className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 border cursor-pointer ${
                            active
                              ? 'bg-[#0f5c46] border-[#0f5c46] text-white dark:bg-[#d8b268] dark:border-[#d8b268] dark:text-[#0b0f0d] shadow-xs'
                              : item.count === 0
                                ? 'bg-[#f4f6f4] dark:bg-[#111714] border-[#e2e7e3] dark:border-[#1e2722] text-[#7c8881] dark:text-[#6f7e76] hover:text-[#101613] dark:hover:text-[#d5ded9]'
                                : 'bg-white dark:bg-[#131916] border-[#dce2dd] dark:border-[#232d28] text-[#101613] dark:text-[#e6ece8] hover:border-[#0f5c46]/50 dark:hover:border-[#d8b268]/50'
                          }`}
                        >
                          <span>{tf(lang, `gtype_${item.id}` as FeatureKey)}</span>
                          {item.count > 0 && (
                            <span className="ms-1.5 opacity-70 font-mono-num">
                              {item.count}
                            </span>
                          )}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => {
                        setAddingGarment((prev) => !prev);
                        setGarmentError(null);
                      }}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border border-dashed border-[#0f5c46]/45 dark:border-[#d8b268]/50 text-[#0f5c46] dark:text-[#d8b268] bg-transparent hover:bg-[#ebf4f0] dark:hover:bg-[#1a2520] inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{tf(lang, 'categoryBtn')}</span>
                    </button>
                  </div>

                  {addingGarment && (
                    <form
                      onSubmit={handleAddCustomGarment}
                      className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-2xl border border-[#d6ddd8] dark:border-[#27332d] bg-white dark:bg-[#131916] p-3"
                    >
                      <input
                        type="text"
                        autoFocus
                        value={newGarmentLabel}
                        onChange={(e) => {
                          setNewGarmentLabel(e.target.value);
                          if (garmentError) setGarmentError(null);
                        }}
                        placeholder={tf(lang, 'addCategoryPlaceholder')}
                        aria-label={tf(lang, 'addCategoryAria')}
                        maxLength={40}
                        className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl border border-[#d6ddd8] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#0f5c46] dark:focus:ring-[#d8b268]"
                      />
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="submit"
                          className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-xs font-bold cursor-pointer"
                        >
                          {tf(lang, 'addBtn')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAddingGarment(false);
                            setNewGarmentLabel('');
                            setGarmentError(null);
                          }}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#d6ddd8] dark:border-[#2a3630] text-xs font-semibold text-[#5a6660] dark:text-[#a9b5ae] hover:bg-[#f4f6f4] dark:hover:bg-[#1a221e] cursor-pointer"
                        >
                          {tf(lang, 'cancelBtn')}
                        </button>
                      </div>
                      {garmentError && (
                        <p className="text-xs font-medium text-[#b92b27] dark:text-[#f27c75] sm:w-full">
                          {garmentError}
                        </p>
                      )}
                    </form>
                  )}
                </section>
              )}

              {/* Modern Client Accordion Ledger */}
              <section className="space-y-4">
                {loadingCloud ? (
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                    {[1, 2].map((n) => (
                      <div
                        key={n}
                        className="h-32 rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white/70 dark:bg-[#131916]/70 animate-pulse"
                      />
                    ))}
                  </div>
                ) : data.cmd.length === 0 ? (
                  <div className="rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-8 sm:p-10 space-y-5 w-full">
                    <p className="text-base text-[#101613] dark:text-[#f1f4f2] whitespace-pre-line leading-relaxed max-w-2xl">
                      {t(lang, 'help')}
                    </p>
                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        onClick={handleOpenNewOrder}
                        className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:text-[#0c110f] text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap"
                      >
                        <Plus className="w-4 h-4" />
                        <span>{t(lang, 'Ajouter une commande')}</span>
                      </button>
                      {!user && (
                        <button
                          type="button"
                          onClick={handleLoadSampleData}
                          className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#d6ddd8] dark:border-[#27332d] text-sm font-medium text-[#101613] dark:text-[#f1f4f2] hover:bg-[#ebefec] dark:hover:bg-[#1b231f] whitespace-nowrap"
                        >
                          {t(lang, 'Recharger des exemples')}
                        </button>
                      )}
                    </div>
                  </div>
                ) : visibleGroups.length === 0 ? (
                  <div className="rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-10 text-center space-y-3">
                    <p className="text-sm text-[#5a6660] dark:text-[#98a69e]">
                      {t(lang, 'Aucune commande trouvée.')}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setFilter('all');
                        setGarmentFilter('all');
                        setSearchQuery('');
                      }}
                      className="min-h-[40px] px-4 py-2 rounded-xl border border-[#d6ddd8] dark:border-[#27332d] text-sm font-semibold text-[#0f5c46] dark:text-[#d8b268] hover:bg-[#ebf4f0] dark:hover:bg-[#1a2520]"
                    >
                      {t(lang, 'Réinitialiser les filtres')}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {visibleGroups.map((group) => {
                      const isOpen =
                        Boolean(searchQuery.trim()) ||
                        filter !== 'all' ||
                        garmentFilter !== 'all' ||
                        openClients.has(group.key);
                      return (
                        <div
                          key={group.key}
                          className="rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] overflow-hidden shadow-[0_1px_2px_rgba(16,22,19,0.03)]"
                        >
                          <button
                            type="button"
                            onClick={() => toggleClientAccordion(group.key)}
                            aria-expanded={isOpen}
                            className="w-full min-h-[78px] px-5 sm:px-6 py-4 flex items-center justify-between gap-3 text-start hover:bg-[#f7f9f7] dark:hover:bg-[#18201c] transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-3.5 min-w-0">
                              <span
                                aria-hidden="true"
                                className={`w-11 h-11 rounded-2xl shrink-0 flex items-center justify-center font-display text-lg font-semibold uppercase ${
                                  group.hasLate
                                    ? 'bg-[#fef2f1] dark:bg-[#341a18] text-[#b92b27] dark:text-[#f27c75] border border-[#f4c7c4] dark:border-[#5e2a26]'
                                    : 'bg-[#ebf4f0] dark:bg-[#182821] text-[#0f5c46] dark:text-[#5ed1a2] border border-[#d2e6dc] dark:border-[#264236]'
                                }`}
                              >
                                {group.name.trim().charAt(0) || '?'}
                              </span>
                              <div className="min-w-0">
                                <h2
                                  className={`font-display text-lg sm:text-xl font-semibold leading-tight truncate ${
                                    group.hasLate
                                      ? 'text-[#b92b27] dark:text-[#f27c75]'
                                      : 'text-[#101613] dark:text-[#f1f4f2]'
                                  }`}
                                >
                                  {group.name}
                                </h2>
                                <p className="text-xs text-[#6c7770] dark:text-[#8c9a92] mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                                  {group.phone && (
                                    <span className="font-mono-num ltr-num whitespace-nowrap">
                                      {group.phone}
                                    </span>
                                  )}
                                  <span className="inline-flex items-center gap-x-1.5 whitespace-nowrap">
                                    {group.phone && (
                                      <span aria-hidden="true" className="hidden sm:inline">·</span>
                                    )}
                                    <span>
                                      {group.orders.length}{' '}
                                      {group.orders.length > 1
                                        ? t(lang, 'commandes')
                                        : t(lang, 'commande')}
                                    </span>
                                  </span>
                                  {group.hasLate && (
                                    <span className="inline-flex items-center gap-x-1.5 whitespace-nowrap">
                                      <span aria-hidden="true" className="hidden sm:inline">·</span>
                                      <span className="font-semibold text-[#b92b27] dark:text-[#f27c75]">
                                        {t(lang, 'En retard')}
                                      </span>
                                    </span>
                                  )}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                              <div className="text-end">
                                <span
                                  className={`block text-sm sm:text-base font-bold font-mono-num whitespace-nowrap ${
                                    group.totalDue > 0
                                      ? 'text-[#101613] dark:text-[#f1f4f2]'
                                      : 'text-[#0f5c46] dark:text-[#36c18b]'
                                  }`}
                                >
                                  {group.totalDue > 0 ? (
                                    <span className="ltr-num">{formatMoney(group.totalDue)}</span>
                                  ) : (
                                    t(lang, 'Payé')
                                  )}
                                </span>
                                {group.totalDue > 0 && (
                                  <span className="hidden sm:block text-[11px] text-[#6c7770] dark:text-[#8c9a92]">
                                    {t(lang, 'Reste')}
                                  </span>
                                )}
                              </div>
                              <span className="w-8 h-8 rounded-full bg-[#f0f3f1] dark:bg-[#1d2621] flex items-center justify-center shrink-0">
                                {isOpen ? (
                                  <ChevronDown className="w-4 h-4 text-[#4e5953] dark:text-[#a9b5ae]" />
                                ) : (
                                  <ChevronRight className="w-4 h-4 text-[#4e5953] dark:text-[#a9b5ae]" />
                                )}
                              </span>
                            </div>
                          </button>

                          {isOpen && (
                            <div
                              className={`border-t border-[#e8ede9] dark:border-[#232d28] ${
                                group.orders.length > 1
                                  ? 'grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#e8ede9] dark:divide-[#232d28]'
                                  : 'divide-y divide-[#e8ede9] dark:divide-[#232d28]'
                              }`}
                            >
                              {group.orders.map((order) => (
                                <div key={order.id} className="px-5 sm:px-6 pb-2">
                                  <OrderCard
                                    order={order}
                                    atelierProfile={atelierProfile}
                                    lang={lang}
                                    todayISO={todayISO}
                                    meta={orderMetaMap[order.id]}
                                    onAddPayment={handleAddPayment}
                                    onToggleDelivered={handleToggleDelivered}
                                    onEdit={handleEditOrder}
                                    onDelete={handleDeleteOrder}
                                    onOpenReceipt={setReceiptOrder}
                                    onOpenReminder={setReminderOrder}
                                    onOpenPro={setAtelierProOrder}
                                    onFeedback={showToast}
                                  />
                                </div>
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

          {tab === 'atelier' && (
            <Suspense fallback={<div className="p-8 text-center text-sm text-[#6c7770]">…</div>}>
              <AtelierToolsView
                lang={lang}
                orders={scopedOrders}
                metaMap={orderMetaMap}
                expenses={expenses}
                stockItems={stockItems}
                advances={workerAdvances}
                currentMonthKey={activeMonthKey}
                collectedThisMonth={collectedThisMonth}
                todayISO={todayISO}
                tomorrowISO={tomorrowISO}
                onOpenOrderPro={setAtelierProOrder}
                onAddExpense={handleAddExpense}
                onDeleteExpense={handleDeleteExpense}
                onAddStock={handleAddStock}
                onUpdateStockQty={handleUpdateStockQty}
                onDeleteStock={handleDeleteStock}
                onAddAdvance={handleAddAdvance}
                onDeleteAdvance={handleDeleteAdvance}
              />
            </Suspense>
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
                setGarmentFilter('all');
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
              clientsCount={allClientGroups.length}
              onOpenOrders={() => navigateTab('orders')}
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
              onVerifySms={handleVerifySubscriptionSms}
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
              onOpenAdmin={() => navigateTab('admin')}
              onOpenPrivacy={() => navigateTab('privacy')}
              onPinUpdated={(iso) => {
                setHasPin(true);
                setPinUpdatedAt(iso);
              }}
              onFeedback={showToast}
              employees={employees}
              onEmployeesChange={setEmployees}
              apkUrl={apkUrl}
              onApkUrlUpdated={setApkUrl}
              onExportBackup={handleExportFullBackup}
              onImportBackup={handleImportFullBackup}
            />
          )}
        </main>
      </div>

      {/* Deep Forest-Emerald Mobile Bottom Tab Navigation (<= 15% sticky cap: 64px / 844px = 7.6%) */}
      <nav
        aria-label="Navigation mobile"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-[calc(4rem+env(safe-area-inset-bottom,0px))] pb-[env(safe-area-inset-bottom,0px)] bg-[#0b3a29] dark:bg-[#071f16] border-t border-[#185a40] dark:border-[#133829] grid grid-cols-5 items-center shadow-[0_-6px_20px_-10px_rgba(0,0,0,0.4)]"
      >
        <button
          type="button"
          data-sound="tap"
          onClick={() => {
            setMoreSheetOpen(false);
            navigateTab('home');
          }}
          className={`group fx-btn h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium px-1 transition-colors cursor-pointer ${
            tab === 'home'
              ? 'text-[#f2cb57] font-bold'
              : 'text-[#b7d1c5] hover:text-white'
          }`}
        >
          <Home className="w-5 h-5 fx-ico-home" />
          <span className="truncate max-w-full">
            {t(lang, 'Accueil')}
          </span>
        </button>
        <button
          type="button"
          data-sound="pop"
          onClick={() => {
            setMoreSheetOpen(false);
            navigateTab('orders');
          }}
          className={`group fx-btn h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium px-1 transition-colors cursor-pointer ${
            tab === 'orders'
              ? 'text-[#f2cb57] font-bold'
              : 'text-[#b7d1c5] hover:text-white'
          }`}
        >
          <ClipboardList className="w-5 h-5 fx-ico-doc" />
          <span className="truncate max-w-full">{t(lang, 'Commandes')}</span>
        </button>
        <button
          type="button"
          data-sound="pop"
          onClick={() => {
            setMoreSheetOpen(false);
            navigateTab('clients');
          }}
          className={`group fx-btn h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium px-1 transition-colors cursor-pointer ${
            tab === 'clients'
              ? 'text-[#f2cb57] font-bold'
              : 'text-[#b7d1c5] hover:text-white'
          }`}
        >
          <Users className="w-5 h-5 fx-ico-users" />
          <span className="truncate max-w-full">{t(lang, 'Clients')}</span>
        </button>
        <button
          type="button"
          data-sound="coin"
          onClick={() => {
            setMoreSheetOpen(false);
            navigateTab('history');
          }}
          className={`group fx-btn h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium px-1 transition-colors cursor-pointer ${
            tab === 'history'
              ? 'text-[#f2cb57] font-bold'
              : 'text-[#b7d1c5] hover:text-white'
          }`}
        >
          <BarChart3 className="w-5 h-5 fx-ico-chart" />
          <span className="truncate max-w-full">
            {t(lang, 'Stats')}
          </span>
        </button>
        <button
          type="button"
          data-sound="expand"
          onClick={() => setMoreSheetOpen((o) => !o)}
          aria-expanded={moreSheetOpen}
          className={`group fx-btn h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium px-1 transition-colors cursor-pointer ${
            moreSheetOpen || tab === 'atelier' || tab === 'lots' || tab === 'settings' || tab === 'subscription'
              ? 'text-[#f2cb57] font-bold'
              : 'text-[#b7d1c5] hover:text-white'
          }`}
        >
          <MoreHorizontal className="w-5 h-5 fx-ico-layers" />
          <span className="truncate max-w-full">
            {t(lang, 'Plus')}
          </span>
        </button>
      </nav>

      {/* Mobile "Plus" Slide-Up Sheet */}
      {moreSheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t(lang, 'Plus d’options')}
          className="md:hidden fixed inset-0 z-50 flex items-end bg-[#061710]/65 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMoreSheetOpen(false);
          }}
        >
          <div className="w-full rounded-t-3xl bg-white dark:bg-[#121916] border-t border-[#dfe5e0] dark:border-[#232d28] pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-[#0b3a29] text-white flex items-center justify-between">
              <span className="font-display text-lg font-semibold">
                {brandTitle}
              </span>
              <button
                type="button"
                onClick={() => setMoreSheetOpen(false)}
                aria-label={t(lang, 'Fermer')}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                data-sound="snip"
                onClick={() => {
                  setMoreSheetOpen(false);
                  navigateTab('atelier');
                }}
                className="min-h-[56px] p-3.5 rounded-2xl bg-[#fbf6ea] dark:bg-[#241f14] border border-[#e3d4b5] dark:border-[#4b3e24] flex items-center gap-3 text-start text-sm font-semibold text-[#8c641c] dark:text-[#d8b268]"
              >
                <Scissors className="w-5 h-5 shrink-0 fx-ico-snip" />
                <span>{ta(lang, 'navAtelier')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMoreSheetOpen(false);
                  navigateTab('lots');
                }}
                className="min-h-[56px] p-3.5 rounded-2xl bg-[#f4f6f4] dark:bg-[#19211d] border border-[#dfe5e0] dark:border-[#26322c] flex items-center gap-3 text-start text-sm font-semibold text-[#101613] dark:text-[#f1f4f2]"
              >
                <Layers className="w-5 h-5 text-[#164a94] dark:text-[#66aaf9] shrink-0" />
                <span>{t(lang, 'Lots')}</span>
              </button>

              {!isEmployee && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreSheetOpen(false);
                      navigateTab('subscription');
                    }}
                    className="min-h-[56px] p-3.5 rounded-2xl bg-[#f4f6f4] dark:bg-[#19211d] border border-[#dfe5e0] dark:border-[#26322c] flex items-center gap-3 text-start text-sm font-semibold text-[#101613] dark:text-[#f1f4f2]"
                  >
                    <CreditCard className="w-5 h-5 text-[#12797c] dark:text-[#4ad0d4] shrink-0" />
                    <span>{t(lang, 'Abonnement')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreSheetOpen(false);
                      navigateTab('settings');
                    }}
                    className="min-h-[56px] p-3.5 rounded-2xl bg-[#f4f6f4] dark:bg-[#19211d] border border-[#dfe5e0] dark:border-[#26322c] flex items-center gap-3 text-start text-sm font-semibold text-[#101613] dark:text-[#f1f4f2]"
                  >
                    <Settings className="w-5 h-5 text-[#384952] dark:text-[#a9b5ae] shrink-0" />
                    <span>{t(lang, 'Paramètres')}</span>
                  </button>
                  {data.isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setMoreSheetOpen(false);
                        navigateTab('admin');
                      }}
                      className="min-h-[56px] p-3.5 rounded-2xl bg-[#f4f6f4] dark:bg-[#19211d] border border-[#dfe5e0] dark:border-[#26322c] flex items-center gap-3 text-start text-sm font-semibold text-[#101613] dark:text-[#f1f4f2]"
                    >
                      <Shield className="w-5 h-5 text-[#a87e34] dark:text-[#f2cb57] shrink-0" />
                      <span>Admin</span>
                    </button>
                  )}
                </>
              )}

              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                className="min-h-[56px] p-3.5 rounded-2xl bg-[#f4f6f4] dark:bg-[#19211d] border border-[#dfe5e0] dark:border-[#26322c] flex items-center gap-3 text-start text-sm font-semibold text-[#101613] dark:text-[#f1f4f2]"
              >
                {darkMode ? (
                  <Sun className="w-5 h-5 text-[#f2cb57] shrink-0" />
                ) : (
                  <Moon className="w-5 h-5 text-[#0f5c46] shrink-0" />
                )}
                <span>{darkMode ? t(lang, 'Clair') : t(lang, 'Sombre')}</span>
              </button>

              {isEmployee ? (
                <button
                  type="button"
                  onClick={() => {
                    setMoreSheetOpen(false);
                    void handleSignOut();
                  }}
                  className="min-h-[56px] p-3.5 rounded-2xl bg-[#fdf2f2] dark:bg-[#2d1616] border border-[#f2c4c2] dark:border-[#6e3030] flex items-center gap-3 text-start text-sm font-semibold text-[#b92b27] dark:text-[#f27c75]"
                >
                  <LogOut className="w-5 h-5 shrink-0" />
                  <span>{t(lang, 'Déconnexion')}</span>
                </button>
              ) : !user ? (
                <button
                  type="button"
                  onClick={() => {
                    setMoreSheetOpen(false);
                    setAuthModalOpen(true);
                  }}
                  className="min-h-[56px] p-3.5 rounded-2xl bg-[#0f5c46] text-white flex items-center gap-3 text-start text-sm font-semibold"
                >
                  <LogIn className="w-5 h-5 text-[#f2cb57] shrink-0" />
                  <span>{t(lang, 'Connexion')}</span>
                </button>
              ) : null}
            </div>
          </div>
        </div>
      )}

      <OrderFormModal
        open={formOpen}
        lang={lang}
        orders={data.cmd}
        editingOrder={editingOrder}
        prefillClient={prefillClient}
        saving={savingOrder}
        garmentSuggestions={garmentSuggestions}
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
        meta={receiptOrder ? orderMetaMap[receiptOrder.id] : undefined}
        onClose={() => setReceiptOrder(null)}
        onOpenReminder={(order) => {
          setReceiptOrder(null);
          setReminderOrder(order);
        }}
      />

      <ReminderModal
        order={reminderOrder}
        atelierProfile={atelierProfile}
        lang={lang}
        todayISO={todayISO}
        onClose={() => setReminderOrder(null)}
      />

      {atelierProOrder && (
        <Suspense fallback={null}>
          <AtelierProModal
            lang={lang}
            order={atelierProOrder}
            meta={orderMetaMap[atelierProOrder.id] ?? {}}
            brandTitle={brandTitle}
            todayISO={todayISO}
            onClose={() => setAtelierProOrder(null)}
            onSaveMeta={handleSaveOrderMeta}
            onToggleDelivered={handleToggleDelivered}
          />
        </Suspense>
      )}

      {authModalOpen && (() => {
        const annualSavings = computeAnnualSavings();
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={ts(lang, 'authDialogAria')}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0b100e]/65 backdrop-blur-[3px]"
            onClick={(e) => {
              if (e.target === e.currentTarget) setAuthModalOpen(false);
            }}
          >
            <div className="relative w-full max-w-4xl max-h-[92dvh] overflow-y-auto rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] shadow-2xl grid grid-cols-1 lg:grid-cols-12">
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                aria-label={t(lang, 'Fermer')}
                className="absolute top-3.5 end-3.5 z-10 w-10 h-10 rounded-xl flex items-center justify-center text-[#4e5953] dark:text-[#a9b5ae] hover:bg-[#eef2ef] dark:hover:bg-[#1b231f] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              {/* Left Editorial & Pricing Showcase */}
              <div className="order-2 lg:order-1 lg:col-span-5 relative overflow-hidden bg-gradient-to-br from-[#0a3f30] via-[#0e4e3c] to-[#08251c] text-[#f1f4f2] p-6 sm:p-8 flex flex-col justify-between gap-6 border-t lg:border-t-0 lg:border-e border-[#d8b268]/25">
                <div className="relative space-y-6">
                  <div className="hidden lg:flex items-center gap-3">
                    <img
                      src="/pwa-192x192.png"
                      alt="Cahier du tailleur"
                      className="w-11 h-11 rounded-xl border border-[#d8b268]/40 bg-white/10 shadow-sm"
                    />
                    <div>
                      <p className="font-display font-semibold text-base tracking-tight text-white">
                        {t(lang, 'Cahier du tailleur')}
                      </p>
                      <p className="text-[11px] uppercase tracking-[0.16em] text-[#f0c954]">
                        Maison &amp; Atelier
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <h2 className="font-display text-2xl font-semibold leading-snug text-white">
                      {ts(lang, 'authHeroTitle')}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#d4e0d9] leading-relaxed">
                      {ts(lang, 'authHeroSub')}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-white/15 bg-black/20 backdrop-blur-xs p-4 space-y-3.5">
                    <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-white/12">
                      <div>
                        <p className="text-[11px] uppercase tracking-[0.14em] text-[#f0c954] font-semibold">
                          {ts(lang, 'authRegUnique')}
                        </p>
                        <p className="text-xs text-[#d4e0d9] mt-0.5">{ts(lang, 'authPlusTrial30')}</p>
                      </div>
                      <span className="font-mono-num text-lg font-bold text-white shrink-0">
                        {formatMoney(REGISTRATION_FEE)}
                      </span>
                    </div>

                    <div className="space-y-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#d4e0d9]">{ts(lang, 'subMonthlyTitle')}</span>
                        <span className="font-mono-num font-semibold text-white">
                          {formatMoney(MONTHLY_SUBSCRIPTION_PRICE)} {ts(lang, 'perMonth')}
                        </span>
                      </div>
                      <div className="rounded-xl border border-[#d8b268]/40 bg-[#d8b268]/12 p-3 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-white">{ts(lang, 'subAnnualTitle')}</span>
                          <span className="text-[11px] font-bold text-[#f0c954] font-mono-num">
                            -{annualSavings.discountPercent}%
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-mono-num line-through text-[#9fb2a7]">
                            {formatMoney(annualSavings.annualFullPrice)}
                          </span>
                          <span className="font-mono-num text-base font-bold text-[#f0c954]">
                            {formatMoney(ANNUAL_SUBSCRIPTION_PRICE)} {ts(lang, 'perYear')}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#d4e0d9]">
                          {ts(lang, 'subSavePrefix')}{' '}
                          <strong className="font-mono-num text-[#f0c954]">
                            {formatMoney(annualSavings.savingsAmount)}
                          </strong>{' '}
                          · {ts(lang, 'subEquivPrefix')} {formatMoney(annualSavings.effectiveMonthlyPrice)} {ts(lang, 'perMonth')}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <ul className="relative space-y-2.5 text-xs text-[#e0eae4]">
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#4dd09a] shrink-0" />
                    <span>{ts(lang, 'authBenefit1')}</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#4dd09a] shrink-0" />
                    <span>{ts(lang, 'authBenefit2')}</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#4dd09a] shrink-0" />
                    <span>{ts(lang, 'authBenefit3')}</span>
                  </li>
                </ul>
              </div>

              {/* Right Auth Form */}
              <div className="order-1 lg:order-2 lg:col-span-7 p-5 sm:p-8 flex items-center bg-white dark:bg-[#131916]">
                <div className="w-full space-y-4">
                  <div className="flex lg:hidden items-center gap-2.5 pe-10 pb-1">
                    <img
                      src="/pwa-192x192.png"
                      alt="Cahier du tailleur"
                      className="w-9 h-9 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] shadow-xs"
                    />
                    <div className="min-w-0">
                      <p className="font-display font-bold text-sm leading-tight text-[#101613] dark:text-white truncate">
                        {t(lang, 'Cahier du tailleur')}
                      </p>
                      <p className="text-[10px] uppercase tracking-[0.14em] text-[#8c641c] dark:text-[#d8b268]">
                        Maison &amp; Atelier
                      </p>
                    </div>
                  </div>
                  {(() => {
                    let savedRegisteredEmail = '';
                    try {
                      savedRegisteredEmail = localStorage.getItem('ct_registered_email') || '';
                    } catch {
                      savedRegisteredEmail = '';
                    }
                    const isReturningUser = Boolean(savedRegisteredEmail.trim());
                    const nativeApk = isNativeCapacitorApp();
                    return (
                      <ManualAuthCard
                        lang={lang}
                        borderless
                        isReturningUser={isReturningUser || nativeApk}
                        title={
                          isReturningUser || nativeApk
                            ? ts(lang, 'authWelcomeBack')
                            : ts(lang, 'authSignupLogin')
                        }
                        subtitle={
                          isReturningUser || nativeApk
                            ? ts(lang, 'authReturningSub')
                            : ts(lang, 'authNewUserSub')
                        }
                        defaultMode={nativeApk || isReturningUser ? 'pin' : 'google'}
                        initialEmail={installIntent.prefillEmail || savedRegisteredEmail}
                        initialReferralCode={installIntent.referralCode || storedReferralCode}
                        onGoogleSignIn={handleSignIn}
                        onManualSession={handleManualSession}
                        onOpenPrivacy={() => {
                          setAuthModalOpen(false);
                          navigateTab('privacy');
                        }}
                      />
                    );
                  })()}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      <InstallConnectModal
        lang={lang}
        open={installModalOpen}
        prefillEmail={installIntent.prefillEmail}
        referralCode={installIntent.referralCode || storedReferralCode}
        apkUrl={apkUrl}
        isSignedIn={Boolean(user)}
        needsWorkshopSetup={needsWorkshopSetup}
        initialWorkshopName={atelierProfile.name}
        initialWorkshopPhone={atelierProfile.phone}
        initialWorkshopLogo={atelierProfile.logo}
        onSaveWorkshopQuick={async (payload: QuickWorkshopSetupPayload) => {
          const composed = [payload.neighborhood, payload.city, payload.country]
            .map((v) => v.trim())
            .filter(Boolean)
            .join(', ');
          await handleSaveProfile({
            ...atelierProfile,
            name: payload.name,
            phone: payload.phone,
            logo: payload.logo !== undefined ? payload.logo : atelierProfile.logo,
            country: payload.country,
            city: payload.city,
            neighborhood: payload.neighborhood,
            address: composed || atelierProfile.address,
          });
        }}
        onClose={() => {
          if (!needsWorkshopSetup) {
            setInstallModalOpen(false);
          }
        }}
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0b100e]/65"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              dismissAnnouncement(latestAnnouncement.id);
            }
          }}
        >
          <div className="w-full max-w-md rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#0f5c46] dark:text-[#d8b268]">
                  {tsf(lang, 'updateVersionLabel', { version: latestAnnouncement.version })}
                </p>
                <h3
                  id="announcement-modal-title"
                  className="font-display text-xl font-semibold text-[#101613] dark:text-[#f1f4f2]"
                >
                  {latestAnnouncement.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => dismissAnnouncement(latestAnnouncement.id)}
                aria-label={t(lang, 'Fermer')}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#5a6660] dark:text-[#a9b5ae] hover:bg-[#ebefec] dark:hover:bg-[#1b231f]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-[#4e5953] dark:text-[#c7d1cb] whitespace-pre-line leading-relaxed">
              {latestAnnouncement.summary}
            </p>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => dismissAnnouncement(latestAnnouncement.id)}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:text-[#0c110f] text-white text-sm font-semibold"
              >
                {ts(lang, 'understoodBtn')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
