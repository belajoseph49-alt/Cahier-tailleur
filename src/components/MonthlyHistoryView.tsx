import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Coins,
  Scissors,
  ShoppingBag,
  TrendingUp,
  Trophy,
  Users,
} from 'lucide-react';
import {
  computeMonthlyWorkHistory,
  currentMonthKey,
  formatDateDisplay,
  formatDateISO,
  formatMoney,
  isSafeImageDataUrl,
  t,
  type Lang,
  type TailorOrder,
} from '../utils/tailor';

interface MonthlyHistoryViewProps {
  orders: TailorOrder[];
  lang: Lang;
  isEmployee?: boolean;
  clientsCount?: number;
  onOpenOrders?: () => void;
}

const LABELS = {
  fr: {
    title: 'Historique mensuel',
    subtitle:
      'Votre compteur repart automatiquement à 0 F chaque 1er du mois. Les mois précédents restent enregistrés ici.',
    thisMonth: 'Ce mois-ci',
    allTime: 'Total cumulé',
    bestMonth: 'Meilleur mois',
    currentTag: 'Mois en cours',
    orders: 'commandes',
    order: 'commande',
    payments: 'paiements',
    payment: 'paiement',
    empty: 'Aucun encaissement enregistré pour le moment.',
    byMember: 'Répartition par couturier',
    employeeNote: 'Seuls vos propres encaissements sont affichés ici.',
  },
  en: {
    title: 'Monthly history',
    subtitle:
      'Your monthly counter automatically resets to 0 F on the 1st of every month. Previous months stay archived here.',
    thisMonth: 'This month',
    allTime: 'Cumulative total',
    bestMonth: 'Best month',
    currentTag: 'Current month',
    orders: 'orders',
    order: 'order',
    payments: 'payments',
    payment: 'payment',
    empty: 'No payments recorded yet.',
    byMember: 'Breakdown by tailor',
    employeeNote: 'Only your own recorded payments are shown here.',
  },
  ar: {
    title: 'السجل الشهري',
    subtitle:
      'يُعاد عدّاد الشهر تلقائياً إلى 0 F في أول كل شهر، وتبقى الأشهر السابقة محفوظة هنا.',
    thisMonth: 'هذا الشهر',
    allTime: 'الإجمالي الكلي',
    bestMonth: 'أفضل شهر',
    currentTag: 'الشهر الحالي',
    orders: 'طلبات',
    order: 'طلب',
    payments: 'دفعات',
    payment: 'دفعة',
    empty: 'لا توجد مدفوعات مسجّلة حتى الآن.',
    byMember: 'التوزيع حسب الخياط',
    employeeNote: 'تُعرض هنا مبالغك المسجّلة فقط.',
  },
  ff: {
    title: 'Taariindi lewru',
    subtitle:
      'Limooje lewru ina rutta 0 F kala 1ɓo lewru. Lewɓe ɓennuɗi ina mooftaa ɗoo.',
    thisMonth: 'Ndee lewru',
    allTime: 'Kuuɓal fof',
    bestMonth: 'Lewru ɓurdundu',
    currentTag: 'Lewru jooni',
    orders: 'yamirde',
    order: 'yamirde',
    payments: 'yoɓde',
    payment: 'yoɓde',
    empty: 'Alaa yoɓde winnditaande tawo.',
    byMember: 'Senngo kala gollotooɗo',
    employeeNote: 'Golle maa tan ina kollitee ɗoo.',
  },
  wo: {
    title: 'Taarixu weer yi',
    subtitle:
      'Sa limu weer dafay dellu 0 F bésu 1 ci weer bu nekk. Weer yu jàll yi dañu des fii.',
    thisMonth: 'Weer wii',
    allTime: 'Lépp lu ñu dajale',
    bestMonth: 'Weer bu gëna baax',
    currentTag: 'Weer wi nu nekk',
    orders: 'commande yi',
    order: 'commande',
    payments: 'fay yi',
    payment: 'fay',
    empty: 'Amul benn fay bu ñu bind.',
    byMember: 'Séddale ci tayëër bu nekk',
    employeeNote: 'Sa fay yi rekk lañuy wone fii.',
  },
  bas: {
    title: 'Ndiñ i sɔŋ',
    subtitle:
      'Nɔmbɔ i sɔŋ yoŋ i ntémb i 0 F kilo i bisu i hiki sɔŋ. Basɔŋ ba mal ba ntéé ha.',
    thisMonth: 'Sɔŋ ini',
    allTime: 'Mɔmasɔna ma kônde',
    bestMonth: 'Sɔŋ iloŋ',
    currentTag: 'Sɔŋ i leno',
    orders: 'bison',
    order: 'bison',
    payments: 'masaa',
    payment: 'saa',
    empty: 'To saa i ntilga bé.',
    byMember: 'Kéñél i nkoŋ mbót',
    employeeNote: 'Ndok masaa moŋ matama ma yé ha.',
  },
  baf: {
    title: 'Lè’ ngò’ pô',
    subtitle:
      'Kɔ̂nt ngò’ fè’è à 0 F zì’ ncà’ ngò’. Ngò’ pô lɔ’ pà bìn nî.',
    thisMonth: 'Ngò’ nî',
    allTime: 'Cà’ pà’ nzhì',
    bestMonth: 'Ngò’ pà’ mboŋ',
    currentTag: 'Ngò’ wàh',
    orders: 'ndùm pô',
    order: 'ndùm',
    payments: 'mbàh pô',
    payment: 'mbàh',
    empty: 'Kè mbàh sì pà’ wò.',
    byMember: 'Lè’ nà ngwà ndùm',
    employeeNote: 'Mbàh ô ndò’ò lè nî.',
  },
  zh: {
    title: '月度账单历史',
    subtitle: '每月1日统计自动归零，往期月份记录完整保留在此。',
    thisMonth: '本月',
    allTime: '累计总额',
    bestMonth: '最佳月份',
    currentTag: '当前月份',
    orders: '笔订单',
    order: '笔订单',
    payments: '笔收款',
    payment: '笔收款',
    empty: '暂无收款记录。',
    byMember: '按裁缝统计',
    employeeNote: '此处仅显示您本人记录的收款。',
  },
  es: {
    title: 'Historial mensual',
    subtitle:
      'Tu contador se reinicia automáticamente a 0 F el día 1 de cada mes. Los meses anteriores quedan archivados aquí.',
    thisMonth: 'Este mes',
    allTime: 'Total acumulado',
    bestMonth: 'Mejor mes',
    currentTag: 'Mes actual',
    orders: 'pedidos',
    order: 'pedido',
    payments: 'pagos',
    payment: 'pago',
    empty: 'Aún no hay pagos registrados.',
    byMember: 'Desglose por sastre',
    employeeNote: 'Aquí solo se muestran tus propios cobros.',
  },
  de: {
    title: 'Monatsverlauf',
    subtitle:
      'Dein Monatszähler startet am 1. jedes Monats automatisch bei 0 F. Vorherige Monate bleiben hier gespeichert.',
    thisMonth: 'Dieser Monat',
    allTime: 'Gesamtsumme',
    bestMonth: 'Bester Monat',
    currentTag: 'Aktueller Monat',
    orders: 'Aufträge',
    order: 'Auftrag',
    payments: 'Zahlungen',
    payment: 'Zahlung',
    empty: 'Noch keine Zahlungen erfasst.',
    byMember: 'Aufschlüsselung nach Schneider',
    employeeNote: 'Hier werden nur deine eigenen Zahlungen angezeigt.',
  },
  bul: {
    title: 'Mebuk me ngon',
    subtitle: 'Nɔmbɔ wô ô ne 0 F atar ngon ése. Mengon me mvaé me ne ba’ale ha.',
    thisMonth: 'Ngon ji',
    allTime: 'Bese',
    bestMonth: 'Ngon ô ne mvaé',
    currentTag: 'Ngon ya ényiŋ',
    orders: 'mam me ñkôbô',
    order: 'ñkôbô',
    payments: 'myaan',
    payment: 'myaan',
    empty: 'Myaan é ne mvoé.',
    byMember: 'A besél',
    employeeNote: 'Bia yene myaan môé étam.',
  },
  pcm: {
    title: 'Monthly history',
    subtitle: 'Your count go go back to 0 F every 1st of di month. Old months dem dey stay here.',
    thisMonth: 'Dis month',
    allTime: 'All total',
    bestMonth: 'Best month',
    currentTag: 'Dis month',
    orders: 'orders',
    order: 'order',
    payments: 'payments',
    payment: 'payment',
    empty: 'No payment dey yet.',
    byMember: 'By tailor',
    employeeNote: 'Na only your own money dey show here.',
  },
  ewo: {
    title: 'Mebuk me ngon',
    subtitle: 'Nɔmbɔ wô ô ne 0 F atar ngon ése. Mengon me maneya me ne ba’ale ha.',
    thisMonth: 'Ngon ji',
    allTime: 'Bese',
    bestMonth: 'Ngon ô ne mvaé',
    currentTag: 'Ngon ji',
    orders: 'mam me mbót',
    order: 'mbót',
    payments: 'myaan',
    payment: 'myaan',
    empty: 'Myaan é nji be.',
    byMember: 'A besél',
    employeeNote: 'Myaan môé étam.',
  },
  dua: {
    title: 'Ndiñ i sɔŋ',
    subtitle: 'Nɔmbɔ óŋ e ntémb i 0 F búnya bɔ bɔsɔ i sɔŋ. Basɔŋ ba mal ba ntéé ha.',
    thisMonth: 'Sɔŋ ini',
    allTime: 'Bɛ́sɛ',
    bestMonth: 'Sɔŋ iloŋ',
    currentTag: 'Sɔŋ i wɛŋɛ',
    orders: 'bisolé',
    order: 'esolé',
    payments: 'masaa',
    payment: 'saa',
    empty: 'To saa e ntilga bé.',
    byMember: 'I mokóli',
    employeeNote: 'Masaa móŋ matama ma yé ha.',
  },
  bbj: {
    title: 'Lè’ ngò’ pô',
    subtitle: 'Kɔ̂nt ngò’ fè’è à 0 F zì’ ncà’ ngò’. Ngò’ pô lɔ’ pà bìn nî.',
    thisMonth: 'Ngò’ nî',
    allTime: 'Cà’ pà’ nzhì',
    bestMonth: 'Ngò’ pà’ mboŋ',
    currentTag: 'Ngò’ wàh',
    orders: 'ndùm pô',
    order: 'ndùm',
    payments: 'mbàh pô',
    payment: 'mbàh',
    empty: 'Kè mbàh sì pà’ wò.',
    byMember: 'Nà ngwà ndùm',
    employeeNote: 'Mbàh ô ndò’ò lè nî.',
  },
  ha: {
    title: 'Tarihin kowane wata',
    subtitle: 'Ƙididdigar wata tana komawa 0 F a ranar 1 ga kowane wata. Watannin baya suna nan.',
    thisMonth: 'Wannan wata',
    allTime: 'Jimlar duka',
    bestMonth: 'Wata mafi kyau',
    currentTag: 'Watan yanzu',
    orders: 'oda',
    order: 'oda',
    payments: 'biya',
    payment: 'biya',
    empty: 'Babu biyan da aka rubuta tukuna.',
    byMember: 'Rarraba ta tela',
    employeeNote: 'Biyan kuɗin ka kawai aka nuna nan.',
  },
  sw: {
    title: 'Historia ya mwezi',
    subtitle: 'Hesabu yako hurudi 0 F kila tarehe 1 ya mwezi. Miezi iliyopita inabaki hapa.',
    thisMonth: 'Mwezi huu',
    allTime: 'Jumla yote',
    bestMonth: 'Mwezi bora',
    currentTag: 'Mwezi wa sasa',
    orders: 'oda',
    order: 'oda',
    payments: 'malipo',
    payment: 'malipo',
    empty: 'Hakuna malipo yaliyorekodiwa bado.',
    byMember: 'Kwa kila mshonaji',
    employeeNote: 'Malipo yako pekee ndiyo yanaonyeshwa hapa.',
  },
  yo: {
    title: 'Ìtàn oṣooṣù',
    subtitle: 'Ìṣirò oṣù rẹ máa ń padà sí 0 F ní ọjọ́ 1 gbogbo oṣù. Àwọn oṣù tí ó kọjá wà níbí.',
    thisMonth: 'Oṣù yìí',
    allTime: 'Àpapọ̀ gbogbo rẹ̀',
    bestMonth: 'Oṣù tó dára jù',
    currentTag: 'Oṣù lọ́wọ́lọ́wọ́',
    orders: 'àṣẹ',
    order: 'àṣẹ',
    payments: 'ìsanwó',
    payment: 'ìsanwó',
    empty: 'Kò sí ìsanwó tí a kọ sílẹ̀ síbẹ̀.',
    byMember: 'Ìpín fún aránṣọ',
    employeeNote: 'Ìsanwó tirẹ nìkan ló hàn níbí.',
  },
} satisfies Record<Lang, {
  title: string;
  subtitle: string;
  thisMonth: string;
  allTime: string;
  bestMonth: string;
  currentTag: string;
  orders: string;
  order: string;
  payments: string;
  payment: string;
  empty: string;
  byMember: string;
  employeeNote: string;
}>;

export function MonthlyHistoryView({
  orders,
  lang,
  isEmployee = false,
  clientsCount,
  onOpenOrders,
}: MonthlyHistoryViewProps) {
  const L = LABELS[lang] ?? LABELS.fr;
  const currentKey = currentMonthKey();
  const todayISO = formatDateISO(new Date());
  const months = computeMonthlyWorkHistory(orders, lang, currentKey);
  const currentSummary = months.find((m) => m.monthKey === currentKey);
  const thisMonthTotal = currentSummary?.totalCollected ?? 0;
  const cumulativeTotal = months.reduce((sum, m) => sum + Math.max(0, m.totalCollected), 0);
  const bestMonth = months.reduce(
    (best, m) => (m.totalCollected > best.totalCollected ? m : best),
    months[0] ?? {
      monthKey: currentKey,
      label: '-',
      totalCollected: 0,
      ordersCount: 0,
      paymentsCount: 0,
      byCreator: [],
    },
  );
  const peak = Math.max(1, ...months.map((m) => Math.max(0, m.totalCollected)));

  // Derived real dashboard metrics
  const uniqueClients =
    typeof clientsCount === 'number'
      ? clientsCount
      : new Set(orders.map((o) => o.nom.trim().toLowerCase()).filter(Boolean)).size;
  const deliveredCount = orders.filter((o) => o.livre).length;
  const pendingCount = orders.length - deliveredCount;
  const totalBilled = orders.reduce((sum, o) => sum + Math.max(0, o.prix), 0);
  const totalPaid = orders.reduce(
    (sum, o) => sum + Math.max(0, Math.min(o.paye, Math.max(0, o.prix))),
    0,
  );
  const collectedPct =
    totalBilled > 0 ? Math.min(100, Math.round((totalPaid / totalBilled) * 100)) : 0;

  // Chronological bar chart series (up to 6 most recent months)
  const chartMonths = months.slice(0, 6).reverse();
  const chartPeak = Math.max(1, ...chartMonths.map((m) => Math.max(0, m.totalCollected)));
  const prevMonth = chartMonths.length >= 2 ? chartMonths[chartMonths.length - 2] : null;
  const lastMonth = chartMonths.length >= 1 ? chartMonths[chartMonths.length - 1] : null;
  const growthPct =
    prevMonth && lastMonth && prevMonth.totalCollected > 0
      ? Math.round(
          ((lastMonth.totalCollected - prevMonth.totalCollected) / prevMonth.totalCollected) * 100,
        )
      : null;

  // Upcoming undelivered orders
  const upcomingOrders = orders
    .filter((o) => !o.livre)
    .slice()
    .sort((a, b) => (a.date || '9999-99-99').localeCompare(b.date || '9999-99-99'))
    .slice(0, 4);

  const shortMonth = (label: string) => {
    const first = label.trim().split(/\s+/)[0] || label;
    return first.length > 4 ? first.slice(0, 3) + '.' : first;
  };

  return (
    <section className="space-y-6">
      <div className="space-y-1 pb-4 border-b border-[#dfe5e0] dark:border-[#232d28]">
        <h2 className="lg:hidden text-xl sm:text-2xl font-semibold font-display text-[#101613] dark:text-[#f1f4f2]">
          {t(lang, 'Tableau de bord')}
        </h2>
        <p className="text-sm text-[#5b665f] dark:text-[#a9b5ae] leading-relaxed">
          {L.subtitle}
          {isEmployee && (
            <span className="block mt-1 font-medium text-[#101613] dark:text-[#f1f4f2]">
              {L.employeeNote}
            </span>
          )}
        </p>
      </div>

      {/* Screen 3 Inspired 2x2 (mobile) / 4-col (desktop) Saturated Jewel-Tone KPI Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 items-stretch">
        {/* Commandes (Emerald) */}
        <div className="rounded-3xl bg-gradient-to-br from-[#107841] to-[#084c28] border border-[#1f8d53]/40 p-4 sm:p-5 text-white shadow-[0_8px_20px_-12px_rgba(8,76,40,0.65)] flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <span className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <ShoppingBag className="w-5 h-5 text-[#fde68a]" />
            </span>
            <span className="text-xs font-semibold text-white/90 text-end">
              {t(lang, 'Commandes')}
            </span>
          </div>
          <div>
            <p className="font-mono-num text-2xl sm:text-3xl font-bold leading-none ltr-num">
              {orders.length}
            </p>
            <p className="text-[11px] sm:text-xs font-medium text-[#c5f0d4] mt-1.5">
              +{currentSummary?.ordersCount ?? 0} {t(lang, 'ce mois')}
            </p>
          </div>
        </div>

        {/* Clients (Royal Blue) */}
        <div className="rounded-3xl bg-gradient-to-br from-[#1d6ec8] to-[#114a8c] border border-[#3a8be0]/40 p-4 sm:p-5 text-white shadow-[0_8px_20px_-12px_rgba(17,74,140,0.65)] flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <span className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5 text-white" />
            </span>
            <span className="text-xs font-semibold text-white/90 text-end">
              {t(lang, 'Clients')}
            </span>
          </div>
          <div>
            <p className="font-mono-num text-2xl sm:text-3xl font-bold leading-none ltr-num">
              {uniqueClients}
            </p>
            <p className="text-[11px] sm:text-xs font-medium text-[#c7e0ff] mt-1.5">
              {pendingCount > 0
                ? `${pendingCount} ${t(lang, 'En cours').toLowerCase()}`
                : t(lang, 'Livré')}
            </p>
          </div>
        </div>

        {/* Total Encaissé (Warm Amber/Gold) */}
        <div className="rounded-3xl bg-gradient-to-br from-[#e28917] to-[#b55e07] border border-[#f5a43e]/40 p-4 sm:p-5 text-white shadow-[0_8px_20px_-12px_rgba(181,94,7,0.65)] flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <span className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Coins className="w-5 h-5 text-[#fef08a]" />
            </span>
            <span className="text-xs font-semibold text-white/90 text-end leading-tight">
              {t(lang, 'Total Encaissé')}
            </span>
          </div>
          <div>
            <p className="font-mono-num text-lg sm:text-2xl font-bold leading-tight ltr-num truncate">
              {formatMoney(cumulativeTotal > 0 ? cumulativeTotal : totalPaid)}
            </p>
            <p className="text-[11px] sm:text-xs font-medium text-[#ffebc2] mt-1">
              {collectedPct}% {t(lang, 'encaissé')}
            </p>
          </div>
        </div>

        {/* Livraisons (Atelier Plum) */}
        <div className="rounded-3xl bg-gradient-to-br from-[#7e3fb8] to-[#52237c] border border-[#9b5ed4]/40 p-4 sm:p-5 text-white shadow-[0_8px_20px_-12px_rgba(82,35,124,0.65)] flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <span className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5 text-white" />
            </span>
            <span className="text-xs font-semibold text-white/90 text-end">
              {t(lang, 'Livraisons')}
            </span>
          </div>
          <div>
            <p className="font-mono-num text-2xl sm:text-3xl font-bold leading-none ltr-num">
              {deliveredCount}
            </p>
            <p className="text-[11px] sm:text-xs font-medium text-[#e9d5ff] mt-1.5">
              {t(lang, 'En cours')} : {pendingCount}
            </p>
          </div>
        </div>
      </div>

      {/* Screen 3 Inspired Middle Split: Vertical Revenue Chart + Upcoming Deliveries */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Évolution du Chiffre d’Affaires — Vertical Bar Chart */}
        <div className="lg:col-span-7 rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 sm:p-6 shadow-xs flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <TrendingUp className="w-5 h-5 text-[#107841] dark:text-[#36c18b] shrink-0" />
              <h3 className="font-display text-lg font-semibold text-[#101613] dark:text-[#f1f4f2]">
                {t(lang, 'Évolution du Chiffre d’Affaires')}
              </h3>
            </div>
            {growthPct !== null && (
              <span
                className={`text-xs font-mono-num font-bold px-2.5 py-1 rounded-lg ${
                  growthPct >= 0
                    ? 'bg-[#e6f5ec] dark:bg-[#10291b] text-[#0f6e3a] dark:text-[#4ade80]'
                    : 'bg-[#fdeceb] dark:bg-[#361b1a] text-[#b92b27] dark:text-[#f27c75]'
                }`}
              >
                {growthPct >= 0 ? `+${growthPct}%` : `${growthPct}%`}
              </span>
            )}
          </div>

          {chartMonths.length === 0 ? (
            <p className="py-10 text-sm text-[#5b665f] dark:text-[#a9b5ae] text-center">
              {L.empty}
            </p>
          ) : (
            <div className="relative pt-6 pb-2">
              {/* Subtle horizontal gridlines */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-6 bottom-8 flex flex-col justify-between"
              >
                <div className="border-t border-dashed border-[#e4eae6] dark:border-[#232d28]" />
                <div className="border-t border-dashed border-[#e4eae6] dark:border-[#232d28]" />
                <div className="border-t border-[#d8e0da] dark:border-[#2a3630]" />
              </div>

              <div className="relative z-10 h-44 sm:h-48 flex items-end justify-around gap-3 sm:gap-5 px-2">
                {chartMonths.map((m) => {
                  const pct =
                    m.totalCollected > 0
                      ? Math.max(12, Math.round((m.totalCollected / chartPeak) * 100))
                      : 4;
                  const isCurrent = m.monthKey === currentKey;
                  return (
                    <div
                      key={m.monthKey}
                      className="flex-1 max-w-[78px] h-full flex flex-col items-center justify-end gap-1.5"
                    >
                      <span className="text-[10px] sm:text-[11px] font-mono-num font-semibold text-[#4e5953] dark:text-[#a9b5ae] ltr-num whitespace-nowrap">
                        {m.totalCollected >= 1000
                          ? `${Math.round(m.totalCollected / 1000)}k`
                          : m.totalCollected}
                      </span>
                      <div className="w-full flex-1 flex items-end justify-center">
                        <div
                          title={`${m.label} : ${formatMoney(m.totalCollected)}`}
                          className={`w-full max-w-[46px] rounded-t-xl transition-all duration-300 ${
                            isCurrent
                              ? 'bg-gradient-to-t from-[#114a8c] to-[#2684ed]'
                              : 'bg-gradient-to-t from-[#1d65b8] to-[#56a2f5] opacity-80'
                          }`}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span
                        className={`text-xs font-semibold whitespace-nowrap ${
                          isCurrent
                            ? 'text-[#101613] dark:text-white'
                            : 'text-[#6c7770] dark:text-[#89988f]'
                        }`}
                      >
                        {shortMonth(m.label)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-[#e8ede9] dark:border-[#1e2722] flex flex-wrap items-center justify-between gap-2 text-xs text-[#5b665f] dark:text-[#a9b5ae]">
            <span>
              {L.thisMonth} :{' '}
              <strong className="font-mono-num text-[#101613] dark:text-[#f1f4f2] ltr-num">
                {formatMoney(thisMonthTotal)}
              </strong>
            </span>
            <span>
              {L.bestMonth} :{' '}
              <strong className="font-mono-num text-[#0f5c46] dark:text-[#36c18b] ltr-num">
                {formatMoney(Math.max(0, bestMonth.totalCollected))}
              </strong>
            </span>
          </div>
        </div>

        {/* Prochaines Livraisons */}
        <div className="lg:col-span-5 rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] overflow-hidden shadow-xs flex flex-col">
          <div className="px-5 py-4 border-b border-[#e8ede9] dark:border-[#1e2722] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <CalendarClock className="w-5 h-5 text-[#df7214] dark:text-[#f59d4a] shrink-0" />
              <h3 className="font-display text-lg font-semibold text-[#101613] dark:text-[#f1f4f2] truncate">
                {t(lang, 'Prochaines livraisons')}
              </h3>
            </div>
            {onOpenOrders && (
              <button
                type="button"
                onClick={onOpenOrders}
                className="text-xs font-semibold text-[#1d6ec8] dark:text-[#66aaf9] hover:underline inline-flex items-center gap-0.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{t(lang, 'Voir tout')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {upcomingOrders.length === 0 ? (
            <p className="p-8 text-sm text-[#5b665f] dark:text-[#a9b5ae] text-center my-auto">
              {t(lang, 'Aucune livraison en attente pour le moment.')}
            </p>
          ) : (
            <ul className="divide-y divide-[#e8ede9] dark:divide-[#1e2722] flex-1">
              {upcomingOrders.map((order) => {
                const isLate = Boolean(order.date && order.date < todayISO);
                const isToday = Boolean(order.date && order.date === todayISO);
                const hasPhoto = isSafeImageDataUrl(order.photo);
                const statusLabel = isLate
                  ? t(lang, 'En retard')
                  : isToday
                    ? t(lang, 'Aujourd’hui')
                    : order.paye > 0
                      ? t(lang, 'En cours')
                      : t(lang, 'À venir');
                const statusStyle = isLate
                  ? 'bg-[#fdeceb] dark:bg-[#361b1a] text-[#b92b27] dark:text-[#f27c75]'
                  : isToday
                    ? 'bg-[#fef4db] dark:bg-[#332710] text-[#9a630a] dark:text-[#f2c85b]'
                    : order.paye > 0
                      ? 'bg-[#fef4db] dark:bg-[#332710] text-[#9a630a] dark:text-[#f2c85b]'
                      : 'bg-[#e8f1fc] dark:bg-[#132438] text-[#1d6ec8] dark:text-[#74b3fa]';

                return (
                  <li
                    key={order.id}
                    className="px-5 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {hasPhoto ? (
                        <img
                          src={order.photo}
                          alt={order.habit}
                          className="w-11 h-11 rounded-xl object-cover border border-[#dfe5e0] dark:border-[#2a3630] shrink-0"
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="w-11 h-11 rounded-xl bg-[#ebf4f0] dark:bg-[#10241c] flex items-center justify-center text-[#0f5c46] dark:text-[#36c18b] shrink-0"
                        >
                          <Scissors className="w-4 h-4" />
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="text-[11px] font-mono-num font-semibold text-[#5b665f] dark:text-[#98a69e] flex flex-wrap items-center gap-x-2">
                          <span className="text-[#b45309] dark:text-[#fbbf24]">
                            {t(lang, 'Livraison')}{' '}
                            <span className="ltr-num">
                              {order.date ? formatDateDisplay(order.date) : '—'}
                            </span>
                          </span>
                          {order.dateReception && (
                            <span className="text-[#155db0] dark:text-[#74b3fa] font-normal">
                              {t(lang, 'Reçu le')}{' '}
                              <span className="ltr-num">
                                {order.dateReception.split('-').reverse().slice(0, 2).join('/')}
                              </span>
                            </span>
                          )}
                        </p>
                        <p className="text-sm font-semibold text-[#101613] dark:text-[#f1f4f2] truncate">
                          {order.habit}
                        </p>
                        <p className="text-xs text-[#6c7770] dark:text-[#89988f] truncate">
                          {order.nom}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0 ${statusStyle}`}
                    >
                      {statusLabel}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Screen 3 Deep Forest-Emerald Motivational Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0a3c2b] via-[#0e4e38] to-[#0a3c2b] border border-[#1d664a]/60 px-5 py-4 flex items-center justify-center gap-3 text-center shadow-xs">
        <Trophy className="w-6 h-6 text-[#f0c954] shrink-0" />
        <p className="font-display italic text-sm sm:text-base font-medium text-[#f5d77c]">
          {t(lang, 'Un atelier bien organisé, c’est un client satisfait !')}
        </p>
      </div>

      {/* Detailed Month-by-Month Ledger Breakdown */}
      <div className="rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] divide-y divide-[#e8ede9] dark:divide-[#1e2722] overflow-hidden shadow-xs">
        <div className="px-5 sm:px-6 py-4 bg-[#f7f9f7] dark:bg-[#0d1310]">
          <h3 className="font-display text-base sm:text-lg font-semibold text-[#101613] dark:text-[#f1f4f2]">
            {L.title}
          </h3>
        </div>
        {months.length === 0 ? (
          <p className="p-8 text-sm text-[#5b665f] dark:text-[#a9b5ae] text-center">
            {L.empty}
          </p>
        ) : (
          months.map((m) => {
            const isCurrent = m.monthKey === currentKey;
            const barPct =
              m.totalCollected > 0
                ? Math.max(4, Math.round((m.totalCollected / peak) * 100))
                : 0;
            const showCreators = !isEmployee && m.byCreator.length > 1;
            return (
              <div key={m.monthKey} className="p-5 sm:p-6 space-y-3">
                <div className="flex items-baseline justify-between gap-3 flex-wrap">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <h4 className="text-base sm:text-lg font-display font-semibold text-[#101613] dark:text-[#f1f4f2]">
                        {m.label}
                      </h4>
                      {isCurrent && (
                        <span className="text-xs font-semibold text-[#a87e34] dark:text-[#d8b268]">
                          · {L.currentTag}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] flex flex-wrap gap-x-2">
                      <span>
                        {m.ordersCount} {m.ordersCount > 1 ? L.orders : L.order}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {m.paymentsCount} {m.paymentsCount > 1 ? L.payments : L.payment}
                      </span>
                    </p>
                  </div>

                  <p className="text-lg sm:text-xl font-bold font-mono-num text-[#101613] dark:text-[#f1f4f2] ltr-num shrink-0">
                    {formatMoney(m.totalCollected)}
                  </p>
                </div>

                {/* Proportional horizontal bar */}
                <div className="h-2.5 w-full rounded-full bg-[#e6ece7] dark:bg-[#1e2722] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      isCurrent
                        ? 'bg-gradient-to-r from-[#0f5c46] to-[#d8b268] dark:from-[#2fae7c] dark:to-[#f0c954]'
                        : 'bg-[#1d6ec8] dark:bg-[#56a2f5]'
                    }`}
                    style={{ width: `${barPct}%` }}
                  />
                </div>

                {showCreators && (
                  <div className="pt-2.5 border-t border-[#e8ede9] dark:border-[#1e2722] space-y-1.5">
                    <p className="text-xs font-semibold text-[#5b665f] dark:text-[#a9b5ae] flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" />
                      <span>{L.byMember}</span>
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {m.byCreator.map((c) => (
                        <div
                          key={c.name}
                          className="flex items-center justify-between gap-2 text-xs sm:text-sm py-2 px-3 rounded-xl bg-[#f4f6f4] dark:bg-[#0d1310] border border-[#e8ede9] dark:border-[#1e2722]"
                        >
                          <span className="font-medium text-[#101613] dark:text-[#f1f4f2] truncate">
                            {c.name}
                          </span>
                          <span className="font-mono-num font-semibold text-[#a87e34] dark:text-[#d8b268] ltr-num shrink-0">
                            {formatMoney(c.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
