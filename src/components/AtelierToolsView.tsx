import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Minus,
  Package,
  Plus,
  Ruler,
  Scissors,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import {
  buildExpensesCsv,
  buildOrdersCsv,
  computeDailyAtelierAlerts,
  computeMonthlyFinance,
  computeWorkerPayroll,
  estimateFabricLength,
  getActiveCurrency,
  isStockLow,
  resolveOrderStage,
  triggerCsvDownload,
  type AtelierExpense,
  type ExpenseCategory,
  type GarmentSize,
  type GarmentYardageId,
  type OrderMetaMap,
  type StockCategory,
  type StockItem,
  type StockUnit,
  type WorkerAdvance,
} from '../utils/atelierPro';
import { ta, type AtelierKey } from '../utils/i18nAtelier';
import {
  formatDateDisplay,
  formatMoney,
  type Lang,
  type TailorOrder,
} from '../utils/tailor';

type ToolTab = 'agenda' | 'finance' | 'stock' | 'team';

interface AtelierToolsViewProps {
  lang: Lang;
  orders: TailorOrder[];
  metaMap: OrderMetaMap;
  expenses: AtelierExpense[];
  stockItems: StockItem[];
  advances: WorkerAdvance[];
  currentMonthKey: string;
  collectedThisMonth: number;
  todayISO: string;
  tomorrowISO: string;
  onOpenOrderPro: (order: TailorOrder) => void;
  onAddExpense: (item: Omit<AtelierExpense, 'id'>) => void;
  onDeleteExpense: (id: string) => void;
  onAddStock: (item: Omit<StockItem, 'id'>) => void;
  onUpdateStockQty: (id: string, nextQty: number) => void;
  onDeleteStock: (id: string) => void;
  onAddAdvance: (item: Omit<WorkerAdvance, 'id'>) => void;
  onDeleteAdvance: (id: string) => void;
}

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'fil_mercerie',
  'tissu',
  'loyer_elec',
  'salaires',
  'transport',
  'autre',
];

const STOCK_CATEGORIES: StockCategory[] = ['tissu', 'doublure', 'mercerie', 'accessoire'];
const STOCK_UNITS: StockUnit[] = ['m', 'yards', 'pcs', 'bobines'];

const YARDAGE_GARMENT_IDS: GarmentYardageId[] = [
  'grand_boubou',
  'boubou_simple',
  'kaftan',
  'kaba',
  'robe_sirene',
  'robe_evasee',
  'ensemble_pagne',
  'chemise',
  'pantalon',
  'jupe',
  'costume_2',
  'costume_3',
];

const GARMENT_SIZES: GarmentSize[] = ['S', 'M', 'L', 'XL', 'XXL'];

function getLocaleForLang(lang: Lang): string {
  return lang === 'ar'
    ? 'ar'
    : lang === 'en' || lang === 'pcm'
      ? 'en-US'
      : lang === 'es'
        ? 'es-ES'
        : lang === 'de'
          ? 'de-DE'
          : lang === 'zh'
            ? 'zh-CN'
            : 'fr-FR';
}

function getWeekdayLabels(lang: Lang): string[] {
  const locale = getLocaleForLang(lang);
  try {
    const fmt = new Intl.DateTimeFormat(locale, { weekday: 'short' });
    // 2024-01-01 is Monday
    return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(2024, 0, 1 + i)));
  } catch {
    return ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  }
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function getMonthLabel(year: number, monthIdx: number, lang: Lang): string {
  const locale = getLocaleForLang(lang);
  try {
    return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(
      new Date(year, monthIdx, 1),
    );
  } catch {
    return `${year}-${pad2(monthIdx + 1)}`;
  }
}

export function AtelierToolsView({
  lang,
  orders,
  metaMap,
  expenses,
  stockItems,
  advances,
  currentMonthKey,
  collectedThisMonth,
  todayISO,
  tomorrowISO,
  onOpenOrderPro,
  onAddExpense,
  onDeleteExpense,
  onAddStock,
  onUpdateStockQty,
  onDeleteStock,
  onAddAdvance,
  onDeleteAdvance,
}: AtelierToolsViewProps) {
  const [activeTab, setActiveTab] = useState<ToolTab>('agenda');

  // Calendar state
  const [calYear, setCalYear] = useState(() => Number(todayISO.slice(0, 4)) || new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(
    () => (Number(todayISO.slice(5, 7)) || new Date().getMonth() + 1) - 1,
  );
  const [selectedDayISO, setSelectedDayISO] = useState(todayISO);

  // Yardage calculator state
  const [calcGarment, setCalcGarment] = useState<GarmentYardageId>('grand_boubou');
  const [calcSize, setCalcSize] = useState<GarmentSize>('L');
  const [calcWidth, setCalcWidth] = useState<115 | 150>(150);

  // Expense form state
  const [expLabel, setExpLabel] = useState('');
  const [expCat, setExpCat] = useState<ExpenseCategory>('fil_mercerie');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(todayISO);
  const [expNote, setExpNote] = useState('');

  // Stock form state
  const [stockName, setStockName] = useState('');
  const [stockCat, setStockCat] = useState<StockCategory>('tissu');
  const [stockQty, setStockQty] = useState('1');
  const [stockUnit, setStockUnit] = useState<StockUnit>('yards');
  const [stockMin, setStockMin] = useState('2');
  const [stockCost, setStockCost] = useState('0');

  // Worker advance form state
  const [advWorker, setAdvWorker] = useState('');
  const [advAmount, setAdvAmount] = useState('');
  const [advDate, setAdvDate] = useState(todayISO);
  const [advNote, setAdvNote] = useState('');

  const alerts = useMemo(
    () => computeDailyAtelierAlerts(orders, metaMap, stockItems, todayISO, tomorrowISO),
    [orders, metaMap, stockItems, todayISO, tomorrowISO],
  );

  const finance = useMemo(
    () => computeMonthlyFinance(collectedThisMonth, expenses, currentMonthKey),
    [collectedThisMonth, expenses, currentMonthKey],
  );

  const monthExpenses = useMemo(
    () =>
      expenses
        .filter((e) => e.monthKey === currentMonthKey || e.date.startsWith(currentMonthKey))
        .slice()
        .sort((a, b) => b.date.localeCompare(a.date)),
    [expenses, currentMonthKey],
  );

  const payroll = useMemo(
    () => computeWorkerPayroll(orders, metaMap, advances),
    [orders, metaMap, advances],
  );

  const lowStockCount = useMemo(
    () => stockItems.filter(isStockLow).length,
    [stockItems],
  );

  const yardage = useMemo(
    () => estimateFabricLength(calcGarment, calcSize, calcWidth),
    [calcGarment, calcSize, calcWidth],
  );

  // Build monthly calendar grid (Monday-first)
  const calendarData = useMemo(() => {
    const first = new Date(calYear, calMonth, 1);
    const startOffset = (first.getDay() + 6) % 7; // Mon=0..Sun=6
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const eventsByDay = new Map<
      string,
      { deliveries: TailorOrder[]; fittings: TailorOrder[] }
    >();

    for (const o of orders) {
      if (o.date) {
        const cur = eventsByDay.get(o.date) ?? { deliveries: [], fittings: [] };
        cur.deliveries.push(o);
        eventsByDay.set(o.date, cur);
      }
      const fit = metaMap[o.id]?.fittingDate;
      if (fit) {
        const cur = eventsByDay.get(fit) ?? { deliveries: [], fittings: [] };
        cur.fittings.push(o);
        eventsByDay.set(fit, cur);
      }
    }

    const cells: Array<{ iso: string | null; day: number | null }> = [];
    for (let i = 0; i < startOffset; i += 1) cells.push({ iso: null, day: null });
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({
        iso: `${calYear}-${pad2(calMonth + 1)}-${pad2(d)}`,
        day: d,
      });
    }
    return { cells, eventsByDay };
  }, [calYear, calMonth, orders, metaMap]);

  const selectedDayEvents = calendarData.eventsByDay.get(selectedDayISO) ?? {
    deliveries: [],
    fittings: [],
  };

  const shiftMonth = (delta: number) => {
    let m = calMonth + delta;
    let y = calYear;
    if (m < 0) {
      m = 11;
      y -= 1;
    } else if (m > 11) {
      m = 0;
      y += 1;
    }
    setCalYear(y);
    setCalMonth(m);
  };

  const handleSubmitExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.round(Number(expAmount) || 0);
    if (!expLabel.trim() || amt <= 0) return;
    const d = expDate || todayISO;
    onAddExpense({
      label: expLabel.trim(),
      category: expCat,
      amount: amt,
      date: d,
      monthKey: d.slice(0, 7),
      note: expNote.trim() || undefined,
    });
    setExpLabel('');
    setExpAmount('');
    setExpNote('');
  };

  const handleSubmitStock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockName.trim()) return;
    onAddStock({
      name: stockName.trim(),
      category: stockCat,
      qty: Math.max(0, Number(stockQty) || 0),
      unit: stockUnit,
      minAlert: Math.max(0, Number(stockMin) || 0),
      unitCost: Math.max(0, Math.round(Number(stockCost) || 0)),
    });
    setStockName('');
    setStockQty('1');
    setStockCost('0');
  };

  const handleSubmitAdvance = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.round(Number(advAmount) || 0);
    if (!advWorker.trim() || amt <= 0) return;
    onAddAdvance({
      workerName: advWorker.trim(),
      amount: amt,
      date: advDate || todayISO,
      note: advNote.trim() || undefined,
    });
    setAdvWorker('');
    setAdvAmount('');
    setAdvNote('');
  };

  const tabs: Array<{
    id: ToolTab;
    label: string;
    icon: typeof CalendarDays;
    anim: string;
    sound: string;
    badge?: number;
    badgeTone?: 'alert' | 'neutral';
  }> = [
    {
      id: 'agenda',
      label: ta(lang, 'tabAgenda'),
      icon: CalendarDays,
      anim: 'fx-ico-bell',
      sound: 'tap',
      badge: alerts.lateDeliveries + alerts.fittingsSoon || undefined,
      badgeTone: alerts.lateDeliveries > 0 ? 'alert' : 'neutral',
    },
    {
      id: 'finance',
      label: ta(lang, 'tabFinance'),
      icon: Wallet,
      anim: 'fx-ico-wallet',
      sound: 'coin',
    },
    {
      id: 'stock',
      label: ta(lang, 'tabStock'),
      icon: Package,
      anim: 'fx-ico-layers',
      sound: 'pop',
      badge: lowStockCount || undefined,
      badgeTone: 'alert',
    },
    {
      id: 'team',
      label: ta(lang, 'tabTeam'),
      icon: Users,
      anim: 'fx-ico-users',
      sound: 'pop',
      badge: payroll.length || undefined,
      badgeTone: 'neutral',
    },
  ];

  const activeCurrency = getActiveCurrency();

  return (
    <section className="w-full space-y-5">
      {/* Sub-navigation bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
        {tabs.map((tItem) => {
          const Icon = tItem.icon;
          const active = activeTab === tItem.id;
          return (
            <button
              key={tItem.id}
              type="button"
              data-sound={tItem.sound}
              onClick={() => setActiveTab(tItem.id)}
              className={`group fx-btn min-h-[44px] px-4 py-2 rounded-2xl border text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                active
                  ? 'bg-[#0f5c46] border-[#0f5c46] text-white dark:bg-[#d8b268] dark:border-[#d8b268] dark:text-[#0b0f0d] shadow-xs'
                  : 'bg-white dark:bg-[#131916] border-[#dfe5e0] dark:border-[#232d28] text-[#3b4741] dark:text-[#c7d2cb] hover:bg-[#ebf4f0] dark:hover:bg-[#19211d]'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${tItem.anim}`} />
              <span>{tItem.label}</span>
              {tItem.badge !== undefined && (
                <span
                  className={`font-mono-num text-[11px] font-bold px-1.5 py-0.5 rounded-md leading-none ${
                    active
                      ? 'bg-white/20 text-white dark:bg-black/15 dark:text-[#0b0f0d]'
                      : tItem.badgeTone === 'alert'
                        ? 'bg-[#fdf2f2] dark:bg-[#2d1616] text-[#b92b27] dark:text-[#f27c75]'
                        : 'bg-[#ebf4f0] dark:bg-[#10241c] text-[#0f5c46] dark:text-[#36c18b]'
                  }`}
                >
                  {tItem.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ── AGENDA, BRIEFING & FABRIC CALCULATOR ── */}
      {activeTab === 'agenda' && (
        <div className="space-y-5">
          {/* Morning Briefing Strip */}
          <div className="rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base sm:text-lg font-semibold text-[#101613] dark:text-[#f1f4f2] flex items-center gap-2">
                <Scissors className="w-4 h-4 text-[#0f5c46] dark:text-[#d8b268] fx-ico-snip" />
                <span>{ta(lang, 'morningBriefTitle')}</span>
              </h2>
              <span className="text-xs font-mono-num text-[#6c7770] dark:text-[#89988f] ltr-num">
                {formatDateDisplay(todayISO)}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {[
                { label: ta(lang, 'lateAlert'), value: alerts.lateDeliveries, tone: 'danger' },
                { label: ta(lang, 'tomorrowAlert'), value: alerts.tomorrowDeliveries, tone: 'warn' },
                { label: ta(lang, 'fittingsAlert'), value: alerts.fittingsSoon, tone: 'info' },
                { label: ta(lang, 'readyAlert'), value: alerts.readyToPickup, tone: 'ok' },
                { label: ta(lang, 'savAlert'), value: alerts.openAlterations, tone: 'warn' },
                { label: ta(lang, 'lowStockAlert'), value: alerts.lowStockCount, tone: alerts.lowStockCount > 0 ? 'danger' : 'ok' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-[#e8ede9] dark:border-[#202924] bg-[#f7f9f7] dark:bg-[#0d1310] px-3 py-2.5"
                >
                  <p
                    className={`font-mono-num text-xl font-bold leading-tight ltr-num ${
                      stat.value === 0
                        ? 'text-[#6c7770] dark:text-[#7f8d85]'
                        : stat.tone === 'danger'
                          ? 'text-[#b92b27] dark:text-[#f27c75]'
                          : stat.tone === 'warn'
                            ? 'text-[#9e6e1d] dark:text-[#d8b268]'
                            : stat.tone === 'info'
                              ? 'text-[#155db0] dark:text-[#74b3fa]'
                              : 'text-[#0f5c46] dark:text-[#36c18b]'
                    }`}
                  >
                    {stat.value}
                  </p>
                  <p className="text-[11px] font-medium text-[#5b665f] dark:text-[#98a69e] mt-0.5 truncate first-letter:uppercase">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            {/* Monthly Interactive Calendar */}
            <div className="xl:col-span-7 rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-4 sm:p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base sm:text-lg font-semibold text-[#101613] dark:text-[#f1f4f2] capitalize">
                  {getMonthLabel(calYear, calMonth, lang)}
                </h3>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-sound="tap"
                    aria-label={ta(lang, 'prevMonthLabel')}
                    onClick={() => shiftMonth(-1)}
                    className="w-9 h-9 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] flex items-center justify-center hover:bg-[#eff3f0] dark:hover:bg-[#1d2621] cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4 rtl:rotate-180" />
                  </button>
                  <button
                    type="button"
                    data-sound="tap"
                    aria-label={ta(lang, 'nextMonthLabel')}
                    onClick={() => shiftMonth(1)}
                    className="w-9 h-9 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] flex items-center justify-center hover:bg-[#eff3f0] dark:hover:bg-[#1d2621] cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4 rtl:rotate-180" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[#6c7770] dark:text-[#89988f]">
                {getWeekdayLabels(lang).map((w, idx) => (
                  <div key={`${w}-${idx}`} className="py-1 truncate">
                    {w}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {calendarData.cells.map((cell, idx) => {
                  if (!cell.iso) {
                    return <div key={`empty-${idx}`} className="h-11 sm:h-12" />;
                  }
                  const ev = calendarData.eventsByDay.get(cell.iso);
                  const delivCount = ev?.deliveries.length ?? 0;
                  const fitCount = ev?.fittings.length ?? 0;
                  const isToday = cell.iso === todayISO;
                  const isSelected = cell.iso === selectedDayISO;
                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      data-sound="pop"
                      onClick={() => setSelectedDayISO(cell.iso!)}
                      className={`h-11 sm:h-12 rounded-xl border flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-[#0f5c46] border-[#0f5c46] text-white dark:bg-[#d8b268] dark:border-[#d8b268] dark:text-[#0b0f0d] font-bold shadow-xs'
                          : isToday
                            ? 'bg-[#ebf4f0] border-[#8fc8b0] text-[#0f5c46] dark:bg-[#10241c] dark:border-[#2a624a] dark:text-[#36c18b] font-bold'
                            : 'bg-[#f7f9f7] border-transparent text-[#101613] dark:bg-[#0d1310] dark:text-[#e9eeeb] hover:border-[#cfd8d2] dark:hover:border-[#2d3b34]'
                      }`}
                    >
                      <span className="text-xs font-mono-num leading-none">{cell.day}</span>
                      {(delivCount > 0 || fitCount > 0) && (
                        <span className="flex items-center gap-0.5">
                          {delivCount > 0 && (
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isSelected ? 'bg-[#f0c954] dark:bg-[#0b0f0d]' : 'bg-[#d97706]'
                              }`}
                            />
                          )}
                          {fitCount > 0 && (
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isSelected ? 'bg-white dark:bg-[#0f5c46]' : 'bg-[#155db0]'
                              }`}
                            />
                          )}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Selected day agenda list */}
              <div className="pt-3 border-t border-[#e8ede9] dark:border-[#1e2722] space-y-2">
                <p className="text-xs font-bold text-[#4e5953] dark:text-[#a9b5ae] flex items-center justify-between">
                  <span className="font-mono-num ltr-num">{formatDateDisplay(selectedDayISO)}</span>
                  <span className="text-[11px] font-medium text-[#6c7770]">
                    {selectedDayEvents.deliveries.length} {ta(lang, 'deliveriesShort')} · {selectedDayEvents.fittings.length} {ta(lang, 'fittingsAlert')}
                  </span>
                </p>

                {selectedDayEvents.deliveries.length === 0 &&
                selectedDayEvents.fittings.length === 0 ? (
                  <p className="text-xs text-[#6c7770] dark:text-[#89988f] py-2">
                    {ta(lang, 'noDataYet')}
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {selectedDayEvents.deliveries.map((o) => {
                      const stage = resolveOrderStage(metaMap[o.id], o.livre);
                      return (
                        <button
                          key={`d-${o.id}`}
                          type="button"
                          data-sound="snip"
                          onClick={() => onOpenOrderPro(o)}
                          className="w-full rounded-xl border border-[#dfe5e0] dark:border-[#232d28] bg-[#f7f9f7] dark:bg-[#0d1310] px-3 py-2 flex items-center justify-between gap-2 text-start hover:border-[#0f5c46] dark:hover:border-[#d8b268] cursor-pointer transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#101613] dark:text-[#f1f4f2] truncate">
                              {o.habit} · {o.nom}
                            </p>
                            <p className="text-[11px] text-[#5b665f] dark:text-[#98a69e]">
                              {ta(lang, `stage_${stage}` as AtelierKey)}
                              {metaMap[o.id]?.assignedTo ? ` · ${metaMap[o.id].assignedTo}` : ''}
                            </p>
                          </div>
                          <span className="text-[11px] font-semibold text-[#0f5c46] dark:text-[#d8b268] shrink-0">
                            {ta(lang, 'followBtn')}
                          </span>
                        </button>
                      );
                    })}
                    {selectedDayEvents.fittings
                      .filter((f) => !selectedDayEvents.deliveries.some((d) => d.id === f.id))
                      .map((o) => (
                        <button
                          key={`f-${o.id}`}
                          type="button"
                          data-sound="snip"
                          onClick={() => onOpenOrderPro(o)}
                          className="w-full rounded-xl border border-[#c7d9f2] dark:border-[#243c5c] bg-[#f2f7fd] dark:bg-[#0f1b2b] px-3 py-2 flex items-center justify-between gap-2 text-start cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#101613] dark:text-[#f1f4f2] truncate">
                              {o.habit} · {o.nom}
                            </p>
                            <p className="text-[11px] text-[#155db0] dark:text-[#74b3fa]">
                              {ta(lang, 'fittingDate')}
                            </p>
                          </div>
                          <span className="text-[11px] font-semibold text-[#155db0] dark:text-[#74b3fa] shrink-0">
                            {ta(lang, 'followBtn')}
                          </span>
                        </button>
                      ))}
                  </div>
                )}
              </div>
            </div>

            {/* Fabric Yardage Calculator */}
            <div className="xl:col-span-5 rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-4 sm:p-5 shadow-xs space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#f7f1e3] dark:bg-[#262116] border border-[#e3d4b5] dark:border-[#4b3e24] flex items-center justify-center text-[#a87e34] dark:text-[#d8b268] shrink-0">
                  <Ruler className="w-5 h-5 fx-ico-ruler" />
                </div>
                <div>
                  <h3 className="font-display text-base sm:text-lg font-semibold text-[#101613] dark:text-[#f1f4f2]">
                    {ta(lang, 'yardageCalcTitle')}
                  </h3>
                  <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae]">
                    {ta(lang, 'calcSubtitle')}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <label className="block space-y-1 text-xs font-semibold text-[#3b4741] dark:text-[#c7d2cb]">
                  <span>{ta(lang, 'calcModelLabel')}</span>
                  <select
                    value={calcGarment}
                    onChange={(e) => setCalcGarment(e.target.value as GarmentYardageId)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
                  >
                    {YARDAGE_GARMENT_IDS.map((id) => (
                      <option key={id} value={id}>
                        {ta(lang, `garment_${id}` as AtelierKey)}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="space-y-1">
                  <span className="block text-xs font-semibold text-[#3b4741] dark:text-[#c7d2cb]">
                    {ta(lang, 'calcSizeLabel')}
                  </span>
                  <div className="grid grid-cols-5 gap-1.5">
                    {GARMENT_SIZES.map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        data-sound="pop"
                        onClick={() => setCalcSize(sz)}
                        className={`min-h-[38px] rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                          calcSize === sz
                            ? 'bg-[#0f5c46] border-[#0f5c46] text-white dark:bg-[#d8b268] dark:border-[#d8b268] dark:text-[#0b0f0d]'
                            : 'bg-[#f7f9f7] border-[#dfe5e0] text-[#4e5953] dark:bg-[#0d1310] dark:border-[#2a3630] dark:text-[#a9b5ae]'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="block text-xs font-semibold text-[#3b4741] dark:text-[#c7d2cb]">
                    {ta(lang, 'calcWidthLabel')}
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {([115, 150] as const).map((w) => (
                      <button
                        key={w}
                        type="button"
                        data-sound="pop"
                        onClick={() => setCalcWidth(w)}
                        className={`min-h-[38px] rounded-xl border text-xs font-semibold font-mono-num cursor-pointer transition-colors ${
                          calcWidth === w
                            ? 'bg-[#0f5c46] border-[#0f5c46] text-white dark:bg-[#d8b268] dark:border-[#d8b268] dark:text-[#0b0f0d]'
                            : 'bg-[#f7f9f7] border-[#dfe5e0] text-[#4e5953] dark:bg-[#0d1310] dark:border-[#2a3630] dark:text-[#a9b5ae]'
                        }`}
                      >
                        {w} cm
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 pt-2">
                <div className="rounded-2xl bg-[#ebf4f0] dark:bg-[#10241c] border border-[#c5e2d5] dark:border-[#1f4f3c] p-3 text-center">
                  <p className="font-mono-num text-xl font-bold text-[#0f5c46] dark:text-[#36c18b] ltr-num">
                    {yardage.meters} m
                  </p>
                  <p className="text-[11px] font-medium text-[#4e5953] dark:text-[#a9b5ae]">
                    {ta(lang, 'unitMeters')}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#fbf6ea] dark:bg-[#241f14] border border-[#e3d4b5] dark:border-[#4b3e24] p-3 text-center">
                  <p className="font-mono-num text-xl font-bold text-[#8c641c] dark:text-[#d8b268] ltr-num">
                    {yardage.yards} yd
                  </p>
                  <p className="text-[11px] font-medium text-[#4e5953] dark:text-[#a9b5ae]">
                    {ta(lang, 'unitYards')}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#f4f6f4] dark:bg-[#0d1310] border border-[#dfe5e0] dark:border-[#2a3630] p-3 text-center">
                  <p className="font-mono-num text-xl font-bold text-[#101613] dark:text-[#f1f4f2] ltr-num">
                    {yardage.pagnes}
                  </p>
                  <p className="text-[11px] font-medium text-[#4e5953] dark:text-[#a9b5ae]">
                    {yardage.pagnes > 1 ? ta(lang, 'unitPagnes') : ta(lang, 'unitPagne')}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── EXPENSES, NET PROFIT & CSV EXPORTS ── */}
      {activeTab === 'finance' && (
        <div className="space-y-5">
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 shadow-xs">
              <p className="text-xs font-semibold text-[#5b665f] dark:text-[#a9b5ae] flex items-center gap-1.5">
                <Banknote className="w-4 h-4 text-[#0f5c46] dark:text-[#36c18b]" />
                <span>{ta(lang, 'revenueLabel')} ({currentMonthKey})</span>
              </p>
              <p className="font-mono-num text-2xl font-bold text-[#0f5c46] dark:text-[#36c18b] mt-1.5 ltr-num">
                {formatMoney(finance.revenue)}
              </p>
            </div>
            <div className="rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 shadow-xs">
              <p className="text-xs font-semibold text-[#5b665f] dark:text-[#a9b5ae] flex items-center gap-1.5">
                <Wallet className="w-4 h-4 text-[#b92b27] dark:text-[#f27c75]" />
                <span>{ta(lang, 'expensesTotal')} ({currentMonthKey})</span>
              </p>
              <p className="font-mono-num text-2xl font-bold text-[#b92b27] dark:text-[#f27c75] mt-1.5 ltr-num">
                {formatMoney(finance.expenses)}
              </p>
            </div>
            <div className="rounded-3xl border border-[#e3d4b5] dark:border-[#4b3e24] bg-[#fbf6ea] dark:bg-[#241f14] p-5 shadow-xs">
              <p className="text-xs font-semibold text-[#8c641c] dark:text-[#d8b268] flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4" />
                  <span>{ta(lang, 'netProfit')}</span>
                </span>
                <span className="font-mono-num ltr-num">{finance.marginPercent}%</span>
              </p>
              <p
                className={`font-mono-num text-2xl font-bold mt-1.5 ltr-num ${
                  finance.netProfit >= 0
                    ? 'text-[#0a2319] dark:text-[#f5d77c]'
                    : 'text-[#b92b27] dark:text-[#f27c75]'
                }`}
              >
                {formatMoney(finance.netProfit)}
              </p>
            </div>
          </div>

          {/* Export CSV Bar */}
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              data-sound="pop"
              onClick={() => {
                const csv = buildOrdersCsv(orders, metaMap, activeCurrency);
                triggerCsvDownload(`commandes-${todayISO}.csv`, csv);
              }}
              className="group fx-btn min-h-[42px] px-4 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-xs sm:text-sm font-semibold text-[#101613] dark:text-[#f1f4f2] hover:bg-[#ebf4f0] dark:hover:bg-[#19211d] inline-flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#0f5c46] dark:text-[#d8b268]" />
              <span>{ta(lang, 'exportOrdersCsv')}</span>
            </button>
            <button
              type="button"
              data-sound="pop"
              onClick={() => {
                const csv = buildExpensesCsv(expenses, activeCurrency);
                triggerCsvDownload(`depenses-${todayISO}.csv`, csv);
              }}
              className="group fx-btn min-h-[42px] px-4 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-xs sm:text-sm font-semibold text-[#101613] dark:text-[#f1f4f2] hover:bg-[#ebf4f0] dark:hover:bg-[#19211d] inline-flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#a87e34] dark:text-[#d8b268]" />
              <span>{ta(lang, 'exportExpensesCsv')}</span>
            </button>
          </div>

          {/* Add Expense Form + Ledger */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <form
              onSubmit={handleSubmitExpense}
              className="lg:col-span-5 rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 shadow-xs space-y-3"
            >
              <h3 className="font-display text-base font-semibold text-[#101613] dark:text-[#f1f4f2]">
                {ta(lang, 'addExpenseBtn')}
              </h3>
              <input
                type="text"
                required
                value={expLabel}
                onChange={(e) => setExpLabel(e.target.value)}
                placeholder={ta(lang, 'expPlaceholder')}
                className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  aria-label={ta(lang, 'expCategoryLabel')}
                  value={expCat}
                  onChange={(e) => setExpCat(e.target.value as ExpenseCategory)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {ta(lang, `exp_${c}` as AtelierKey)}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  required
                  min="1"
                  step="any"
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  placeholder={ta(lang, 'amountPlaceholder')}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm font-mono-num text-[#101613] dark:text-[#f1f4f2]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm font-mono-num text-[#101613] dark:text-[#f1f4f2]"
                />
                <input
                  type="text"
                  value={expNote}
                  onChange={(e) => setExpNote(e.target.value)}
                  placeholder={ta(lang, 'notePlaceholder')}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
                />
              </div>
              <button
                type="submit"
                data-sound="coin"
                className="fx-sheen fx-btn w-full min-h-[44px] rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] text-white dark:text-[#0b0f0d] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4 relative z-10" />
                <span className="relative z-10">{ta(lang, 'addExpenseBtn')}</span>
              </button>
            </form>

            <div className="lg:col-span-7 rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] overflow-hidden shadow-xs">
              <div className="px-5 py-3.5 border-b border-[#e8ede9] dark:border-[#1e2722] flex items-center justify-between">
                <h3 className="font-display text-base font-semibold text-[#101613] dark:text-[#f1f4f2]">
                  {ta(lang, 'expensesTotal')} ({monthExpenses.length})
                </h3>
                <span className="text-xs font-mono-num text-[#6c7770]">{currentMonthKey}</span>
              </div>
              {monthExpenses.length === 0 ? (
                <p className="p-6 text-sm text-[#6c7770] dark:text-[#89988f] text-center">
                  {ta(lang, 'noDataYet')}
                </p>
              ) : (
                <ul className="divide-y divide-[#e8ede9] dark:divide-[#1e2722]">
                  {monthExpenses.map((ex) => (
                    <li
                      key={ex.id}
                      className="px-5 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#101613] dark:text-[#f1f4f2] truncate">
                          {ex.label}
                        </p>
                        <p className="text-xs text-[#6c7770] dark:text-[#89988f]">
                          {ta(lang, `exp_${ex.category}` as AtelierKey)} ·{' '}
                          <span className="font-mono-num ltr-num">{formatDateDisplay(ex.date)}</span>
                          {ex.note ? ` · ${ex.note}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono-num text-sm font-bold text-[#b92b27] dark:text-[#f27c75] ltr-num">
                          -{formatMoney(ex.amount)}
                        </span>
                        <button
                          type="button"
                          data-sound="delete"
                          aria-label={`${ta(lang, 'deleteLabel')} ${ex.label}`}
                          onClick={() => onDeleteExpense(ex.id)}
                          className="p-1.5 rounded-lg text-[#8c9891] hover:text-[#b92b27] hover:bg-[#fdf2f2] dark:hover:bg-[#2d1616] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── FABRIC & HABERDASHERY STOCK ── */}
      {activeTab === 'stock' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={handleSubmitStock}
            className="lg:col-span-5 rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 shadow-xs space-y-3"
          >
            <h3 className="font-display text-base font-semibold text-[#101613] dark:text-[#f1f4f2]">
              {ta(lang, 'addStockBtn')}
            </h3>
            <input
              type="text"
              required
              value={stockName}
              onChange={(e) => setStockName(e.target.value)}
              placeholder={ta(lang, 'stockPlaceholder')}
              className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <select
                aria-label={ta(lang, 'stockCategoryLabel')}
                value={stockCat}
                onChange={(e) => setStockCat(e.target.value as StockCategory)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
              >
                {STOCK_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {ta(lang, `stockCat_${c}` as AtelierKey)}
                  </option>
                ))}
              </select>
              <select
                aria-label={ta(lang, 'stockUnitLabel')}
                value={stockUnit}
                onChange={(e) => setStockUnit(e.target.value as StockUnit)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
              >
                {STOCK_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <label className="space-y-1 text-[11px] font-semibold text-[#5b665f]">
                <span>{ta(lang, 'qtyLabel')}</span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={stockQty}
                  onChange={(e) => setStockQty(e.target.value)}
                  className="w-full min-h-[40px] px-2.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm font-mono-num text-[#101613] dark:text-[#f1f4f2]"
                />
              </label>
              <label className="space-y-1 text-[11px] font-semibold text-[#5b665f]">
                <span>{ta(lang, 'minAlertLabel')}</span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={stockMin}
                  onChange={(e) => setStockMin(e.target.value)}
                  className="w-full min-h-[40px] px-2.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm font-mono-num text-[#101613] dark:text-[#f1f4f2]"
                />
              </label>
              <label className="space-y-1 text-[11px] font-semibold text-[#5b665f]">
                <span>{ta(lang, 'unitCostLabel')}</span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={stockCost}
                  onChange={(e) => setStockCost(e.target.value)}
                  className="w-full min-h-[40px] px-2.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm font-mono-num text-[#101613] dark:text-[#f1f4f2]"
                />
              </label>
            </div>
            <button
              type="submit"
              data-sound="success"
              className="fx-sheen fx-btn w-full min-h-[44px] rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] text-white dark:text-[#0b0f0d] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4 relative z-10" />
              <span className="relative z-10">{ta(lang, 'addStockBtn')}</span>
            </button>
          </form>

          <div className="lg:col-span-7 rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] overflow-hidden shadow-xs">
            <div className="px-5 py-3.5 border-b border-[#e8ede9] dark:border-[#1e2722] flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-semibold text-[#101613] dark:text-[#f1f4f2]">
                {ta(lang, 'tabStock')} ({stockItems.length})
              </h3>
              {lowStockCount > 0 && (
                <span className="text-xs font-semibold text-[#b92b27] dark:text-[#f27c75] inline-flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {lowStockCount} {ta(lang, 'lowStockAlert')}
                </span>
              )}
            </div>
            {stockItems.length === 0 ? (
              <p className="p-6 text-sm text-[#6c7770] dark:text-[#89988f] text-center">
                {ta(lang, 'noDataYet')}
              </p>
            ) : (
              <ul className="divide-y divide-[#e8ede9] dark:divide-[#1e2722]">
                {stockItems.map((item) => {
                  const low = isStockLow(item);
                  return (
                    <li
                      key={item.id}
                      className="px-5 py-3 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#101613] dark:text-[#f1f4f2] flex items-center gap-1.5">
                          <span className="truncate">{item.name}</span>
                          {low && (
                            <AlertTriangle className="w-3.5 h-3.5 text-[#b92b27] dark:text-[#f27c75] shrink-0" />
                          )}
                        </p>
                        <p className="text-xs text-[#6c7770] dark:text-[#89988f]">
                          {ta(lang, `stockCat_${item.category}` as AtelierKey)}
                          {item.unitCost > 0 ? ` · ${formatMoney(item.unitCost)}/${item.unit}` : ''}
                          {low ? ` · ${ta(lang, 'lowStockAlert')}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          data-sound="tap"
                          aria-label={`${ta(lang, 'decreaseLabel')} ${item.name}`}
                          onClick={() => onUpdateStockQty(item.id, Math.max(0, item.qty - 1))}
                          className="w-8 h-8 rounded-lg border border-[#dfe5e0] dark:border-[#2a3630] flex items-center justify-center hover:bg-[#eff3f0] dark:hover:bg-[#1e2722] cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span
                          className={`min-w-[64px] text-center font-mono-num text-sm font-bold ltr-num ${
                            low
                              ? 'text-[#b92b27] dark:text-[#f27c75]'
                              : 'text-[#0f5c46] dark:text-[#36c18b]'
                          }`}
                        >
                          {item.qty} {item.unit}
                        </span>
                        <button
                          type="button"
                          data-sound="pop"
                          aria-label={`${ta(lang, 'increaseLabel')} ${item.name}`}
                          onClick={() => onUpdateStockQty(item.id, item.qty + 1)}
                          className="w-8 h-8 rounded-lg border border-[#dfe5e0] dark:border-[#2a3630] flex items-center justify-center hover:bg-[#eff3f0] dark:hover:bg-[#1e2722] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          data-sound="delete"
                          aria-label={`${ta(lang, 'deleteLabel')} ${item.name}`}
                          onClick={() => onDeleteStock(item.id)}
                          className="ms-1 p-1.5 rounded-lg text-[#8c9891] hover:text-[#b92b27] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* ── TEAM & PIECE-RATE PAYROLL ── */}
      {activeTab === 'team' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={handleSubmitAdvance}
            className="lg:col-span-5 rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 shadow-xs space-y-3"
          >
            <h3 className="font-display text-base font-semibold text-[#101613] dark:text-[#f1f4f2]">
              {ta(lang, 'addAdvanceBtn')}
            </h3>
            <input
              type="text"
              required
              value={advWorker}
              onChange={(e) => setAdvWorker(e.target.value)}
              placeholder={ta(lang, 'assignedTo')}
              className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                required
                min="1"
                step="any"
                value={advAmount}
                onChange={(e) => setAdvAmount(e.target.value)}
                placeholder={ta(lang, 'amountPlaceholder')}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm font-mono-num text-[#101613] dark:text-[#f1f4f2]"
              />
              <input
                type="date"
                value={advDate}
                onChange={(e) => setAdvDate(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm font-mono-num text-[#101613] dark:text-[#f1f4f2]"
              />
            </div>
            <input
              type="text"
              value={advNote}
              onChange={(e) => setAdvNote(e.target.value)}
              placeholder={ta(lang, 'notePlaceholder')}
              className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
            />
            <button
              type="submit"
              data-sound="coin"
              className="fx-sheen fx-btn w-full min-h-[44px] rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] text-white dark:text-[#0b0f0d] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4 relative z-10" />
              <span className="relative z-10">{ta(lang, 'addAdvanceBtn')}</span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] overflow-hidden shadow-xs">
              <div className="px-5 py-3.5 border-b border-[#e8ede9] dark:border-[#1e2722]">
                <h3 className="font-display text-base font-semibold text-[#101613] dark:text-[#f1f4f2]">
                  {ta(lang, 'tabTeam')} ({payroll.length})
                </h3>
              </div>
              {payroll.length === 0 ? (
                <p className="p-6 text-sm text-[#6c7770] dark:text-[#89988f] text-center">
                  {ta(lang, 'noDataYet')}
                </p>
              ) : (
                <ul className="divide-y divide-[#e8ede9] dark:divide-[#1e2722]">
                  {payroll.map((w) => (
                    <li
                      key={w.workerName}
                      className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#101613] dark:text-[#f1f4f2]">
                          {w.workerName}
                        </p>
                        <p className="text-xs text-[#6c7770] dark:text-[#89988f]">
                          {w.activeOrders} {ta(lang, 'ordersActiveShort')} · {w.doneOrders} {ta(lang, 'ordersDoneShort')} ·{' '}
                          <span className="font-mono-num ltr-num">{formatMoney(w.totalEarned)}</span>
                          {w.totalAdvances > 0
                            ? ` (− ${formatMoney(w.totalAdvances)})`
                            : ''}
                        </p>
                      </div>
                      <div className="text-end shrink-0">
                        <p className="text-[11px] font-medium text-[#6c7770]">
                          {ta(lang, 'balanceDueWorker')}
                        </p>
                        <p className="font-mono-num text-base font-bold text-[#0f5c46] dark:text-[#d8b268] ltr-num">
                          {formatMoney(w.balanceDue)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {advances.length > 0 && (
              <div className="rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] overflow-hidden shadow-xs">
                <div className="px-5 py-3 border-b border-[#e8ede9] dark:border-[#1e2722]">
                  <h4 className="text-xs font-bold text-[#4e5953] dark:text-[#a9b5ae]">
                    {ta(lang, 'advancesTitle')} ({advances.length})
                  </h4>
                </div>
                <ul className="divide-y divide-[#e8ede9] dark:divide-[#1e2722]">
                  {advances
                    .slice()
                    .sort((a, b) => b.date.localeCompare(a.date))
                    .map((a) => (
                      <li
                        key={a.id}
                        className="px-5 py-2.5 flex items-center justify-between gap-2 text-sm"
                      >
                        <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="font-semibold text-[#101613] dark:text-[#f1f4f2]">
                            {a.workerName}
                          </span>
                          <span className="text-xs text-[#6c7770] font-mono-num ltr-num">
                            {formatDateDisplay(a.date)}
                          </span>
                          {a.note && (
                            <span className="text-xs text-[#6c7770]">· {a.note}</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono-num font-bold text-[#8c641c] dark:text-[#d8b268] ltr-num">
                            {formatMoney(a.amount)}
                          </span>
                          <button
                            type="button"
                            data-sound="delete"
                            aria-label={`${ta(lang, 'deleteLabel')} ${a.workerName}`}
                            onClick={() => onDeleteAdvance(a.id)}
                            className="p-1.5 rounded-lg text-[#8c9891] hover:text-[#b92b27] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </li>
                    ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
