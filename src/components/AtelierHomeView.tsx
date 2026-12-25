import {
  ArrowRight,
  CalendarClock,
  ChevronRight,
  Coins,
  CreditCard,
  Layers,
  Ruler,
  Scissors,
  Settings,
  ShoppingBag,
  Trophy,
  Users,
  Wallet,
} from 'lucide-react';
import atelierProHomeHero from '../assets/images/atelier_pro_home_hero_1798176491051.jpg';
import {
  computeSummary,
  formatDateDisplay,
  formatMoney,
  isSafeImageDataUrl,
  t,
  type Lang,
  type TailorOrder,
} from '../utils/tailor';
import { tf } from '../utils/i18nFeatures';
import { ta } from '../utils/i18nAtelier';
import {
  computeOrderFinancials,
  type DailyAtelierAlerts,
  type OrderMetaMap,
} from '../utils/atelierPro';

type AtelierSummary = ReturnType<typeof computeSummary>;

interface AtelierHomeViewProps {
  brandTitle: string;
  lang: Lang;
  orders: TailorOrder[];
  summary: AtelierSummary;
  clientsCount: number;
  lotsCount: number;
  collectedThisMonth: number;
  todayISO: string;
  isEmployee?: boolean;
  alerts?: DailyAtelierAlerts;
  metaMap?: OrderMetaMap;
  onOpenAtelier?: () => void;
  onNewOrder: () => void;
  onOpenOrders: (presetFilter?: 'all' | 'unpaid' | 'late' | 'today') => void;
  onOpenClients: () => void;
  onOpenHistory: () => void;
  onOpenLots: () => void;
  onOpenSettings: () => void;
  onOpenSubscription: () => void;
}

export function AtelierHomeView({
  brandTitle,
  lang,
  orders,
  summary,
  clientsCount,
  lotsCount,
  collectedThisMonth,
  todayISO,
  isEmployee = false,
  alerts,
  metaMap,
  onOpenAtelier,
  onNewOrder,
  onOpenOrders,
  onOpenClients,
  onOpenHistory,
  onOpenLots,
  onOpenSettings,
  onOpenSubscription,
}: AtelierHomeViewProps) {
  const L = {
    subtitle: t(lang, 'Cahier du tailleur'),
    tagline: t(lang, 'Créez · Gérez · Réussissez'),
    cashToCollect: t(lang, 'Argent à encaisser'),
    newOrder: t(lang, 'Nouvelle commande'),
    myClients: t(lang, 'Mes Clients'),
    measurements: t(lang, 'Mesures & Tailles'),
    payments: t(lang, 'Paiements & Finances'),
    calendar: t(lang, 'Calendrier de Livraison'),
    lots: t(lang, 'Lots de groupe'),
    settings: t(lang, 'Paramètres'),
    subscription: t(lang, 'Abonnement'),
    ordersShortcut: t(lang, 'Mes Commandes'),
    upcomingTitle: t(lang, 'Prochaines livraisons'),
    seeAll: t(lang, 'Voir tout'),
    late: t(lang, 'En retard'),
    today: t(lang, 'Aujourd’hui'),
    inProgress: t(lang, 'En cours'),
    upcoming: t(lang, 'À venir'),
    noUpcoming: t(lang, 'Aucune livraison en attente pour le moment.'),
    motto: t(lang, 'Votre atelier, notre priorité !'),
  };

  const upcomingOrders = orders
    .filter((o) => !o.livre)
    .slice()
    .sort((a, b) => (a.date || '9999-99-99').localeCompare(b.date || '9999-99-99'))
    .slice(0, 4);

  const tiles = [
    {
      id: 'new-order',
      label: L.newOrder,
      meta: undefined as string | undefined,
      icon: ShoppingBag,
      iconAnim: 'fx-ico-bag',
      sound: 'primary',
      iconColor: 'text-[#fce79f]',
      gradient: 'from-[#107841] to-[#084c28]',
      border: 'border-[#1d8e52]/40',
      onClick: onNewOrder,
    },
    {
      id: 'clients',
      label: L.myClients,
      meta: clientsCount > 0 ? String(clientsCount) : undefined,
      icon: Users,
      iconAnim: 'fx-ico-users',
      sound: 'pop',
      iconColor: 'text-white',
      gradient: 'from-[#1d6ec8] to-[#114a8c]',
      border: 'border-[#3385de]/40',
      onClick: onOpenClients,
    },
    {
      id: 'measurements',
      label: L.measurements,
      meta: undefined,
      icon: Ruler,
      iconAnim: 'fx-ico-ruler',
      sound: 'snip',
      iconColor: 'text-[#fde68a]',
      gradient: 'from-[#7e3fb8] to-[#52237c]',
      border: 'border-[#9655d0]/40',
      onClick: onOpenClients,
    },
    {
      id: 'payments',
      label: L.payments,
      meta: collectedThisMonth > 0 ? formatMoney(collectedThisMonth) : undefined,
      icon: Wallet,
      iconAnim: 'fx-ico-wallet',
      sound: 'coin',
      iconColor: 'text-[#fef08a]',
      gradient: 'from-[#28912a] to-[#145e17]',
      border: 'border-[#3ea840]/40',
      onClick: onOpenHistory,
    },
    {
      id: 'calendar',
      label: L.calendar,
      meta:
        summary.lateCount > 0
          ? `${summary.lateCount} ${L.late.toLowerCase()}`
          : summary.todayCount > 0
            ? `${summary.todayCount} ${L.today.toLowerCase()}`
            : undefined,
      icon: CalendarClock,
      iconAnim: summary.lateCount > 0 ? 'fx-ico-bell fx-ico-urgent' : 'fx-ico-bell',
      sound: 'tap',
      iconColor: 'text-white',
      gradient: 'from-[#e57816] to-[#b54e05]',
      border: 'border-[#f3933b]/40',
      onClick: () =>
        onOpenOrders(summary.lateCount > 0 ? 'late' : summary.todayCount > 0 ? 'today' : 'all'),
    },
    {
      id: 'lots',
      label: L.lots,
      meta: lotsCount > 0 ? String(lotsCount) : undefined,
      icon: Layers,
      iconAnim: 'fx-ico-layers',
      sound: 'pop',
      iconColor: 'text-[#f8d775]',
      gradient: 'from-[#164a94] to-[#0d2e61]',
      border: 'border-[#2762b5]/40',
      onClick: onOpenLots,
    },
    ...(isEmployee
      ? [
          {
            id: 'orders-shortcut',
            label: L.ordersShortcut,
            meta: summary.totalCount > 0 ? String(summary.totalCount) : undefined,
            icon: Scissors,
            iconAnim: 'fx-ico-snip',
            sound: 'snip',
            iconColor: 'text-[#f8d775]',
            gradient: 'from-[#374850] to-[#212c32]',
            border: 'border-[#4d616b]/40',
            onClick: () => onOpenOrders('all'),
          },
          {
            id: 'unpaid-shortcut',
            label: L.cashToCollect,
            meta: summary.totalDue > 0 ? formatMoney(summary.totalDue) : undefined,
            icon: Coins,
            iconAnim: 'fx-ico-coin',
            sound: 'coin',
            iconColor: 'text-[#fde68a]',
            gradient: 'from-[#117a7d] to-[#094e50]',
            border: 'border-[#1f9397]/40',
            onClick: () => onOpenOrders('unpaid'),
          },
        ]
      : [
          {
            id: 'settings',
            label: L.settings,
            meta: undefined,
            icon: Settings,
            iconAnim: 'fx-ico-gear',
            sound: 'toggle',
            iconColor: 'text-white',
            gradient: 'from-[#384952] to-[#222f35]',
            border: 'border-[#50646e]/40',
            onClick: onOpenSettings,
          },
          {
            id: 'subscription',
            label: L.subscription,
            meta: undefined,
            icon: CreditCard,
            iconAnim: 'fx-ico-card',
            sound: 'coin',
            iconColor: 'text-[#fde68a]',
            gradient: 'from-[#12797c] to-[#0a4f52]',
            border: 'border-[#209599]/40',
            onClick: onOpenSubscription,
          },
        ]),
  ];

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Screen 1 Inspired Atelier Hero Banner with Overlaid Gold Cash Banner */}
      <section className="relative rounded-3xl overflow-hidden bg-[#082c1f] border border-[#124833] shadow-[0_10px_30px_-14px_rgba(8,44,31,0.55)]">
        {/* Background Editorial Studio Photography */}
        <img
          src={atelierProHomeHero}
          alt=""
          aria-hidden="true"
          decoding="async"
          fetchPriority="high"
          className="absolute inset-0 w-full h-full object-cover object-right opacity-90"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r rtl:bg-gradient-to-l from-[#07261b]/95 via-[#093223]/78 to-[#07261b]/25"
        />

        <div className="relative z-10 px-5 sm:px-8 pt-7 sm:pt-10 pb-5 sm:pb-7 flex flex-col gap-6 sm:gap-8">
          {/* Brand Emblem + Headline */}
          <div className="flex flex-col items-start gap-2.5 max-w-xl">
            <span
              aria-hidden="true"
              className="group w-12 h-12 rounded-2xl bg-[#f0c954]/15 border border-[#f0c954]/35 backdrop-blur-xs flex items-center justify-center text-[#f3cf65] shadow-sm transition-transform hover:scale-105"
            >
              <svg
                viewBox="0 0 24 24"
                className="w-7 h-7 fx-ico-machine"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 17h14" />
                <path d="M7 17v-3a2 2 0 0 1 2-2h5V7a2 2 0 0 1 2-2h2v5" />
                <circle cx="17" cy="9" r="1.2" fill="currentColor" />
                <path d="M9 12V9a1 1 0 0 0-1-1H6" />
                <path d="M8 12v3" />
                <path d="M18 17v2H6v-2" />
              </svg>
            </span>

            <div className="space-y-1">
              <h2 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-white leading-[1.08]">
                {brandTitle}
              </h2>
              <p className="font-display italic text-lg sm:text-xl font-medium text-[#f2cb57]">
                {L.subtitle}
              </p>
              <p className="text-xs sm:text-sm font-medium text-[#d4e3db] tracking-wide">
                {L.tagline}
              </p>
            </div>
          </div>

          {/* Signature Champagne-Gold "Argent à encaisser" CTA Bar */}
          <button
            type="button"
            data-sound="coin"
            onClick={() => onOpenOrders('unpaid')}
            className="group fx-sheen fx-btn w-full max-w-2xl rounded-2xl bg-gradient-to-r from-[#fae498] via-[#edc355] to-[#dba32c] hover:from-[#fcefad] hover:to-[#e5ad33] border border-[#f8eaaf]/70 px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-start shadow-[0_6px_20px_-8px_rgba(0,0,0,0.45)] hover:shadow-[0_12px_26px_-10px_rgba(219,163,44,0.65)] hover:-translate-y-0.5 transition-all cursor-pointer"
          >
            <div className="relative z-10 flex items-center gap-3.5 sm:gap-4 min-w-0">
              <span
                aria-hidden="true"
                className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-[#0b2f22]/12 flex items-center justify-center text-[#0b2f22] shrink-0"
              >
                <Coins className="w-6 h-6 sm:w-7 sm:h-7 fx-ico-coin" />
              </span>
              <div className="min-w-0">
                <span className="block text-xs sm:text-sm font-semibold text-[#18382b]">
                  {L.cashToCollect}
                </span>
                <span className="block font-mono-num text-2xl sm:text-3xl font-bold text-[#0a2319] leading-tight ltr-num truncate">
                  {formatMoney(summary.totalDue)}
                </span>
              </div>
            </div>
            <ChevronRight className="relative z-10 w-6 h-6 text-[#0b2f22] shrink-0 transition-transform duration-200 group-hover:translate-x-1.5 rtl:group-hover:-translate-x-1.5 rtl:rotate-180" />
          </button>
        </div>
      </section>

      {/* Compact Daily Morning Briefing Strip */}
      {alerts && onOpenAtelier && (() => {
        const parts: string[] = [];
        if (alerts.lateDeliveries > 0) parts.push(`${ta(lang, 'lateAlert')} : ${alerts.lateDeliveries}`);
        if (alerts.tomorrowDeliveries > 0) parts.push(`${ta(lang, 'tomorrowAlert')} : ${alerts.tomorrowDeliveries}`);
        if (alerts.fittingsSoon > 0) parts.push(`${ta(lang, 'fittingsAlert')} : ${alerts.fittingsSoon}`);
        if (alerts.readyToPickup > 0) parts.push(`${ta(lang, 'readyAlert')} : ${alerts.readyToPickup}`);
        if (alerts.openAlterations > 0) parts.push(`${ta(lang, 'savAlert')} : ${alerts.openAlterations}`);
        if (alerts.lowStockCount > 0) parts.push(`${ta(lang, 'lowStockAlert')} : ${alerts.lowStockCount}`);
        return (
          <button
            type="button"
            data-sound="snip"
            onClick={onOpenAtelier}
            className="group fx-btn w-full rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] hover:border-[#0f5c46]/45 dark:hover:border-[#d8b268]/45 px-4 py-3 flex items-center justify-between gap-3 text-start shadow-xs transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Scissors className="w-4 h-4 text-[#0f5c46] dark:text-[#d8b268] shrink-0 fx-ico-snip" />
              <div className="min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="text-xs font-bold text-[#101613] dark:text-[#f1f4f2] whitespace-nowrap">
                  {ta(lang, 'morningBriefTitle')}
                </span>
                <span className="text-xs text-[#5b665f] dark:text-[#98a69e] truncate">
                  {parts.length > 0 ? parts.join(' · ') : ta(lang, 'navAtelier')}
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#6c7770] dark:text-[#98a69e] shrink-0 transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5 rtl:rotate-180" />
          </button>
        );
      })()}

      {/* Color-Coded Jewel-Tone Quick-Action Grid (2x4 mobile, 4x2 desktop) */}
      <section aria-label={tf(lang, 'quickAccessAria')}>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {tiles.map((tile, idx) => {
            const Icon = tile.icon;
            return (
              <button
                key={tile.id}
                type="button"
                data-sound={tile.sound}
                onClick={tile.onClick}
                style={{ animationDelay: `${idx * 48}ms` }}
                className={`group fx-sheen fx-btn fx-tile-enter relative rounded-2xl sm:rounded-3xl bg-gradient-to-br ${tile.gradient} border ${tile.border} px-4 py-5 sm:py-6 flex flex-col items-center justify-center text-center gap-2 text-white shadow-[0_6px_16px_-10px_rgba(0,0,0,0.45)] hover:brightness-110 hover:-translate-y-1 hover:shadow-[0_14px_26px_-12px_rgba(0,0,0,0.5)] cursor-pointer min-h-[118px] sm:min-h-[132px]`}
              >
                <Icon
                  className={`relative z-10 w-8 h-8 sm:w-9 sm:h-9 ${tile.iconColor} ${tile.iconAnim} drop-shadow-xs fx-ico-sheen-hover`}
                />
                <span className="relative z-10 text-[13.5px] sm:text-[15px] font-bold leading-snug tracking-tight max-w-[14ch]">
                  {tile.label}
                </span>
                {tile.meta && (
                  <span className="relative z-10 text-[11px] font-mono-num font-semibold text-white/85 ltr-num leading-none">
                    {tile.meta}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Compact Live Upcoming Deliveries Strip */}
      <section className="rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] overflow-hidden shadow-xs">
        <div className="px-5 sm:px-6 py-4 border-b border-[#e8ede9] dark:border-[#1e2722] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CalendarClock
              className={`w-5 h-5 text-[#df7214] dark:text-[#f59d4a] shrink-0 ${
                summary.lateCount > 0 ? 'fx-ico-urgent' : ''
              }`}
            />
            <h3 className="font-display text-lg font-semibold text-[#101613] dark:text-[#f1f4f2]">
              {L.upcomingTitle}
            </h3>
          </div>
          <button
            type="button"
            data-sound="tap"
            onClick={() => onOpenOrders('all')}
            className="group text-xs sm:text-sm font-semibold text-[#1b65b8] dark:text-[#66aaf9] hover:underline inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <span>{L.seeAll}</span>
            <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1 rtl:group-hover:-translate-x-1 rtl:rotate-180" />
          </button>
        </div>

        {upcomingOrders.length === 0 ? (
          <p className="p-6 text-sm text-[#5b665f] dark:text-[#a9b5ae] text-center">
            {L.noUpcoming}
          </p>
        ) : (
          <ul className="divide-y divide-[#e8ede9] dark:divide-[#1e2722]">
            {upcomingOrders.map((order) => {
              const isLate = Boolean(order.date && order.date < todayISO);
              const isToday = Boolean(order.date && order.date === todayISO);
              const hasPhoto = isSafeImageDataUrl(order.photo);
              const statusLabel = isLate
                ? L.late
                : isToday
                  ? L.today
                  : order.paye > 0
                    ? L.inProgress
                    : L.upcoming;
              const statusClass = isLate
                ? 'bg-[#fdeceb] dark:bg-[#361b1a] text-[#b92b27] dark:text-[#f27c75]'
                : isToday
                  ? 'bg-[#fef4db] dark:bg-[#332710] text-[#9a630a] dark:text-[#f2c85b]'
                  : order.paye > 0
                    ? 'bg-[#e8f1fc] dark:bg-[#132438] text-[#1b65b8] dark:text-[#74b3fa]'
                    : 'bg-[#ebf4f0] dark:bg-[#10241c] text-[#0f5c46] dark:text-[#4dd09a]';

              return (
                <li key={order.id}>
                  <button
                    type="button"
                    onClick={() => onOpenOrders('all')}
                    className="w-full px-5 sm:px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-[#f7f9f7] dark:hover:bg-[#18201c] transition-colors text-start cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      {hasPhoto ? (
                        <img
                          src={order.photo}
                          alt={order.habit}
                          className="w-12 h-12 rounded-xl object-cover border border-[#dfe5e0] dark:border-[#2a3630] shrink-0"
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="w-12 h-12 rounded-xl bg-[#ebf4f0] dark:bg-[#10241c] border border-[#cce3d8] dark:border-[#1f4f3c] flex items-center justify-center text-[#0f5c46] dark:text-[#36c18b] shrink-0"
                        >
                          <Scissors className="w-5 h-5" />
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-mono-num font-semibold text-[#5b665f] dark:text-[#98a69e] flex flex-wrap items-center gap-x-2">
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

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg whitespace-nowrap ${statusClass}`}
                      >
                        {statusLabel}
                      </span>
                      {(() => {
                        const bal = computeOrderFinancials(
                          order.prix,
                          order.paye,
                          metaMap?.[order.id],
                        ).netBalance;
                        if (bal <= 0) return null;
                        return (
                          <span className="text-xs font-mono-num font-semibold text-[#101613] dark:text-[#f1f4f2] ltr-num">
                            {formatMoney(bal)}
                          </span>
                        );
                      })()}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Deep Forest-Emerald Motto Strip */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0a3c2b] via-[#0e4e38] to-[#0a3c2b] border border-[#1d664a]/60 px-5 py-3.5 flex items-center justify-center gap-3 text-center shadow-xs">
        <Trophy className="w-5 h-5 text-[#f0c954] shrink-0" />
        <p className="font-display italic text-sm sm:text-base font-medium text-[#f5d77c]">
          {L.motto}
        </p>
      </div>
    </div>
  );
}
