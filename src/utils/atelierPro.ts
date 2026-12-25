/**
 * Pure domain logic & local persistence for the 5-Agent Atelier Pro Suite:
 * 1. Master Tailor: 7-stage workflow, fitting dates, priority, printable Code-39 barcode labels
 * 2. Haute Couture: fabric specs, supplies owner, voice notes, photo sketch metadata, yardage calculator, measurement history
 * 3. Accountant / Manager: expenses ledger, net profit & margin, payment channel, discounts, quotes, CSV exports, multi-currency
 * 4. Multi-Staff Workshop Lead: order assignment, piece-rate pay, worker advances, post-delivery alterations (SAV)
 * 5. Front Desk / Client Care: client tracking code & WhatsApp summary, stock/haberdashery inventory & alerts, daily morning briefing
 */

export type CurrencyCode =
  | 'XAF'
  | 'XOF'
  | 'EUR'
  | 'USD'
  | 'GBP'
  | 'NGN'
  | 'KES'
  | 'GHS'
  | 'MAD'
  | 'EGP'
  | 'DZD'
  | 'TND'
  | 'CNY'
  | 'CAD'
  | 'CHF';

export interface CurrencyOption {
  code: CurrencyCode;
  symbol: string;
  label: string;
  prefix?: boolean;
  decimals?: boolean;
}

export const CURRENCY_OPTIONS: CurrencyOption[] = [
  { code: 'XAF', symbol: 'F', label: 'FCFA (CEMAC · XAF)' },
  { code: 'XOF', symbol: 'F', label: 'FCFA (UEMOA · XOF)' },
  { code: 'EUR', symbol: '€', label: 'Euro (EUR)' },
  { code: 'USD', symbol: '$', label: 'Dollar US (USD)', prefix: true },
  { code: 'GBP', symbol: '£', label: 'Livre sterling (GBP)', prefix: true },
  { code: 'NGN', symbol: '₦', label: 'Naira (NGN)', prefix: true },
  { code: 'KES', symbol: 'KSh', label: 'Shilling kenyan (KES)', prefix: true },
  { code: 'GHS', symbol: '₵', label: 'Cedi ghanéen (GHS)', prefix: true },
  { code: 'MAD', symbol: 'DH', label: 'Dirham marocain (MAD)' },
  { code: 'EGP', symbol: 'E£', label: 'Livre égyptienne (EGP)', prefix: true },
  { code: 'DZD', symbol: 'DA', label: 'Dinar algérien (DZD)' },
  { code: 'TND', symbol: 'DT', label: 'Dinar tunisien (DT)' },
  { code: 'CNY', symbol: '¥', label: 'Yuan chinois (CNY)', prefix: true },
  { code: 'CAD', symbol: 'CA$', label: 'Dollar canadien (CAD)', prefix: true },
  { code: 'CHF', symbol: 'CHF', label: 'Franc suisse (CHF)' },
];

export const CURRENCY_STORAGE_KEY = 'ct_currency_v1';
export const ORDER_META_STORAGE_KEY = 'ct_order_meta_v1';
export const EXPENSES_STORAGE_KEY = 'ct_expenses_v1';
export const STOCK_STORAGE_KEY = 'ct_stock_v1';
export const WORKER_ADVANCES_STORAGE_KEY = 'ct_worker_advances_v1';
export const MEASUREMENT_HISTORY_STORAGE_KEY = 'ct_measure_history_v1';

const CURRENCY_MAP = new Map<CurrencyCode, CurrencyOption>(
  CURRENCY_OPTIONS.map((opt) => [opt.code, opt]),
);

let cachedCurrency: CurrencyCode | null = null;
const currencySubscribers = new Set<(code: CurrencyCode) => void>();

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function getBrowserStorage(override?: StorageLike | null): StorageLike | null {
  if (override !== undefined) return override;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readCurrency(storage?: StorageLike | null): CurrencyCode {
  const target = getBrowserStorage(storage);
  if (!target) return 'XAF';
  try {
    const raw = target.getItem(CURRENCY_STORAGE_KEY) as CurrencyCode | null;
    if (raw && CURRENCY_MAP.has(raw)) return raw;
  } catch {
    // ignore storage errors
  }
  return 'XAF';
}

export function getActiveCurrency(): CurrencyCode {
  if (cachedCurrency === null) {
    cachedCurrency = readCurrency();
  }
  return cachedCurrency;
}

export function setActiveCurrency(code: CurrencyCode, storage?: StorageLike | null): void {
  const safe = CURRENCY_MAP.has(code) ? code : 'XAF';
  cachedCurrency = safe;
  const target = getBrowserStorage(storage);
  try {
    target?.setItem(CURRENCY_STORAGE_KEY, safe);
  } catch {
    // ignore quota errors
  }
  currencySubscribers.forEach((cb) => cb(safe));
}

export function subscribeCurrency(cb: (code: CurrencyCode) => void): () => void {
  currencySubscribers.add(cb);
  return () => {
    currencySubscribers.delete(cb);
  };
}

export function getCurrencySymbol(code?: CurrencyCode): string {
  const active = code && CURRENCY_MAP.has(code) ? code : getActiveCurrency();
  return (CURRENCY_MAP.get(active) ?? CURRENCY_OPTIONS[0]).symbol;
}

export function formatCurrencyValue(amount: number, code?: CurrencyCode): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const active = code && CURRENCY_MAP.has(code) ? code : getActiveCurrency();
  const opt = CURRENCY_MAP.get(active) ?? CURRENCY_OPTIONS[0];
  const formatted = safe.toLocaleString('fr-FR').replace(/[\u202f\u00a0]/g, ' ');
  return opt.prefix ? `${opt.symbol} ${formatted}` : `${formatted} ${opt.symbol}`;
}

/* ── 7-Stage Atelier Workflow ── */
export type WorkflowStage =
  | 'recu'
  | 'coupe'
  | 'couture'
  | 'essayage'
  | 'retouche'
  | 'pret'
  | 'livre';

export const WORKFLOW_STAGES: WorkflowStage[] = [
  'recu',
  'coupe',
  'couture',
  'essayage',
  'retouche',
  'pret',
  'livre',
];

export type PriorityLevel = 'normal' | 'haute' | 'urgente';
export type SuppliesOwner = 'client' | 'atelier' | 'partage';
export type PaymentChannel =
  | 'especes'
  | 'mtn_momo'
  | 'orange_money'
  | 'virement'
  | 'carte';

export interface AlterationRecord {
  id: string;
  date: string; // YYYY-MM-DD
  note: string;
  cost: number;
  status: 'ouverte' | 'prete' | 'terminee';
}

export interface OrderExtraMeta {
  stage?: WorkflowStage;
  fittingDate?: string; // YYYY-MM-DD
  priority?: PriorityLevel;
  assignedTo?: string;
  workerPay?: number;
  fabricType?: string;
  fabricColor?: string;
  fabricLength?: string;
  suppliesBy?: SuppliesOwner;
  suppliesNote?: string;
  discount?: number;
  isQuote?: boolean;
  paymentChannel?: PaymentChannel;
  voiceNote?: string; // compact data URL (audio/webm or audio/mp4)
  annotatedPhoto?: string; // compact canvas-annotated data URL (image/jpeg)
  alterations?: AlterationRecord[];
  trackingCode?: string;
  updatedAt?: string;
}

export type OrderMetaMap = Record<string, OrderExtraMeta>;

export function generateTrackingCode(orderId: string): string {
  let hash = 0;
  for (let i = 0; i < orderId.length; i += 1) {
    hash = (hash * 31 + orderId.charCodeAt(i)) >>> 0;
  }
  const code = (hash % 1679616).toString(36).toUpperCase().padStart(4, '0');
  return `CT-${code}`;
}

export function resolveOrderStage(
  meta: OrderExtraMeta | undefined,
  delivered: boolean,
): WorkflowStage {
  if (delivered) return 'livre';
  if (meta?.stage && meta.stage !== 'livre' && WORKFLOW_STAGES.includes(meta.stage)) {
    return meta.stage;
  }
  return 'recu';
}

export function getStageProgressPercent(stage: WorkflowStage): number {
  const idx = WORKFLOW_STAGES.indexOf(stage);
  if (idx < 0) return 0;
  return Math.round(((idx + 1) / WORKFLOW_STAGES.length) * 100);
}

export const MAX_AUDIO_DATA_URL_LENGTH = 700_000;
export const MAX_SKETCH_DATA_URL_LENGTH = 380_000;

export function isSafeAudioDataUrl(value: unknown): value is string {
  if (typeof value !== 'string' || !value) return false;
  if (value.length > MAX_AUDIO_DATA_URL_LENGTH) return false;
  return /^data:audio\/(webm|mp4|mpeg|ogg|wav|aac|x-m4a)(?:;[a-zA-Z0-9=.\-]+)*;base64,[A-Za-z0-9+/=]+$/.test(
    value,
  );
}

export function isSafeSketchDataUrl(value: unknown): value is string {
  if (typeof value !== 'string' || !value) return false;
  if (value.length > MAX_SKETCH_DATA_URL_LENGTH) return false;
  return /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value);
}

export interface OrderFinancialBreakdown {
  basePrice: number;
  discount: number;
  savCost: number;
  netTotal: number;
  paid: number;
  baseBalance: number;
  netBalance: number;
  payableNow: number;
  savDueOnly: number;
}

export function computeOrderFinancials(
  basePrice: number,
  paid: number,
  meta?: OrderExtraMeta,
): OrderFinancialBreakdown {
  const safeBase = Math.max(0, Math.round(Number(basePrice) || 0));
  const safePaid = Math.max(0, Math.round(Number(paid) || 0));
  const discount = Math.max(0, Math.round(Number(meta?.discount) || 0));
  const savCost = (meta?.alterations ?? []).reduce(
    (sum, a) => sum + Math.max(0, Math.round(Number(a.cost) || 0)),
    0,
  );
  const netTotal = Math.max(0, safeBase - discount + savCost);
  const baseBalance = Math.max(0, safeBase - safePaid);
  const netBalance = Math.max(0, netTotal - safePaid);
  const payableNow = Math.max(0, Math.min(baseBalance, netBalance));
  const savDueOnly = Math.max(0, netBalance - payableNow);
  return {
    basePrice: safeBase,
    discount,
    savCost,
    netTotal,
    paid: safePaid,
    baseBalance,
    netBalance,
    payableNow,
    savDueOnly,
  };
}

export function computeNetOrderTotal(
  basePrice: number,
  meta?: OrderExtraMeta,
): number {
  return computeOrderFinancials(basePrice, 0, meta).netTotal;
}

export function sanitizeOrderExtraMeta(raw: unknown): OrderExtraMeta {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const src = raw as Record<string, unknown>;
  const out: OrderExtraMeta = { ...(src as OrderExtraMeta) };
  if (out.stage && !WORKFLOW_STAGES.includes(out.stage)) {
    delete out.stage;
  }
  if (out.voiceNote !== undefined && !isSafeAudioDataUrl(out.voiceNote)) {
    delete out.voiceNote;
  }
  if (out.annotatedPhoto !== undefined && !isSafeSketchDataUrl(out.annotatedPhoto)) {
    delete out.annotatedPhoto;
  }
  if (out.discount !== undefined) {
    const d = Number(out.discount);
    out.discount = Number.isFinite(d) && d > 0 ? Math.round(d) : undefined;
  }
  if (out.workerPay !== undefined) {
    const wp = Number(out.workerPay);
    out.workerPay = Number.isFinite(wp) && wp > 0 ? Math.round(wp) : undefined;
  }
  if (Array.isArray(out.alterations)) {
    out.alterations = out.alterations
      .filter((a) => a && typeof a === 'object' && typeof a.note === 'string' && a.note.trim())
      .map((a) => ({
        id: typeof a.id === 'string' && a.id ? a.id : `sav-${Math.random().toString(36).slice(2, 8)}`,
        date: typeof a.date === 'string' ? a.date : '',
        note: String(a.note).trim(),
        cost: Math.max(0, Math.round(Number(a.cost) || 0)),
        status:
          a.status === 'prete' || a.status === 'terminee' ? a.status : ('ouverte' as const),
      }));
  } else if (out.alterations !== undefined) {
    delete out.alterations;
  }
  return out;
}

export function readOrderMetaMap(storage?: StorageLike | null): OrderMetaMap {
  const target = getBrowserStorage(storage);
  if (!target) return {};
  try {
    const raw = target.getItem(ORDER_META_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean: OrderMetaMap = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      clean[k] = sanitizeOrderExtraMeta(v);
    }
    return clean;
  } catch {
    return {};
  }
}

export function writeOrderMetaMap(map: OrderMetaMap, storage?: StorageLike | null): boolean {
  const target = getBrowserStorage(storage);
  if (!target) return false;
  try {
    target.setItem(ORDER_META_STORAGE_KEY, JSON.stringify(map));
    return true;
  } catch {
    return false;
  }
}

/* ── Measurement History per Client ── */
export interface MeasurementSnapshot {
  date: string; // YYYY-MM-DD
  values: Record<string, string>;
  label?: string;
}

export type MeasurementHistoryMap = Record<string, MeasurementSnapshot[]>;

export function readMeasurementHistory(storage?: StorageLike | null): MeasurementHistoryMap {
  const target = getBrowserStorage(storage);
  if (!target) return {};
  try {
    const raw = target.getItem(MEASUREMENT_HISTORY_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as MeasurementHistoryMap)
      : {};
  } catch {
    return {};
  }
}

export function pushMeasurementSnapshot(
  clientKey: string,
  values: Record<string, string>,
  dateISO: string,
  label?: string,
  storage?: StorageLike | null,
): MeasurementHistoryMap {
  const cleanKey = clientKey.trim().toLowerCase();
  const realEntries = Object.entries(values).filter(
    ([k, v]) => !k.startsWith('_') && String(v ?? '').trim().length > 0,
  );
  const map = readMeasurementHistory(storage);
  if (!cleanKey || realEntries.length === 0) return map;

  const cleanValues = Object.fromEntries(realEntries);
  const existing = map[cleanKey] ?? [];
  const latest = existing[0];
  const isIdentical =
    latest &&
    JSON.stringify(latest.values) === JSON.stringify(cleanValues);

  if (isIdentical) return map;

  const next: MeasurementHistoryMap = {
    ...map,
    [cleanKey]: [
      { date: dateISO, values: cleanValues, label },
      ...existing,
    ].slice(0, 12),
  };

  const target = getBrowserStorage(storage);
  try {
    target?.setItem(MEASUREMENT_HISTORY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  return next;
}

/* ── Atelier Expenses & Net Profit ── */
export type ExpenseCategory =
  | 'fil_mercerie'
  | 'tissu'
  | 'loyer_elec'
  | 'salaires'
  | 'transport'
  | 'autre';

export interface AtelierExpense {
  id: string;
  label: string;
  category: ExpenseCategory;
  amount: number;
  date: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  note?: string;
}

export function readExpenses(storage?: StorageLike | null): AtelierExpense[] {
  const target = getBrowserStorage(storage);
  if (!target) return [];
  try {
    const raw = target.getItem(EXPENSES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as AtelierExpense[]) : [];
  } catch {
    return [];
  }
}

export function writeExpenses(list: AtelierExpense[], storage?: StorageLike | null): boolean {
  const target = getBrowserStorage(storage);
  if (!target) return false;
  try {
    target.setItem(EXPENSES_STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

export interface MonthlyFinanceBreakdown {
  monthKey: string;
  revenue: number;
  expenses: number;
  netProfit: number;
  marginPercent: number;
}

export function computeMonthlyFinance(
  revenue: number,
  expensesList: AtelierExpense[],
  monthKey: string,
): MonthlyFinanceBreakdown {
  const safeRev = Math.max(0, Math.round(revenue));
  const totalExp = expensesList
    .filter((e) => e.monthKey === monthKey || e.date.startsWith(monthKey))
    .reduce((sum, e) => sum + Math.max(0, Math.round(Number(e.amount) || 0)), 0);
  const netProfit = safeRev - totalExp;
  const marginPercent = safeRev > 0 ? Math.round((netProfit / safeRev) * 100) : 0;
  return {
    monthKey,
    revenue: safeRev,
    expenses: totalExp,
    netProfit,
    marginPercent,
  };
}

/* ── Fabric & Haberdashery Stock ── */
export type StockCategory = 'tissu' | 'doublure' | 'mercerie' | 'accessoire';
export type StockUnit = 'm' | 'yards' | 'pcs' | 'bobines';

export interface StockItem {
  id: string;
  name: string;
  category: StockCategory;
  qty: number;
  unit: StockUnit;
  minAlert: number;
  unitCost: number;
}

export function readStockItems(storage?: StorageLike | null): StockItem[] {
  const target = getBrowserStorage(storage);
  if (!target) return [];
  try {
    const raw = target.getItem(STOCK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as StockItem[]) : [];
  } catch {
    return [];
  }
}

export function writeStockItems(items: StockItem[], storage?: StorageLike | null): boolean {
  const target = getBrowserStorage(storage);
  if (!target) return false;
  try {
    target.setItem(STOCK_STORAGE_KEY, JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
}

export function isStockLow(item: StockItem): boolean {
  return item.qty <= item.minAlert;
}

/* ── Worker Advances & Piece-Rate Payroll ── */
export interface WorkerAdvance {
  id: string;
  workerName: string;
  amount: number;
  date: string; // YYYY-MM-DD
  note?: string;
}

export function readWorkerAdvances(storage?: StorageLike | null): WorkerAdvance[] {
  const target = getBrowserStorage(storage);
  if (!target) return [];
  try {
    const raw = target.getItem(WORKER_ADVANCES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as WorkerAdvance[]) : [];
  } catch {
    return [];
  }
}

export function writeWorkerAdvances(
  list: WorkerAdvance[],
  storage?: StorageLike | null,
): boolean {
  const target = getBrowserStorage(storage);
  if (!target) return false;
  try {
    target.setItem(WORKER_ADVANCES_STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

export interface WorkerPaySummary {
  workerName: string;
  activeOrders: number;
  doneOrders: number;
  totalEarned: number;
  totalAdvances: number;
  balanceDue: number;
}

export function computeWorkerPayroll(
  orders: Array<{ id: string; livre: boolean }>,
  metaMap: OrderMetaMap,
  advances: WorkerAdvance[],
): WorkerPaySummary[] {
  const byWorker = new Map<string, WorkerPaySummary>();

  const ensure = (name: string): WorkerPaySummary => {
    const key = name.trim().toLowerCase();
    const existing = byWorker.get(key);
    if (existing) return existing;
    const entry: WorkerPaySummary = {
      workerName: name.trim(),
      activeOrders: 0,
      doneOrders: 0,
      totalEarned: 0,
      totalAdvances: 0,
      balanceDue: 0,
    };
    byWorker.set(key, entry);
    return entry;
  };

  for (const order of orders) {
    const meta = metaMap[order.id];
    const worker = meta?.assignedTo?.trim();
    if (!worker) continue;
    const row = ensure(worker);
    const stage = resolveOrderStage(meta, order.livre);
    const isDone = stage === 'pret' || stage === 'livre' || order.livre;
    if (isDone) {
      row.doneOrders += 1;
      row.totalEarned += Math.max(0, Math.round(Number(meta?.workerPay) || 0));
    } else {
      row.activeOrders += 1;
    }
  }

  for (const adv of advances) {
    if (!adv.workerName?.trim()) continue;
    const row = ensure(adv.workerName);
    row.totalAdvances += Math.max(0, Math.round(Number(adv.amount) || 0));
  }

  return Array.from(byWorker.values())
    .map((r) => ({ ...r, balanceDue: Math.max(0, r.totalEarned - r.totalAdvances) }))
    .sort((a, b) => b.totalEarned - a.totalEarned || b.activeOrders - a.activeOrders);
}

/* ── Fabric Yardage Calculator ── */
export type GarmentYardageId =
  | 'grand_boubou'
  | 'boubou_simple'
  | 'kaftan'
  | 'kaba'
  | 'robe_sirene'
  | 'robe_evasee'
  | 'chemise'
  | 'pantalon'
  | 'jupe'
  | 'costume_2'
  | 'costume_3'
  | 'ensemble_pagne';

export type GarmentSize = 'S' | 'M' | 'L' | 'XL' | 'XXL';

const BASE_YARDAGE_M_150: Record<GarmentYardageId, number> = {
  grand_boubou: 5.5,
  boubou_simple: 3.5,
  kaftan: 3.2,
  kaba: 4.5,
  robe_sirene: 3.5,
  robe_evasee: 4.0,
  chemise: 1.7,
  pantalon: 1.5,
  jupe: 1.8,
  costume_2: 3.2,
  costume_3: 4.0,
  ensemble_pagne: 5.0,
};

const SIZE_MULTIPLIER: Record<GarmentSize, number> = {
  S: 0.92,
  M: 1.0,
  L: 1.1,
  XL: 1.22,
  XXL: 1.35,
};

export interface YardageEstimate {
  meters: number;
  yards: number;
  pagnes: number; // standard 6-yard (5.48 m) African wax piece equivalent
}

export function estimateFabricLength(
  garment: GarmentYardageId,
  size: GarmentSize,
  fabricWidthCm: 115 | 150 = 150,
): YardageEstimate {
  const base = BASE_YARDAGE_M_150[garment] ?? 3.0;
  const widthFactor = fabricWidthCm === 115 ? 1.22 : 1.0;
  const rawMeters = base * (SIZE_MULTIPLIER[size] ?? 1) * widthFactor;
  const meters = Math.ceil(rawMeters * 4) / 4; // round up to nearest 0.25 m
  const yards = Math.ceil((meters / 0.9144) * 2) / 2; // round up to nearest 0.5 yd
  const pagnes = Math.max(1, Math.ceil(yards / 6));
  return { meters, yards, pagnes };
}

/* ── Smart Morning Atelier Alerts ── */
export interface DailyAtelierAlerts {
  lateDeliveries: number;
  todayDeliveries: number;
  tomorrowDeliveries: number;
  fittingsSoon: number;
  readyToPickup: number;
  openAlterations: number;
  lowStockCount: number;
}

export function computeDailyAtelierAlerts(
  orders: Array<{ id: string; date: string; livre: boolean }>,
  metaMap: OrderMetaMap,
  stock: StockItem[],
  todayISO: string,
  tomorrowISO: string,
): DailyAtelierAlerts {
  let lateDeliveries = 0;
  let todayDeliveries = 0;
  let tomorrowDeliveries = 0;
  let fittingsSoon = 0;
  let readyToPickup = 0;
  let openAlterations = 0;

  for (const order of orders) {
    const meta = metaMap[order.id];
    const stage = resolveOrderStage(meta, order.livre);

    if (!order.livre) {
      if (stage === 'pret') readyToPickup += 1;
      if (order.date) {
        if (order.date < todayISO) lateDeliveries += 1;
        else if (order.date === todayISO) todayDeliveries += 1;
        else if (order.date === tomorrowISO) tomorrowDeliveries += 1;
      }
    }

    if (
      meta?.fittingDate &&
      !order.livre &&
      (meta.fittingDate === todayISO || meta.fittingDate === tomorrowISO)
    ) {
      fittingsSoon += 1;
    }

    for (const alt of meta?.alterations ?? []) {
      if (alt.status === 'ouverte') openAlterations += 1;
    }
  }

  const lowStockCount = stock.filter(isStockLow).length;

  return {
    lateDeliveries,
    todayDeliveries,
    tomorrowDeliveries,
    fittingsSoon,
    readyToPickup,
    openAlterations,
    lowStockCount,
  };
}

/* ── Real Code-39 SVG Barcode Generator (zero deps, scannable) ── */
const CODE39_MAP: Record<string, string> = {
  '0': 'nnnwwnwnn', '1': 'wnnwnnnnw', '2': 'nnwwnnnnw', '3': 'wnwwnnnnn',
  '4': 'nnnwwnnnw', '5': 'wnnwwnnnn', '6': 'nnwwwnnnn', '7': 'nnnwnnwnw',
  '8': 'wnnwnnwnn', '9': 'nnwwnnwnn', A: 'wnnnnwnnw', B: 'nnwnnwnnw',
  C: 'wnwnnwnnn', D: 'nnnnwwnnw', E: 'wnnnwwnnn', F: 'nnwnwwnnn',
  G: 'nnnnnwwnw', H: 'wnnnnwwnn', I: 'nnwnnwwnn', J: 'nnnnwwwnn',
  K: 'wnnnnnnww', L: 'nnwnnnnww', M: 'wnwnnnnwn', N: 'nnnnwnnww',
  O: 'wnnnwnnwn', P: 'nnwnwnnwn', Q: 'nnnnnnwww', R: 'wnnnnnwwn',
  S: 'nnwnnnwwn', T: 'nnnnwnwwn', U: 'wwnnnnnnw', V: 'nwwnnnnnw',
  W: 'wwwnnnnnn', X: 'nwnnwnnnw', Y: 'wwnnwnnnn', Z: 'nwwnwnnnn',
  '-': 'nwnnnnwnw', '.': 'wwnnnnwnn', ' ': 'nwwnnnwnn', '*': 'nwnnwnwnn',
};

export interface BarcodeBar {
  x: number;
  w: number;
}

export function encodeCode39Bars(raw: string): { bars: BarcodeBar[]; width: number } {
  const cleaned = raw
    .toUpperCase()
    .replace(/[^0-9A-Z\-.\s]/g, '')
    .slice(0, 14) || 'CT0000';
  const full = `*${cleaned}*`;
  const narrow = 2;
  const wide = 5;
  const gap = 2;
  const bars: BarcodeBar[] = [];
  let cursor = 4;

  for (let c = 0; c < full.length; c += 1) {
    const pattern = CODE39_MAP[full[c]] ?? CODE39_MAP['0'];
    for (let i = 0; i < pattern.length; i += 1) {
      const w = pattern[i] === 'w' ? wide : narrow;
      if (i % 2 === 0) {
        bars.push({ x: cursor, w });
      }
      cursor += w;
    }
    cursor += gap;
  }

  return { bars, width: cursor + 4 };
}

/* ── Excel-Compatible CSV Exports (UTF-8 BOM + semicolon + formula-injection safe) ── */
export function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '').replace(/\r?\n/g, ' ');
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[;"\t\r\n,]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildOrdersCsv(
  orders: Array<{
    id: string;
    nom: string;
    tel: string;
    habit: string;
    prix: number;
    paye: number;
    date: string;
    dateReception?: string;
    livre: boolean;
  }>,
  metaMap: OrderMetaMap,
  currency: CurrencyCode,
): string {
  const header = [
    'Code',
    'Client',
    'Telephone',
    'Vetement',
    'Etape',
    'Priorite',
    'Assigne',
    'Tissu',
    'Metrage',
    'Depot',
    'Essayage',
    'Livraison',
    `Prix (${currency})`,
    `Remise (${currency})`,
    `Paye (${currency})`,
    `Reste (${currency})`,
  ];
  const rows = orders.map((o) => {
    const meta = metaMap[o.id];
    const netTotal = computeNetOrderTotal(o.prix, meta);
    const remaining = Math.max(0, netTotal - o.paye);
    return [
      meta?.trackingCode || generateTrackingCode(o.id),
      o.nom,
      o.tel,
      o.habit,
      resolveOrderStage(meta, o.livre),
      meta?.priority || 'normal',
      meta?.assignedTo || '',
      meta?.fabricType || '',
      meta?.fabricLength || '',
      o.dateReception || '',
      meta?.fittingDate || '',
      o.date,
      o.prix,
      meta?.discount || 0,
      o.paye,
      remaining,
    ]
      .map(escapeCsvCell)
      .join(';');
  });
  return `\uFEFF${[header.join(';'), ...rows].join('\n')}`;
}

export function buildExpensesCsv(
  expenses: AtelierExpense[],
  currency: CurrencyCode,
): string {
  const header = ['Date', 'Libelle', 'Categorie', `Montant (${currency})`, 'Note'];
  const rows = expenses.map((e) =>
    [e.date, e.label, e.category, e.amount, e.note || ''].map(escapeCsvCell).join(';'),
  );
  return `\uFEFF${[header.join(';'), ...rows].join('\n')}`;
}

export function triggerCsvDownload(filename: string, csvContent: string): void {
  if (typeof document === 'undefined') return;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ── Cross-Device Cloud Sync & Full Backup Sanitizers ── */
const VALID_EXPENSE_CATEGORIES = new Set<ExpenseCategory>([
  'fil_mercerie',
  'tissu',
  'loyer_elec',
  'salaires',
  'transport',
  'autre',
]);
const VALID_STOCK_CATEGORIES = new Set<StockCategory>([
  'tissu',
  'doublure',
  'mercerie',
  'accessoire',
]);
const VALID_STOCK_UNITS = new Set<StockUnit>(['m', 'yards', 'pcs', 'bobines']);

export interface AtelierProSnapshot {
  currency: CurrencyCode;
  orderMeta: OrderMetaMap;
  expenses: AtelierExpense[];
  stockItems: StockItem[];
  workerAdvances: WorkerAdvance[];
  measurementHistory: MeasurementHistoryMap;
  updatedAt?: string;
}

export function sanitizeCurrencyCode(raw: unknown): CurrencyCode {
  if (typeof raw === 'string' && CURRENCY_MAP.has(raw as CurrencyCode)) {
    return raw as CurrencyCode;
  }
  return 'XAF';
}

export function sanitizeOrderMetaMap(raw: unknown): OrderMetaMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean: OrderMetaMap = {};
  let count = 0;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= 1500) break;
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    clean[String(k).slice(0, 80)] = sanitizeOrderExtraMeta(v);
    count += 1;
  }
  return clean;
}

export function sanitizeExpensesList(raw: unknown): AtelierExpense[] {
  if (!Array.isArray(raw)) return [];
  const out: AtelierExpense[] = [];
  for (const item of raw) {
    if (out.length >= 2000) break;
    if (!item || typeof item !== 'object') continue;
    const e = item as Record<string, unknown>;
    const label = typeof e.label === 'string' ? e.label.trim().slice(0, 160) : '';
    const amount = Math.round(Number(e.amount) || 0);
    if (!label || !Number.isFinite(amount) || amount <= 0) continue;
    const category: ExpenseCategory =
      typeof e.category === 'string' && VALID_EXPENSE_CATEGORIES.has(e.category as ExpenseCategory)
        ? (e.category as ExpenseCategory)
        : 'autre';
    const date =
      typeof e.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date)
        ? e.date
        : new Date().toISOString().slice(0, 10);
    const monthKey =
      typeof e.monthKey === 'string' && /^\d{4}-\d{2}$/.test(e.monthKey)
        ? e.monthKey
        : date.slice(0, 7);
    const id =
      typeof e.id === 'string' && e.id.trim()
        ? e.id.trim().slice(0, 80)
        : `exp-${Date.now()}-${out.length}`;
    const note = typeof e.note === 'string' && e.note.trim() ? e.note.trim().slice(0, 240) : undefined;
    out.push({ id, label, category, amount, date, monthKey, ...(note ? { note } : {}) });
  }
  return out;
}

export function sanitizeStockItemsList(raw: unknown): StockItem[] {
  if (!Array.isArray(raw)) return [];
  const out: StockItem[] = [];
  for (const item of raw) {
    if (out.length >= 1000) break;
    if (!item || typeof item !== 'object') continue;
    const s = item as Record<string, unknown>;
    const name = typeof s.name === 'string' ? s.name.trim().slice(0, 160) : '';
    if (!name) continue;
    const category: StockCategory =
      typeof s.category === 'string' && VALID_STOCK_CATEGORIES.has(s.category as StockCategory)
        ? (s.category as StockCategory)
        : 'tissu';
    const unit: StockUnit =
      typeof s.unit === 'string' && VALID_STOCK_UNITS.has(s.unit as StockUnit)
        ? (s.unit as StockUnit)
        : 'm';
    const qty = Math.max(0, Number(s.qty) || 0);
    const minAlert = Math.max(0, Number(s.minAlert) || 0);
    const unitCost = Math.max(0, Math.round(Number(s.unitCost) || 0));
    const id =
      typeof s.id === 'string' && s.id.trim()
        ? s.id.trim().slice(0, 80)
        : `stk-${Date.now()}-${out.length}`;
    out.push({ id, name, category, qty, unit, minAlert, unitCost });
  }
  return out;
}

export function sanitizeWorkerAdvancesList(raw: unknown): WorkerAdvance[] {
  if (!Array.isArray(raw)) return [];
  const out: WorkerAdvance[] = [];
  for (const item of raw) {
    if (out.length >= 2000) break;
    if (!item || typeof item !== 'object') continue;
    const a = item as Record<string, unknown>;
    const workerName =
      typeof a.workerName === 'string' ? a.workerName.trim().slice(0, 120) : '';
    const amount = Math.round(Number(a.amount) || 0);
    if (!workerName || !Number.isFinite(amount) || amount <= 0) continue;
    const date =
      typeof a.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(a.date)
        ? a.date
        : new Date().toISOString().slice(0, 10);
    const id =
      typeof a.id === 'string' && a.id.trim()
        ? a.id.trim().slice(0, 80)
        : `adv-${Date.now()}-${out.length}`;
    const note = typeof a.note === 'string' && a.note.trim() ? a.note.trim().slice(0, 240) : undefined;
    out.push({ id, workerName, amount, date, ...(note ? { note } : {}) });
  }
  return out;
}

export function sanitizeMeasurementHistoryMap(raw: unknown): MeasurementHistoryMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean: MeasurementHistoryMap = {};
  let keysCount = 0;
  for (const [key, list] of Object.entries(raw as Record<string, unknown>)) {
    if (keysCount >= 1000) break;
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    if (!Array.isArray(list)) continue;
    const snaps: MeasurementSnapshot[] = [];
    for (const entry of list.slice(0, 12)) {
      if (!entry || typeof entry !== 'object') continue;
      const e = entry as Record<string, unknown>;
      const date = typeof e.date === 'string' ? e.date.slice(0, 20) : '';
      if (!e.values || typeof e.values !== 'object' || Array.isArray(e.values)) continue;
      const values: Record<string, string> = {};
      for (const [mk, mv] of Object.entries(e.values as Record<string, unknown>)) {
        if (mk === '__proto__' || mk === 'constructor' || mk === 'prototype') continue;
        values[String(mk).slice(0, 60)] = String(mv ?? '').slice(0, 40);
      }
      const label = typeof e.label === 'string' ? e.label.slice(0, 120) : undefined;
      snaps.push({ date, values, ...(label ? { label } : {}) });
    }
    if (snaps.length > 0) {
      clean[String(key).slice(0, 160)] = snaps;
      keysCount += 1;
    }
  }
  return clean;
}

export function sanitizeAtelierProSnapshot(raw: unknown): AtelierProSnapshot {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {};
  return {
    currency: sanitizeCurrencyCode(src.currency),
    orderMeta: sanitizeOrderMetaMap(src.orderMeta),
    expenses: sanitizeExpensesList(src.expenses),
    stockItems: sanitizeStockItemsList(src.stockItems),
    workerAdvances: sanitizeWorkerAdvancesList(src.workerAdvances),
    measurementHistory: sanitizeMeasurementHistoryMap(src.measurementHistory),
    ...(typeof src.updatedAt === 'string' ? { updatedAt: src.updatedAt } : {}),
  };
}

export function writeMeasurementHistory(
  map: MeasurementHistoryMap,
  storage?: StorageLike | null,
): boolean {
  const target = getBrowserStorage(storage);
  if (!target) return false;
  try {
    target.setItem(MEASUREMENT_HISTORY_STORAGE_KEY, JSON.stringify(map));
    return true;
  } catch {
    return false;
  }
}

export function hasAnyAtelierProData(snap: AtelierProSnapshot): boolean {
  return (
    Object.keys(snap.orderMeta).length > 0 ||
    snap.expenses.length > 0 ||
    snap.stockItems.length > 0 ||
    snap.workerAdvances.length > 0 ||
    Object.keys(snap.measurementHistory).length > 0 ||
    snap.currency !== 'XAF'
  );
}

export function triggerJsonDownload(filename: string, data: unknown): void {
  if (typeof document === 'undefined') return;
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

