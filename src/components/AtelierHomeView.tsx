import { Layers, Plus, Settings } from 'lucide-react';
import { formatDateDisplay, formatMoney, t, type computeSummary, type Lang, type TailorOrder } from '../utils/tailor';
import type { DailyAtelierAlerts, OrderMetaMap } from '../utils/atelierPro';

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
  todayISO,
  isEmployee = false,
  onNewOrder,
  onOpenOrders,
  onOpenLots,
  onOpenSettings,
}: AtelierHomeViewProps) {
  // Les commandes à livrer d'abord : en retard, puis les dates les plus proches.
  const nextOrders = orders
    .filter((o) => !o.livre)
    .slice()
    .sort((a, b) => (a.date || '9999-99-99').localeCompare(b.date || '9999-99-99'))
    .slice(0, 5);

  const tagFor = (order: TailorOrder) => {
    if (order.date && order.date < todayISO) {
      return { label: t(lang, 'En retard'), tone: 'bg-[#fde8e6] text-[#8d201c]' };
    }
    if (order.date === todayISO) {
      return { label: t(lang, 'Aujourd’hui'), tone: 'bg-[#fbf0d9] text-[#6b4a0c]' };
    }
    return {
      label: order.date ? formatDateDisplay(order.date) : '—',
      tone: 'bg-[#e2f1ea] text-[#14382c]',
    };
  };

  const shortcuts = [
    { label: t(lang, 'Nouvelle commande'), icon: Plus, onClick: onNewOrder },
    { label: t(lang, 'Lots de groupe'), icon: Layers, onClick: onOpenLots },
    ...(isEmployee ? [] : [{ label: t(lang, 'Paramètres'), icon: Settings, onClick: onOpenSettings }]),
  ];

  const card = 'bg-white dark:bg-[#131916] border border-[#e9e3d7] dark:border-[#232d28]';

  return (
    <div className="max-w-xl mx-auto space-y-3">
      <div>
        <p className="text-sm text-[#6c7770] dark:text-[#89988f]">{t(lang, 'Bonjour')}</p>
        <h2 className="font-display text-2xl font-semibold truncate">{brandTitle}</h2>
      </div>

      <button
        type="button"
        onClick={() => onOpenOrders(summary.lateCount > 0 ? 'late' : 'today')}
        className="w-full text-start rounded-3xl bg-[#14382c] text-white p-5 cursor-pointer"
      >
        <span className="block text-sm text-[#b9cac2]">{t(lang, 'À livrer aujourd’hui')}</span>
        <span className="block text-5xl font-bold">{summary.todayCount}</span>
        {summary.lateCount > 0 && (
          <span className="block text-sm font-semibold text-[#ffb4ab]">
            {t(lang, 'En retard')} : {summary.lateCount}
          </span>
        )}
        <span className="block text-sm text-[#d8b268] mt-1">
          {t(lang, 'Argent à encaisser')} : {formatMoney(summary.totalDue)}
        </span>
      </button>

      {nextOrders.length === 0 ? (
        <p className={`${card} rounded-2xl p-5 text-center text-sm`}>
          {t(lang, 'Aucune livraison en attente pour le moment.')}
        </p>
      ) : (
        nextOrders.map((order) => {
          const tag = tagFor(order);
          return (
            <button
              key={order.id}
              type="button"
              onClick={() => onOpenOrders('all')}
              className={`${card} w-full min-h-[64px] rounded-2xl px-3 py-2 flex items-center gap-3 text-start cursor-pointer`}
            >
              <span aria-hidden="true" className="w-10 h-10 rounded-full bg-[#f2eee6] dark:bg-[#241f14] flex items-center justify-center text-xs font-bold shrink-0">
                {order.nom.trim().slice(0, 2).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold truncate">{order.nom}</span>
                <span className="block text-xs text-[#6c7770] dark:text-[#89988f] truncate">{order.habit}</span>
              </span>
              <span className={`text-xs font-semibold rounded-full px-2.5 py-1 whitespace-nowrap ${tag.tone}`}>
                {tag.label}
              </span>
            </button>
          );
        })
      )}

      <div className="flex gap-2">
        {shortcuts.map(({ label, icon: Icon, onClick }) => (
          <button
            key={label}
            type="button"
            onClick={onClick}
            className={`${card} flex-1 min-w-0 min-h-[68px] rounded-2xl px-1 py-2 flex flex-col items-center justify-center gap-1 text-xs font-semibold cursor-pointer`}
          >
            <Icon className="w-5 h-5" />
            <span className="truncate max-w-full">{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
