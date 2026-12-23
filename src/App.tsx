import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ChevronDown,
  ChevronRight,
  ClipboardList,
  CreditCard,
  LogIn,
  Moon,
  Plus,
  Search,
  Settings,
  Shield,
  Sun,
  Users,
  WifiOff,
} from 'lucide-react';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase';
import {
  calculateSubscriptionExpiry,
  computeCollectedThisMonth,
  computeSubscriptionStatus,
  computeSummary,
  createSeedData,
  currentMonthKey,
  filterOrders,
  formatDateISO,
  formatMoney,
  getLangDir,
  groupOrdersByClient,
  isSafeImageDataUrl,
  mergeBackupOrders,
  parseBackupJson,
  t,
  type AtelierData,
  type AtelierProfile,
  type ClientGroup,
  type Lang,
  type OrderFilter,
  type OrderInput,
  type PaymentMethodId,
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
import { OrderCard } from './components/OrderCard';
import { OrderFormModal } from './components/OrderFormModal';
import { ReceiptModal } from './components/ReceiptModal';
import { ClientsView } from './components/ClientsView';
import { SettingsView } from './components/SettingsView';
import { SubscriptionView } from './components/SubscriptionView';
import { AdminView } from './components/AdminView';
import { PWAInstallButton } from './components/PWAInstallButton';

const STORAGE_KEY = 'cahier';
const THEME_KEY = 'cahier-theme';

type ActiveTab = 'orders' | 'clients' | 'subscription' | 'settings' | 'admin';

function getInitialTab(): ActiveTab {
  if (typeof window === 'undefined') return 'orders';
  const path = window.location.pathname.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  if (path === '/admin' || path.startsWith('/admin/') || params.get('tab') === 'admin') {
    return 'admin';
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
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [syncing, setSyncing] = useState(false);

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
  const [receiptOrder, setReceiptOrder] = useState<TailorOrder | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ text: string; isError?: boolean } | null>(null);

  const todayISO = formatDateISO(new Date());
  const lang = data.lang;

  const navigateTab = useCallback((nextTab: ActiveTab) => {
    setTab(nextTab);
    try {
      const targetUrl = nextTab === 'admin' ? '/admin' : '/';
      if (window.location.pathname !== targetUrl) {
        window.history.replaceState(null, '', targetUrl);
      }
    } catch {
      // ignore history errors
    }
  }, []);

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
      const res = await authFetch('/api/atelier');
      if (!res.ok) throw new Error('Failed to load');
      const cloudData = (await res.json()) as AtelierData;
      persistLocal(cloudData);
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
  }, [persistLocal]);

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
          } else if (res.status === 402) {
            // Trial expired on server — drop blocked write and notify user
            queue = queue.slice(1);
            writeSyncQueue(queue);
            setPendingSyncCount(queue.length);
            navigateTab('subscription');
            showToast(t(lang, 'Votre essai gratuit de 7 jours est terminé.'), true);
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
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        if (readSyncQueue().length > 0 && navigator.onLine) {
          void flushSyncQueue(true);
        } else {
          void loadCloudData();
        }
      } else {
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
    }),
    [data.atelier, data.atelierLogo, data.atelierPhone, data.atelierEmail, data.atelierAddress],
  );

  const summary = useMemo(() => computeSummary(data.cmd, todayISO), [data.cmd, todayISO]);
  const collectedThisMonth = useMemo(() => computeCollectedThisMonth(data.cmd), [data.cmd]);
  const subscriptionStatus = useMemo(
    () => computeSubscriptionStatus(data.trialStartedAt, data.subscription),
    [data.trialStartedAt, data.subscription],
  );
  const allClientGroups = useMemo(
    () => groupOrdersByClient(data.cmd, todayISO),
    [data.cmd, todayISO],
  );
  const filteredOrders = useMemo(
    () => filterOrders(data.cmd, searchQuery, filter, todayISO),
    [data.cmd, searchQuery, filter, todayISO],
  );
  const visibleGroups = useMemo(
    () => groupOrdersByClient(filteredOrders, todayISO),
    [filteredOrders, todayISO],
  );

  const ensureAccessOrPrompt = useCallback((): boolean => {
    if (subscriptionStatus.isAccessAllowed) return true;
    setTab('subscription');
    showToast(t(lang, 'Votre essai gratuit de 7 jours est terminé.'), true);
    return false;
  }, [lang, showToast, subscriptionStatus.isAccessAllowed]);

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
              hist: diff !== 0 ? [...prevHist, { v: diff, m: monthKey }] : prevHist,
              dernier: diff > 0 ? { v: diff, j: todayDisplay } : prev.dernier ?? null,
            };
          })()
        : {
            ...input,
            id: orderId,
            livre: false,
            hist: input.paye > 0 ? [{ v: input.paye, m: monthKey }] : [],
            dernier: input.paye > 0 ? { v: input.paye, j: todayDisplay } : null,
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
              if (res.status === 402) {
                await loadCloudData();
                setFormOpen(false);
                setEditingOrder(null);
                setPrefillClient(null);
                navigateTab('subscription');
                showToast(t(lang, 'Votre essai gratuit de 7 jours est terminé.'), true);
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
    const localNextCmd = data.cmd.map((c) =>
      c.id === order.id
        ? {
            ...c,
            paye: c.paye + amount,
            hist: [...(Array.isArray(c.hist) ? c.hist : []), { v: amount, m: monthKey }],
            dernier: { v: amount, j: todayDisplay },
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
            if (res.status === 402) {
              await loadCloudData();
              navigateTab('subscription');
              showToast(t(lang, 'Votre essai gratuit de 7 jours est terminé.'), true);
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
            if (res.status === 402) {
              await loadCloudData();
              navigateTab('subscription');
              showToast(t(lang, 'Votre essai gratuit de 7 jours est terminé.'), true);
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
            if (res.status === 402) {
              await loadCloudData();
              navigateTab('subscription');
              showToast(t(lang, 'Votre essai gratuit de 7 jours est terminé.'), true);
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
        status: 'confirmed_demo',
        periodStart,
        periodEnd,
        createdAt: nowISO,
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
            persistLocal({
              ...data,
              subscription: {
                plan: plan.id,
                expiresAt: periodEnd,
                history: [localRecord, ...(data.subscription?.history ?? [])],
              },
            });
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
        persistLocal({
          ...data,
          subscription: {
            plan: plan.id,
            expiresAt: periodEnd,
            history: [localRecord, ...(data.subscription?.history ?? [])],
          },
        });
      }
      showToast(t(lang, 'Abonnement activé.'));
      return null;
    } catch {
      return t(lang, 'Erreur de sauvegarde');
    } finally {
      setPayingSubscription(false);
    }
  };

  const handleSaveProfile = async (profile: AtelierProfile) => {
    const nextData: AtelierData = {
      ...data,
      atelier: profile.name,
      atelierLogo: profile.logo ?? '',
      atelierPhone: profile.phone ?? '',
      atelierEmail: profile.email ?? '',
      atelierAddress: profile.address ?? '',
    };
    persistLocal(nextData);

    const payload = {
      atelier: profile.name,
      atelierLogo: profile.logo ?? '',
      atelierPhone: profile.phone ?? '',
      atelierEmail: profile.email ?? '',
      atelierAddress: profile.address ?? '',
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
    } catch {
      showToast(t(lang, 'Erreur de sauvegarde'), true);
    }
  };

  const handleSignOut = async () => {
    try {
      await logOut();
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
    { id: 'all', label: t(lang, 'Toutes'), count: summary.totalCount },
    { id: 'late', label: t(lang, 'En retard'), count: summary.lateCount },
    { id: 'today', label: t(lang, 'Aujourd’hui'), count: summary.todayCount },
    { id: 'soon', label: t(lang, '7 jours'), count: summary.soonCount },
    { id: 'unpaid', label: t(lang, 'À payer') },
    { id: 'delivered', label: t(lang, 'Livrées'), count: summary.deliveredCount },
  ];

  const brandTitle = data.atelier.trim() || t(lang, 'Cahier du tailleur');

  return (
    <div className="min-h-dvh flex flex-col bg-[#f4f8fb] dark:bg-[#0c1d29] text-[#0f2d42] dark:text-[#e6f4fc] transition-colors">
      {/* Top Bar Contract: Brand wordmark — Nav links — 1 primary CTA */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#102433]/95 backdrop-blur-md border-b border-[#d9e6f0] dark:border-[#24445a]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
          <button
            type="button"
            onClick={() => navigateTab('orders')}
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#0f2d42] dark:text-[#e6f4fc] whitespace-nowrap shrink-0 truncate max-w-[200px] sm:max-w-[260px]"
          >
            {brandTitle}
          </button>

          <nav
            aria-label="Navigation principale"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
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
                className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 ${
                  tab === 'admin'
                    ? 'border-[#0b6fa8] dark:border-[#7cc9f2] text-[#0f2d42] dark:text-[#e6f4fc]'
                    : 'border-transparent text-[#4b677d] dark:text-[#9dbdd2] hover:text-[#0f2d42] dark:hover:text-[#e6f4fc]'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>{t(lang, 'Administration')}</span>
              </button>
            )}
          </nav>

          <button
            type="button"
            onClick={handleOpenNewOrder}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:hover:bg-[#5eb9ec] text-white dark:text-[#08202f] text-sm font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">{t(lang, 'Ajouter une commande')}</span>
            <span className="sm:hidden">{t(lang, 'Ajouter une commande').split(' ')[0]}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-24 md:pb-12 space-y-6">
        {/* Compact Workspace Utility Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-[#4b677d] dark:text-[#9dbdd2]">
            <span>
              {authReady && user
                ? user.email
                : t(lang, 'Utilisé sur cet appareil.')}
            </span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => navigateTab('subscription')}
              className={`font-semibold hover:underline underline-offset-2 whitespace-nowrap inline-flex items-baseline gap-1 ${
                subscriptionStatus.status === 'expired'
                  ? 'text-[#b42318] dark:text-[#ff9d9d]'
                  : subscriptionStatus.status === 'active'
                    ? 'text-[#067647] dark:text-[#6ce9a6]'
                    : 'text-[#0b6fa8] dark:text-[#7cc9f2]'
              }`}
            >
              {subscriptionStatus.status === 'expired' ? (
                t(lang, 'Essai gratuit terminé')
              ) : subscriptionStatus.status === 'active' ? (
                <>
                  <span>{t(lang, 'Abonnement')}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num ltr-num">
                    {subscriptionStatus.daysLeft}
                  </span>
                  <span>
                    {subscriptionStatus.daysLeft > 1
                      ? t(lang, 'jours restants')
                      : t(lang, 'jour restant')}
                  </span>
                </>
              ) : (
                <>
                  <span>{t(lang, 'Essai gratuit')}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num ltr-num">
                    {subscriptionStatus.daysLeft}
                  </span>
                  <span>
                    {subscriptionStatus.daysLeft > 1
                      ? t(lang, 'jours restants')
                      : t(lang, 'jour restant')}
                  </span>
                </>
              )}
            </button>
            {(!isOnline || pendingSyncCount > 0) && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#b54708] dark:text-[#fdb022] whitespace-nowrap">
                  <WifiOff className="w-3.5 h-3.5" />
                  {!isOnline
                    ? t(lang, 'Hors ligne')
                    : `${pendingSyncCount} ${pendingSyncCount > 1 ? t(lang, 'modifications en attente') : t(lang, 'modification en attente')}`}
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <PWAInstallButton lang={lang} compact />

            <select
              value={lang}
              aria-label={t(lang, 'Langue')}
              onChange={(e) => void handleChangeLang(e.target.value as Lang)}
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-xs font-medium text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
            >
              <option value="fr">Français</option>
              <option value="en">English</option>
              <option value="ar">العربية</option>
              <option value="ff">Fulfulde</option>
            </select>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label={darkMode ? t(lang, 'Clair') : t(lang, 'Sombre')}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1c394d] transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {authReady && !user && (
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#0b6fa8]/40 dark:border-[#7cc9f2]/40 bg-white dark:bg-[#132b3b] text-xs font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#eef7fd] dark:hover:bg-[#1b3a4e] flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{t(lang, 'Connexion Google')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Expired 7-day Trial Banner (non-popup, keeps orders readable) */}
        {subscriptionStatus.status === 'expired' && tab !== 'subscription' && (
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
            {/* Financial & Deadline Summary Strip */}
            <section
              aria-label={t(lang, 'Argent à encaisser')}
              className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
            >
              <button
                type="button"
                onClick={() => setFilter(filter === 'unpaid' ? 'all' : 'unpaid')}
                className="text-start rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-4 sm:p-5 hover:border-[#0b6fa8] dark:hover:border-[#7cc9f2] transition-colors"
              >
                <span className="block text-xs sm:text-sm font-medium text-[#4b677d] dark:text-[#9dbdd2]">
                  {t(lang, 'Argent à encaisser')}
                </span>
                <span className="block mt-1.5 text-xl sm:text-3xl font-bold font-mono-num text-[#0f2d42] dark:text-[#e6f4fc] whitespace-nowrap">
                  <span className="ltr-num">{formatMoney(summary.totalDue)}</span>
                </span>
              </button>

              <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-4 sm:p-5">
                <span className="block text-xs sm:text-sm font-medium text-[#4b677d] dark:text-[#9dbdd2]">
                  {t(lang, 'Total encaissé')}
                </span>
                <span className="block mt-1.5 text-xl sm:text-3xl font-bold font-mono-num text-[#067647] dark:text-[#6ce9a6] whitespace-nowrap">
                  <span className="ltr-num">{formatMoney(summary.totalPaid)}</span>
                </span>
                <span className="block mt-1 text-[11px] sm:text-xs text-[#4b677d] dark:text-[#9dbdd2] leading-snug">
                  {t(lang, 'Encaissé ce mois')} :{' '}
                  <span className="font-mono-num font-semibold text-[#067647] dark:text-[#6ce9a6] ltr-num whitespace-nowrap">
                    {formatMoney(collectedThisMonth)}
                  </span>
                </span>
              </div>

              <button
                type="button"
                onClick={() => setFilter(filter === 'late' ? 'all' : 'late')}
                className="text-start rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-4 sm:p-5 hover:border-[#b42318] transition-colors"
              >
                <span className="block text-xs sm:text-sm font-medium text-[#4b677d] dark:text-[#9dbdd2]">
                  {t(lang, 'En retard')}
                </span>
                <span
                  className={`block mt-1.5 text-xl sm:text-3xl font-bold font-mono-num ${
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
                className="text-start rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-4 sm:p-5 hover:border-[#b54708] transition-colors"
              >
                <span className="block text-xs sm:text-sm font-medium text-[#4b677d] dark:text-[#9dbdd2]">
                  {t(lang, 'Aujourd’hui')} / {t(lang, '7 jours')}
                </span>
                <span className="block mt-1.5 text-xl sm:text-3xl font-bold font-mono-num text-[#0f2d42] dark:text-[#e6f4fc] whitespace-nowrap">
                  <span className="ltr-num">
                    {summary.todayCount}{' '}
                    <span className="text-base sm:text-lg font-medium text-[#4b677d] dark:text-[#9dbdd2]">
                      / {summary.soonCount}
                    </span>
                  </span>
                </span>
              </button>
            </section>

            {/* Search & Interactive Filters */}
            <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#e7f0f6] dark:bg-[#102433] overflow-x-auto">
                {filterTabs.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFilter(item.id)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                      filter === item.id
                        ? 'bg-white dark:bg-[#1b3a4e] text-[#0f2d42] dark:text-[#e6f4fc] shadow-xs'
                        : 'text-[#4b677d] dark:text-[#9dbdd2] hover:text-[#0f2d42] dark:hover:text-[#e6f4fc]'
                    }`}
                  >
                    {item.label}
                    {typeof item.count === 'number' ? ` (${item.count})` : ''}
                  </button>
                ))}
              </div>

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
                <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-8 space-y-4 max-w-2xl">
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
                visibleGroups.map((group) => {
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
                        className="w-full min-h-[60px] px-5 py-4 flex items-center justify-between gap-4 text-start hover:bg-[#f6fafd] dark:hover:bg-[#173345] transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {isOpen ? (
                            <ChevronDown className="w-5 h-5 shrink-0 text-[#4b677d] dark:text-[#9dbdd2]" />
                          ) : (
                            <ChevronRight className="w-5 h-5 shrink-0 text-[#4b677d] dark:text-[#9dbdd2]" />
                          )}
                          <div className="min-w-0">
                            <h2
                              className={`text-lg font-bold leading-tight truncate ${
                                group.hasLate
                                  ? 'text-[#b42318] dark:text-[#ff9d9d]'
                                  : 'text-[#0f2d42] dark:text-[#e6f4fc]'
                              }`}
                            >
                              {group.name}
                            </h2>
                            <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                              <span>
                                {group.orders.length}{' '}
                                {group.orders.length > 1
                                  ? t(lang, 'commandes')
                                  : t(lang, 'commande')}
                              </span>
                              {group.phone && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono-num ltr-num">{group.phone}</span>
                                </>
                              )}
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

                        <div className="text-end shrink-0">
                          <span className="block text-sm sm:text-base font-bold font-mono-num text-[#0f2d42] dark:text-[#e6f4fc] whitespace-nowrap">
                            {group.totalDue > 0 ? (
                              <span className="ltr-num">{formatMoney(group.totalDue)}</span>
                            ) : (
                              t(lang, 'Tout est payé')
                            )}
                          </span>
                          {group.totalDue > 0 && (
                            <span className="hidden sm:block text-xs text-[#4b677d] dark:text-[#9dbdd2]">
                              {t(lang, 'Reste à payer')}
                            </span>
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
                })
              )}
            </section>
          </>
        )}

        {tab === 'clients' && (
          <ClientsView
            clients={allClientGroups}
            lang={lang}
            searchQuery={clientSearch}
            onSearchChange={setClientSearch}
            onNewOrderForClient={handleOpenNewOrderForClient}
            onOpenClientOrders={(clientName) => {
              setSearchQuery(clientName);
              setFilter('all');
              navigateTab('orders');
            }}
          />
        )}

        {tab === 'subscription' && (
          <SubscriptionView
            lang={lang}
            status={subscriptionStatus}
            history={data.subscription?.history ?? []}
            paying={payingSubscription}
            onPay={handleSubscriptionPay}
          />
        )}

        {tab === 'settings' && (
          <SettingsView
            atelierProfile={atelierProfile}
            lang={lang}
            darkMode={darkMode}
            user={user}
            isAdmin={Boolean(data.isAdmin)}
            isOnline={isOnline}
            pendingSyncCount={pendingSyncCount}
            localBackupCount={localSnapshotCount}
            syncing={syncing}
            onSaveProfile={handleSaveProfile}
            onChangeLang={handleChangeLang}
            onToggleDark={() => setDarkMode((d) => !d)}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onSyncNow={handleSyncNow}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onLoadSampleData={handleLoadSampleData}
            onClearLocal={handleClearLocal}
            onOpenAdmin={() => navigateTab('admin')}
          />
        )}

        {tab === 'admin' && (
          <AdminView
            lang={lang}
            user={user}
            onSignIn={handleSignIn}
            onFeedback={showToast}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Navigation (<= 15% viewport height cap: 64px / 844px = 7.6%) */}
      <nav
        aria-label="Navigation mobile"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 dark:bg-[#102433]/95 backdrop-blur-md border-t border-[#d9e6f0] dark:border-[#24445a] grid grid-cols-4 items-center"
      >
        <button
          type="button"
          onClick={() => setTab('orders')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium px-1 ${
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
          onClick={() => setTab('clients')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium px-1 ${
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
          onClick={() => setTab('subscription')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium px-1 ${
            tab === 'subscription'
              ? 'text-[#0b6fa8] dark:text-[#7cc9f2]'
              : 'text-[#4b677d] dark:text-[#9dbdd2]'
          }`}
        >
          <CreditCard className="w-5 h-5" />
          <span className="truncate max-w-full">{t(lang, 'Abonnement')}</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('settings')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium px-1 ${
            tab === 'settings'
              ? 'text-[#0b6fa8] dark:text-[#7cc9f2]'
              : 'text-[#4b677d] dark:text-[#9dbdd2]'
          }`}
        >
          <Settings className="w-5 h-5" />
          <span className="truncate max-w-full">{t(lang, 'Paramètres')}</span>
        </button>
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
    </div>
  );
}
