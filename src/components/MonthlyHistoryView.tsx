import { CalendarDays, TrendingUp, Users, Wallet } from 'lucide-react';
import {
  computeMonthlyWorkHistory,
  currentMonthKey,
  formatMoney,
  type Lang,
  type TailorOrder,
} from '../utils/tailor';

interface MonthlyHistoryViewProps {
  orders: TailorOrder[];
  lang: Lang;
  isEmployee?: boolean;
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
}: MonthlyHistoryViewProps) {
  const L = LABELS[lang] ?? LABELS.fr;
  const currentKey = currentMonthKey();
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

  return (
    <section className="space-y-5">
      <div className="space-y-1">
        <h2 className="text-xl sm:text-2xl font-bold font-display text-[#0f2d42] dark:text-[#e6f4fc]">
          {L.title}
        </h2>
        <p className="text-sm text-[#4b677d] dark:text-[#9dbdd2] leading-relaxed">
          {L.subtitle}
          {isEmployee && <span className="block mt-1 font-medium">{L.employeeNote}</span>}
        </p>
      </div>

      {/* Top 3 summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl border border-[#b9d9ea] dark:border-[#2f5b77] bg-[#f4fafe] dark:bg-[#10293a] p-4 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#0b6fa8] dark:text-[#7cc9f2]">
            <span>{L.thisMonth}</span>
            <CalendarDays className="w-4 h-4 shrink-0" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold font-mono-num text-[#0f2d42] dark:text-[#e6f4fc] ltr-num">
            {formatMoney(thisMonthTotal)}
          </p>
          {currentSummary && (
            <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2]">
              {currentSummary.label}
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#0f2533] p-4 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#4b677d] dark:text-[#9dbdd2]">
            <span>{L.allTime}</span>
            <Wallet className="w-4 h-4 shrink-0 text-[#067647] dark:text-[#6ce9a6]" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold font-mono-num text-[#0f2d42] dark:text-[#e6f4fc] ltr-num">
            {formatMoney(cumulativeTotal)}
          </p>
          <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2]">
            {months.length} {lang === 'en' ? 'month(s)' : lang === 'ar' ? 'شهر' : 'mois'}
          </p>
        </div>

        <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#0f2533] p-4 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#4b677d] dark:text-[#9dbdd2]">
            <span>{L.bestMonth}</span>
            <TrendingUp className="w-4 h-4 shrink-0 text-[#0b6fa8] dark:text-[#7cc9f2]" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold font-mono-num text-[#0f2d42] dark:text-[#e6f4fc] ltr-num">
            {formatMoney(Math.max(0, bestMonth.totalCollected))}
          </p>
          <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] truncate">
            {bestMonth.totalCollected > 0 ? bestMonth.label : '—'}
          </p>
        </div>
      </div>

      {/* Month-by-month breakdown list */}
      <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#0f2533] divide-y divide-[#e8f1f8] dark:divide-[#1e3a4e] overflow-hidden">
        {months.length === 0 ? (
          <p className="p-6 text-sm text-[#4b677d] dark:text-[#9dbdd2] text-center">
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
              <div key={m.monthKey} className="p-4 sm:p-5 space-y-3">
                <div className="flex items-baseline justify-between gap-3 flex-wrap">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <h3 className="text-base sm:text-lg font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
                        {m.label}
                      </h3>
                      {isCurrent && (
                        <span className="text-xs font-semibold text-[#0b6fa8] dark:text-[#7cc9f2]">
                          · {L.currentTag}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] flex flex-wrap gap-x-2">
                      <span>
                        {m.ordersCount} {m.ordersCount > 1 ? L.orders : L.order}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {m.paymentsCount} {m.paymentsCount > 1 ? L.payments : L.payment}
                      </span>
                    </p>
                  </div>

                  <p className="text-lg sm:text-xl font-bold font-mono-num text-[#0f2d42] dark:text-[#e6f4fc] ltr-num shrink-0">
                    {formatMoney(m.totalCollected)}
                  </p>
                </div>

                {/* Proportional horizontal bar */}
                <div className="h-2.5 w-full rounded-full bg-[#edf4f9] dark:bg-[#193345] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      isCurrent
                        ? 'bg-[#0b6fa8] dark:bg-[#7cc9f2]'
                        : 'bg-[#2a8c67] dark:bg-[#6ce9a6]'
                    }`}
                    style={{ width: `${barPct}%` }}
                  />
                </div>

                {/* Per-employee breakdown when owner has team activity in this month */}
                {showCreators && (
                  <div className="pt-2 border-t border-[#eef4f9] dark:border-[#1c3648] space-y-1.5">
                    <p className="text-xs font-semibold text-[#4b677d] dark:text-[#9dbdd2] flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" />
                      <span>{L.byMember}</span>
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {m.byCreator.map((c) => (
                        <div
                          key={c.name}
                          className="flex items-center justify-between gap-2 text-xs sm:text-sm py-1 px-2.5 rounded-lg bg-[#f6fafd] dark:bg-[#132c3d]"
                        >
                          <span className="font-medium text-[#0f2d42] dark:text-[#e6f4fc] truncate">
                            {c.name}
                          </span>
                          <span className="font-mono-num font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] ltr-num shrink-0">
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
