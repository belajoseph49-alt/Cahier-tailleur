import type {
  Lang,
  OrderInput,
  PaymentMethodId,
  SubscriptionPlanId,
} from './tailor';

export const SYNC_QUEUE_KEY = 'cahier-sync-queue';

export type SyncQueueItem =
  | {
      id: string;
      type: 'create_order';
      localOrderId: string;
      payload: OrderInput & { livre?: boolean };
      createdAt: number;
    }
  | {
      id: string;
      type: 'update_order';
      orderId: string;
      payload: OrderInput & { livre?: boolean };
      createdAt: number;
    }
  | {
      id: string;
      type: 'add_payment';
      orderId: string;
      amount: number;
      createdAt: number;
    }
  | {
      id: string;
      type: 'toggle_delivered';
      orderId: string;
      livre: boolean;
      createdAt: number;
    }
  | {
      id: string;
      type: 'delete_order';
      orderId: string;
      createdAt: number;
    }
  | {
      id: string;
      type: 'update_settings';
      payload: {
        atelier?: string;
        atelierLogo?: string;
        atelierPhone?: string;
        atelierEmail?: string;
        atelierAddress?: string;
        atelierCountry?: string;
        atelierCity?: string;
        atelierNeighborhood?: string;
        atelierStreet?: string;
        atelierLat?: string;
        atelierLng?: string;
        lang?: Lang;
      };
      createdAt: number;
    }
  | {
      id: string;
      type: 'pay_subscription';
      plan: SubscriptionPlanId;
      method: PaymentMethodId;
      phone: string;
      createdAt: number;
    };

export function readSyncQueue(): SyncQueueItem[] {
  try {
    const raw = localStorage.getItem(SYNC_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SyncQueueItem[]) : [];
  } catch {
    return [];
  }
}

export function writeSyncQueue(items: SyncQueueItem[]): void {
  try {
    localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(items));
  } catch {
    // ignore quota errors
  }
}

export function makeQueueId(): string {
  return `q-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function enqueueSyncItem(item: SyncQueueItem): SyncQueueItem[] {
  const queue = readSyncQueue();
  // Coalesce repeated settings updates so only the latest fields are pushed
  if (item.type === 'update_settings') {
    const prevIdx = queue.findIndex((q) => q.type === 'update_settings');
    if (prevIdx >= 0) {
      const prev = queue[prevIdx] as Extract<SyncQueueItem, { type: 'update_settings' }>;
      const merged: SyncQueueItem = {
        ...prev,
        payload: { ...prev.payload, ...item.payload },
        createdAt: item.createdAt,
      };
      const next = [...queue];
      next[prevIdx] = merged;
      writeSyncQueue(next);
      return next;
    }
  }
  const next = [...queue, item];
  writeSyncQueue(next);
  return next;
}

export function replaceOrderIdInQueue(
  queue: SyncQueueItem[],
  localId: string,
  serverId: string,
): SyncQueueItem[] {
  return queue.map((item) => {
    if ('orderId' in item && item.orderId === localId) {
      return { ...item, orderId: serverId };
    }
    return item;
  });
}

export function isNetworkError(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  if (error instanceof TypeError) return true;
  return false;
}
