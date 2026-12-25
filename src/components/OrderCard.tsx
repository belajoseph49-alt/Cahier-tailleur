import { useState } from 'react';
import {
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  MessageCircle,
  Pencil,
  RotateCcw,
  Ruler,
  Scissors,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  countOrderPieces,
  diffDaysISO,
  formatDateDisplay,
  formatLeadTimeLabel,
  formatMeasurementsText,
  formatMoney,
  getDeadlineStatus,
  isSafeImageDataUrl,
  t,
  validatePaymentAmount,
  type AtelierProfile,
  type Lang,
  type TailorOrder,
} from '../utils/tailor';
import { tf } from '../utils/i18nFeatures';
import { ta, type AtelierKey } from '../utils/i18nAtelier';
import {
  computeOrderFinancials,
  resolveOrderStage,
  type OrderExtraMeta,
} from '../utils/atelierPro';

interface OrderCardProps {
  order: TailorOrder;
  atelierProfile: AtelierProfile;
  lang: Lang;
  todayISO: string;
  meta?: OrderExtraMeta;
  onAddPayment: (order: TailorOrder, amount: number) => Promise<void>;
  onToggleDelivered: (order: TailorOrder, nextDelivered: boolean) => Promise<void>;
  onEdit: (order: TailorOrder) => void;
  onDelete: (order: TailorOrder) => Promise<void>;
  onOpenReceipt: (order: TailorOrder) => void;
  onOpenReminder: (order: TailorOrder) => void;
  onOpenPro?: (order: TailorOrder) => void;
  onFeedback: (message: string, isError?: boolean) => void;
}

export function OrderCard({
  order,
  atelierProfile,
  lang,
  todayISO,
  meta,
  onAddPayment,
  onToggleDelivered,
  onEdit,
  onDelete,
  onOpenReceipt,
  onOpenReminder,
  onOpenPro,
  onFeedback,
}: OrderCardProps) {
  const [amountInput, setAmountInput] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showMore, setShowMore] = useState(false);

  const fin = computeOrderFinancials(order.prix, order.paye, meta);
  const balance = fin.netBalance;
  const payableNow = fin.payableNow;
  const paidPercent =
    fin.netTotal > 0 ? Math.min(100, Math.round((order.paye / fin.netTotal) * 100)) : 100;
  const deadline = getDeadlineStatus(order, todayISO);
  const leadDays =
    order.dateReception && order.date ? diffDaysISO(order.dateReception, order.date) : null;
  const hasMultiPieces = Array.isArray(order.pieces) && order.pieces.length > 0;
  const totalPiecesQty = countOrderPieces(order);
  const measurementsText = formatMeasurementsText(lang, order.m ?? {}, order.autres ?? '');
  const hasMeasurements = hasMultiPieces || Boolean(measurementsText);
  const paymentHistory = Array.isArray(order.hist)
    ? order.hist.filter((h) => h && Number.isFinite(h.v) && h.v !== 0)
    : [];

  const statusText =
    deadline === 'delivered'
      ? t(lang, 'Livré')
      : deadline === 'late'
        ? t(lang, 'En retard')
        : deadline === 'today'
          ? t(lang, 'Aujourd’hui')
          : '';

  const statusColorClass =
    deadline === 'delivered'
      ? 'text-[#0f5c46] dark:text-[#36c18b]'
      : deadline === 'late'
        ? 'text-[#b92b27] dark:text-[#f27c75]'
        : deadline === 'today'
          ? 'text-[#9e6e1d] dark:text-[#d8b268]'
          : 'text-[#5b665f] dark:text-[#a9b5ae]';

  const handlePay = async () => {
    const val = Number(amountInput);
    if (!validatePaymentAmount(val, payableNow)) {
      onFeedback(`${t(lang, 'Vérifiez le montant')} (max ${formatMoney(payableNow)})`, true);
      return;
    }
    setBusy(true);
    try {
      await onAddPayment(order, Math.round(val));
      setAmountInput('');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setBusy(true);
    try {
      await onDelete(order);
    } finally {
      setBusy(false);
      setConfirmDelete(false);
    }
  };

  return (
    <article className="h-full flex flex-col py-5 first:pt-4 last:pb-2 transition-colors">
      {/* Top summary: Garment + Date + Big Remaining Amount */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          {(isSafeImageDataUrl(order.photo) || isSafeImageDataUrl(order.modelPhoto)) && (
            <div className="flex items-center gap-1.5 shrink-0">
              {isSafeImageDataUrl(order.photo) && (
                <div className="relative">
                  <img
                    src={order.photo}
                    alt={`${order.habit} — ${tf(lang, 'fabricBadge')}`}
                    loading="lazy"
                    decoding="async"
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border border-[#dfe5e0] dark:border-[#2a3630] shadow-xs"
                  />
                  {isSafeImageDataUrl(order.modelPhoto) && (
                    <span className="absolute bottom-1 start-1 px-1.5 py-0.5 rounded-md bg-black/65 text-[9px] font-bold text-white leading-none">
                      {tf(lang, 'fabricBadge')}
                    </span>
                  )}
                </div>
              )}
              {isSafeImageDataUrl(order.modelPhoto) && (
                <div className="relative">
                  <img
                    src={order.modelPhoto}
                    alt={`${order.habit} — ${tf(lang, 'modelBadge')}`}
                    loading="lazy"
                    decoding="async"
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border border-[#d8b268]/60 dark:border-[#d8b268]/50 shadow-xs"
                  />
                  <span className="absolute bottom-1 start-1 px-1.5 py-0.5 rounded-md bg-[#0f5c46]/90 text-[9px] font-bold text-white leading-none">
                    {tf(lang, 'modelBadge')}
                  </span>
                </div>
              )}
            </div>
          )}
          <div className="min-w-0">
            <h3 className="font-display text-lg sm:text-xl font-semibold text-[#101613] dark:text-[#f1f4f2] leading-snug flex flex-wrap items-baseline gap-x-2">
              <span>{order.habit}</span>
              {hasMultiPieces ? (
                <span className="text-xs font-sans font-semibold font-mono-num text-[#9e6e1d] dark:text-[#d8b268]">
                  {order.pieces!.length} {t(lang, 'pièces')}
                </span>
              ) : totalPiecesQty > 1 ? (
                <span className="text-xs font-sans font-semibold font-mono-num text-[#9e6e1d] dark:text-[#d8b268]">
                  {totalPiecesQty} {tf(lang, 'pcsShort')}
                </span>
              ) : null}
            </h3>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium">
              {order.dateReception && (
                <span className="inline-flex items-center gap-1 text-[#155db0] dark:text-[#74b3fa]">
                  <CalendarPlus className="w-3.5 h-3.5 shrink-0" />
                  <span>{t(lang, 'Reçu le')}</span>
                  <span className="font-mono-num ltr-num font-semibold">
                    {formatDateDisplay(order.dateReception)}
                  </span>
                </span>
              )}

              <span className={`inline-flex items-center gap-1 ${statusColorClass}`}>
                <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                {order.livre ? (
                  <span className="font-semibold">
                    {t(lang, 'Livré')}
                    {order.date ? (
                      <span className="ms-1 font-mono-num ltr-num font-normal opacity-80">
                        ({formatDateDisplay(order.date)})
                      </span>
                    ) : null}
                  </span>
                ) : (
                  <>
                    <span>{t(lang, 'Livraison')}</span>
                    <span className="font-mono-num ltr-num font-semibold">
                      {formatDateDisplay(order.date)}
                    </span>
                    {statusText && (
                      <span className="font-semibold">· {statusText}</span>
                    )}
                  </>
                )}
              </span>

              {leadDays !== null && leadDays >= 0 && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#ebf4f0] dark:bg-[#10241c] text-[#0f5c46] dark:text-[#4dd09a] font-mono-num text-[11px] font-semibold ltr-num">
                  {t(lang, 'Délai')} : {formatLeadTimeLabel(leadDays, lang)}
                </span>
              )}

              {order.createdByName && (
                <span className="text-[11px] text-[#6c7770] dark:text-[#8ea095]">
                  {t(lang, 'Accepté par')} : {order.createdByName}
                </span>
              )}
            </div>
            {meta && (() => {
              const stage = resolveOrderStage(meta, order.livre);
              const openSav = (meta.alterations ?? []).filter((a) => a.status === 'ouverte').length;
              const hints: string[] = [];
              if (stage !== 'recu' && !order.livre) hints.push(ta(lang, `stage_${stage}` as AtelierKey));
              if (meta.priority === 'urgente' || meta.priority === 'haute') {
                hints.push(ta(lang, `prio_${meta.priority}` as AtelierKey));
              }
              if (meta.isQuote) hints.push(ta(lang, 'quoteBadge'));
              if (meta.fittingDate) hints.push(`${ta(lang, 'fittingDate')}: ${formatDateDisplay(meta.fittingDate)}`);
              if (meta.assignedTo) hints.push(meta.assignedTo);
              if (meta.fabricType) hints.push(meta.fabricType);
              if (fin.discount > 0) hints.push(`−${formatMoney(fin.discount)}`);
              if (fin.savCost > 0) hints.push(`SAV +${formatMoney(fin.savCost)}`);
              if (openSav > 0) hints.push(`${openSav} ${ta(lang, 'savAlert')}`);
              if (hints.length === 0) return null;
              return (
                <p
                  className={`mt-1 text-[11px] font-medium ${
                    meta.priority === 'urgente'
                      ? 'text-[#b92b27] dark:text-[#f27c75]'
                      : 'text-[#5b665f] dark:text-[#98a69e]'
                  }`}
                >
                  {hints.join(' · ')}
                </p>
              );
            })()}
          </div>
        </div>

        <div className="text-end shrink-0">
          {balance > 0 ? (
            <>
              <span className="block text-lg sm:text-xl font-bold font-mono-num text-[#101613] dark:text-[#f1f4f2] ltr-num leading-tight">
                {formatMoney(balance)}
              </span>
              <span className="block text-xs text-[#6c7770] dark:text-[#89988f] mt-0.5">
                {t(lang, 'Reste')}
              </span>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0f5c46] dark:text-[#36c18b]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{t(lang, 'Payé')}</span>
            </span>
          )}
        </div>
      </div>

      {/* Emerald / Brass Payment Progress Track */}
      <div className="mt-4 space-y-1.5">
        <div className="h-1.5 w-full rounded-full bg-[#e6ece7] dark:bg-[#1e2722] overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              balance === 0
                ? 'bg-[#0f5c46] dark:bg-[#36c18b]'
                : deadline === 'late'
                  ? 'bg-[#b92b27] dark:bg-[#f27c75]'
                  : 'bg-gradient-to-r from-[#0f5c46] to-[#a87e34] dark:from-[#2fae7c] dark:to-[#d8b268]'
            }`}
            style={{ width: `${paidPercent}%` }}
          />
        </div>
        <p className="text-xs font-mono-num text-[#5b665f] dark:text-[#98a69e] flex flex-wrap items-center justify-between gap-x-2">
          <span className="ltr-num">
            {formatMoney(order.paye)} / {formatMoney(fin.netTotal)}
            {(fin.discount > 0 || fin.savCost > 0) && (
              <span className="ms-1.5 font-sans text-[11px] opacity-80">
                ({ta(lang, 'netTotalLabel')})
              </span>
            )}
          </span>
          {order.dernier && (
            <span className="ltr-num font-sans text-[#6c7770] dark:text-[#7f8d85]">
              {order.dernier.j}
              {order.dernier.par
                ? ` · ${t(lang, 'Encaissé par')} : ${order.dernier.par}`
                : ''}
            </span>
          )}
        </p>
      </div>

      {/* Quick Payment Row (with 1-tap "Tout" shortcut) */}
      {payableNow > 0 && (
        <div className="mt-4 flex items-center gap-2">
          <input
            type="number"
            inputMode="decimal"
            min="1"
            max={payableNow}
            step="any"
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handlePay();
              }
            }}
            placeholder={t(lang, 'Montant')}
            aria-label={`${t(lang, 'Montant')} — ${order.nom} ${order.habit}`}
            className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm font-mono-num text-[#101613] dark:text-[#f1f4f2] placeholder:text-[#7b8780] focus:outline-none focus:ring-2 focus:ring-[#0f5c46] dark:focus:ring-[#36c18b]"
          />
          <button
            type="button"
            data-sound="pop"
            disabled={busy}
            onClick={() => setAmountInput(String(payableNow))}
            className="fx-btn min-h-[44px] px-3.5 rounded-xl border border-[#e3d4b5] dark:border-[#4b3e24] bg-[#fbf6ea] dark:bg-[#241f14] text-xs font-semibold text-[#8c641c] dark:text-[#d8b268] hover:bg-[#f4e9cf] dark:hover:bg-[#312919] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t(lang, 'Tout')}
          </button>
          <button
            type="button"
            data-sound="coin"
            disabled={busy}
            onClick={() => void handlePay()}
            className="fx-sheen fx-btn min-h-[44px] px-5 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 shadow-xs cursor-pointer"
          >
            <span className="relative z-10">{t(lang, 'Payer')}</span>
          </button>
        </div>
      )}
      {fin.savDueOnly > 0 && payableNow === 0 && (
        <p className="mt-3 text-[11px] font-medium text-[#8c641c] dark:text-[#d8b268]">
          SAV : +{formatMoney(fin.savDueOnly)} — {ta(lang, 'savSeparateNote')}
        </p>
      )}

      {/* Primary Actions: Precision ticket footer pinned to bottom */}
      <div className="mt-auto pt-4 flex flex-wrap items-center gap-1 sm:gap-2">
        {balance > 0 ? (
          <button
            type="button"
            data-sound="pop"
            onClick={() => onOpenReminder(order)}
            aria-label={`${t(lang, 'Studio de relance')} — ${order.nom} (${order.habit})`}
            className="group fx-btn min-h-[40px] sm:min-h-[42px] px-2 sm:px-3.5 py-2 rounded-xl border border-[#b9decb] dark:border-[#1f4f3c] bg-[#ebf4f0] dark:bg-[#10241c] text-xs sm:text-sm font-semibold text-[#0f5c46] dark:text-[#36c18b] hover:bg-[#dceee5] dark:hover:bg-[#163126] flex items-center justify-center gap-1 sm:gap-2 transition-colors whitespace-nowrap cursor-pointer"
          >
            <MessageCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 fx-ico-chat" />
            <span>WhatsApp</span>
          </button>
        ) : (
          <button
            type="button"
            data-sound="pop"
            onClick={() => onOpenReceipt(order)}
            aria-label={`${t(lang, 'Envoyer le reçu')} — ${order.nom} (${order.habit})`}
            className="group fx-btn min-h-[40px] sm:min-h-[42px] px-2 sm:px-3.5 py-2 rounded-xl border border-[#b9decb] dark:border-[#1f4f3c] bg-[#ebf4f0] dark:bg-[#10241c] text-xs sm:text-sm font-semibold text-[#0f5c46] dark:text-[#36c18b] hover:bg-[#dceee5] dark:hover:bg-[#163126] flex items-center justify-center gap-1 sm:gap-2 transition-colors whitespace-nowrap cursor-pointer"
          >
            <MessageCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 fx-ico-chat" />
            <span>WhatsApp</span>
          </button>
        )}

        <button
          type="button"
          data-sound="tap"
          onClick={() => onOpenReceipt(order)}
          aria-label={`${t(lang, 'Voir le reçu')} — ${order.nom} (${order.habit})`}
          className="group fx-btn min-h-[40px] sm:min-h-[42px] px-2 sm:px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#19211d] text-xs sm:text-sm font-semibold text-[#101613] dark:text-[#f1f4f2] hover:bg-[#eff3f0] dark:hover:bg-[#222d27] flex items-center justify-center gap-1 sm:gap-2 transition-colors whitespace-nowrap cursor-pointer"
        >
          <FileText className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-[#a87e34] dark:text-[#d8b268] fx-ico-doc" />
          <span>{t(lang, 'Reçu')}</span>
        </button>

        <button
          type="button"
          data-sound={order.livre ? 'tap' : 'success'}
          disabled={busy}
          onClick={() => void onToggleDelivered(order, !order.livre)}
          aria-label={`${order.livre ? t(lang, 'Remettre en cours') : t(lang, 'Marquer livré')} — ${order.nom} (${order.habit})`}
          className={`group fx-btn min-h-[40px] sm:min-h-[42px] px-2 sm:px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1 sm:gap-2 transition-colors whitespace-nowrap cursor-pointer ${
            order.livre
              ? 'border-[#b9decb] dark:border-[#1f4f3c] bg-[#ebf4f0] dark:bg-[#10241c] text-[#0f5c46] dark:text-[#36c18b]'
              : 'border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#19211d] text-[#101613] dark:text-[#f1f4f2] hover:bg-[#eff3f0] dark:hover:bg-[#222d27]'
          }`}
        >
          {order.livre ? (
            <>
              <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 fx-ico-rotate" />
              <span>{t(lang, 'En cours')}</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-[#0f5c46] dark:text-[#36c18b] fx-ico-check" />
              <span>{t(lang, 'Livré')}</span>
            </>
          )}
        </button>

        {onOpenPro && (
          <button
            type="button"
            data-sound="snip"
            onClick={() => onOpenPro(order)}
            aria-label={`${ta(lang, 'followBtn')} — ${order.nom} (${order.habit})`}
            className="group fx-btn min-h-[40px] sm:min-h-[42px] px-2 sm:px-3 py-2 rounded-xl border border-[#e3d4b5] dark:border-[#4b3e24] bg-[#fbf6ea] dark:bg-[#241f14] text-xs sm:text-sm font-semibold text-[#8c641c] dark:text-[#d8b268] hover:bg-[#f4e9cf] dark:hover:bg-[#312919] flex items-center justify-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Scissors className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 fx-ico-snip" />
            <span>{ta(lang, 'followBtn')}</span>
          </button>
        )}

        <button
          type="button"
          data-sound="expand"
          onClick={() => setShowMore((s) => !s)}
          aria-expanded={showMore}
          className="fx-btn min-h-[40px] sm:min-h-[42px] px-1.5 sm:px-3 py-2 rounded-xl text-xs sm:text-sm font-medium text-[#5b665f] dark:text-[#98a69e] hover:text-[#101613] dark:hover:text-[#f1f4f2] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] flex items-center justify-center gap-0.5 sm:gap-1.5 transition-colors whitespace-nowrap ms-auto cursor-pointer"
        >
          <span>{showMore ? t(lang, 'Moins') : t(lang, 'Plus')}</span>
          {showMore ? (
            <ChevronUp className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          )}
        </button>
      </div>

      {/* Expandable Details (measurements, payment trail, edit/delete) */}
      {showMore && (
        <div className="mt-4 pt-4 border-t border-dashed border-[#d7dfd9] dark:border-[#2a3630] space-y-4">
          {hasMeasurements && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#5b665f] dark:text-[#a9b5ae] flex items-center gap-1.5">
                <Ruler className="w-3.5 h-3.5 text-[#a87e34] dark:text-[#d8b268]" />
                <span>
                  {t(lang, 'Mesures')}
                  {hasMultiPieces ? ` (${order.pieces!.length} ${t(lang, 'pièces')})` : ''}
                </span>
              </p>
              {hasMultiPieces ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {order.pieces!.map((p, idx) => {
                    const pText = formatMeasurementsText(lang, p.m ?? {}, p.note ?? '');
                    return (
                      <div
                        key={p.id || idx}
                        className="rounded-xl bg-[#f4f6f4] dark:bg-[#0d1310] border border-[#dfe5e0] dark:border-[#232d28] px-3.5 py-2.5 space-y-1"
                      >
                        <p className="text-xs font-semibold text-[#101613] dark:text-[#f1f4f2]">
                          {idx + 1}. {p.qty > 1 ? `${p.qty}x ` : ''}{p.name}
                        </p>
                        <p className="text-xs font-mono-num text-[#4e5953] dark:text-[#b2beb7] whitespace-pre-line leading-relaxed">
                          {pText || '—'}
                        </p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-[#323d37] dark:text-[#cbd5cf] whitespace-pre-line font-mono-num leading-relaxed bg-[#f4f6f4] dark:bg-[#0d1310] rounded-xl px-3.5 py-2.5 border border-[#dfe5e0] dark:border-[#232d28]">
                  {measurementsText}
                </p>
              )}
              {hasMultiPieces && order.autres?.trim() && (
                <p className="text-xs text-[#5b665f] dark:text-[#98a69e] whitespace-pre-line">
                  {order.autres.trim()}
                </p>
              )}
            </div>
          )}

          {paymentHistory.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#5b665f] dark:text-[#a9b5ae]">
                {t(lang, 'Historique des paiements')}
              </p>
              <div className="divide-y divide-[#dfe5e0] dark:divide-[#232d28] rounded-xl border border-[#dfe5e0] dark:border-[#232d28] bg-[#f4f6f4] dark:bg-[#0d1310]">
                {paymentHistory.map((h, i) => (
                  <div key={`${h.m}-${i}`} className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-[#5b665f] dark:text-[#98a69e]">
                      {h.d ? <span className="font-mono-num ltr-num me-1.5">{h.d}</span> : null}
                      {t(lang, 'Encaissé par')} :{' '}
                      <strong className="text-[#101613] dark:text-[#f1f4f2]">
                        {h.par || tf(lang, 'atelierDefault')}
                      </strong>
                    </span>
                    <span className="font-mono-num font-semibold text-[#0f5c46] dark:text-[#36c18b] ltr-num">
                      {formatMoney(h.v)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {(balance > 0 || !order.livre) && (
              <button
                type="button"
                onClick={() => onOpenReminder(order)}
                className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#e3d4b5] dark:border-[#4b3e24] bg-[#fbf6ea] dark:bg-[#241f14] text-xs sm:text-sm font-medium text-[#8c641c] dark:text-[#d8b268] hover:bg-[#f4e9cf] dark:hover:bg-[#312919] flex items-center gap-1.5 whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>{balance === 0 ? t(lang, 'Tenue prête') : t(lang, 'Relancer')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onEdit(order)}
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#19211d] text-xs sm:text-sm font-medium text-[#101613] dark:text-[#f1f4f2] hover:bg-[#eff3f0] dark:hover:bg-[#222d27] flex items-center gap-1.5 whitespace-nowrap"
            >
              <Pencil className="w-4 h-4 shrink-0" />
              <span>{t(lang, 'Modifier')}</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDelete()}
              onBlur={() => {
                if (confirmDelete) window.setTimeout(() => setConfirmDelete(false), 200);
              }}
              className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                confirmDelete
                  ? 'border-[#b92b27] bg-[#b92b27] text-white'
                  : 'border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#19211d] text-[#b92b27] dark:text-[#f27c75] hover:bg-[#fdf2f2] dark:hover:bg-[#2d1616]'
              }`}
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>{confirmDelete ? t(lang, 'Confirmer la suppression') : t(lang, 'Supprimer')}</span>
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
