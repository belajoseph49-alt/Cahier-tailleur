import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  MessageCircle,
  Pencil,
  RotateCcw,
  Ruler,
  Trash2,
} from 'lucide-react';
import {
  buildReceiptMessage,
  buildReminderMessage,
  buildWhatsAppUrl,
  countOrderPieces,
  formatDateDisplay,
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

interface OrderCardProps {
  order: TailorOrder;
  atelierProfile: AtelierProfile;
  lang: Lang;
  todayISO: string;
  onAddPayment: (order: TailorOrder, amount: number) => Promise<void>;
  onToggleDelivered: (order: TailorOrder, nextDelivered: boolean) => Promise<void>;
  onEdit: (order: TailorOrder) => void;
  onDelete: (order: TailorOrder) => Promise<void>;
  onOpenReceipt: (order: TailorOrder) => void;
  onFeedback: (message: string, isError?: boolean) => void;
}

export function OrderCard({
  order,
  atelierProfile,
  lang,
  todayISO,
  onAddPayment,
  onToggleDelivered,
  onEdit,
  onDelete,
  onOpenReceipt,
  onFeedback,
}: OrderCardProps) {
  const [amountInput, setAmountInput] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showMore, setShowMore] = useState(false);

  const balance = Math.max(0, order.prix - order.paye);
  const paidPercent = order.prix > 0 ? Math.min(100, Math.round((order.paye / order.prix) * 100)) : 100;
  const deadline = getDeadlineStatus(order, todayISO);
  const hasMultiPieces = Array.isArray(order.pieces) && order.pieces.length > 0;
  const totalPiecesQty = countOrderPieces(order);
  const measurementsText = formatMeasurementsText(lang, order.m ?? {}, order.autres ?? '');
  const hasMeasurements = hasMultiPieces || Boolean(measurementsText);
  const paymentHistory = Array.isArray(order.hist)
    ? order.hist.filter((h) => h && Number.isFinite(h.v) && h.v !== 0)
    : [];

  const primaryWaUrl = buildWhatsAppUrl(
    order.tel,
    balance > 0
      ? buildReminderMessage(order, atelierProfile, lang, todayISO)
      : buildReceiptMessage(order, atelierProfile, lang),
  );
  const receiptWaUrl = buildWhatsAppUrl(
    order.tel,
    buildReceiptMessage(order, atelierProfile, lang),
  );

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
      ? 'text-[#067647] dark:text-[#6ce9a6]'
      : deadline === 'late'
        ? 'text-[#b42318] dark:text-[#ff9d9d]'
        : deadline === 'today'
          ? 'text-[#b54708] dark:text-[#fdb022]'
          : 'text-[#4b677d] dark:text-[#9dbdd2]';

  const handlePay = async () => {
    const val = Number(amountInput);
    if (!validatePaymentAmount(val, balance)) {
      onFeedback(`${t(lang, 'Vérifiez le montant')} (max ${formatMoney(balance)})`, true);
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
    <article
      className={`rounded-2xl border p-4 sm:p-5 transition-colors ${
        deadline === 'late'
          ? 'border-[#f1c4c1] dark:border-[#6e3030] bg-[#fffafa] dark:bg-[#1e2731]'
          : 'border-[#dce8f1] dark:border-[#24445a] bg-[#f9fcfe] dark:bg-[#0f2533]'
      }`}
    >
      {/* Top summary: Garment + Date + Big Remaining Amount */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base sm:text-lg font-bold text-[#0f2d42] dark:text-[#e6f4fc] leading-snug flex flex-wrap items-baseline gap-x-2">
            <span>{order.habit}</span>
            {hasMultiPieces ? (
              <span className="text-xs font-semibold font-mono-num text-[#0b6fa8] dark:text-[#7cc9f2]">
                {order.pieces!.length} {t(lang, 'pièces')}
              </span>
            ) : totalPiecesQty > 1 ? (
              <span className="text-xs font-semibold font-mono-num text-[#0b6fa8] dark:text-[#7cc9f2]">
                {totalPiecesQty} pcs
              </span>
            ) : null}
          </h3>
          <p className={`mt-0.5 text-sm font-semibold ${statusColorClass} flex flex-wrap items-baseline gap-x-1.5`}>
            {order.livre ? (
              t(lang, 'Livré')
            ) : (
              <>
                <span className="font-mono-num ltr-num">{formatDateDisplay(order.date)}</span>
                {statusText && (
                  <>
                    <span aria-hidden="true" className="text-[#9bb2c4]">·</span>
                    <span>{statusText}</span>
                  </>
                )}
              </>
            )}
            {order.createdByName && (
              <>
                <span aria-hidden="true" className="text-[#9bb2c4]">·</span>
                <span className="text-xs font-medium text-[#4b677d] dark:text-[#9dbdd2]">
                  {t(lang, 'Accepté par')} : {order.createdByName}
                </span>
              </>
            )}
          </p>
        </div>

        <div className="text-end shrink-0">
          {balance > 0 ? (
            <>
              <span className="block text-lg sm:text-xl font-bold font-mono-num text-[#0f2d42] dark:text-[#e6f4fc] ltr-num leading-tight">
                {formatMoney(balance)}
              </span>
              <span className="block text-xs text-[#4b677d] dark:text-[#9dbdd2]">
                {t(lang, 'Reste')}
              </span>
            </>
          ) : (
            <span className="inline-flex items-center gap-1 text-base font-bold text-[#067647] dark:text-[#6ce9a6]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{t(lang, 'Payé')}</span>
            </span>
          )}
        </div>
      </div>

      {/* Visual Payment Progress Bar (clear even without reading) */}
      <div className="mt-3 space-y-1">
        <div className="h-2 w-full rounded-full bg-[#e3edf5] dark:bg-[#1e3a4e] overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${
              balance === 0
                ? 'bg-[#067647] dark:bg-[#6ce9a6]'
                : 'bg-[#0b6fa8] dark:bg-[#7cc9f2]'
            }`}
            style={{ width: `${paidPercent}%` }}
          />
        </div>
        <p className="text-xs font-mono-num text-[#4b677d] dark:text-[#9dbdd2] flex flex-wrap items-center justify-between gap-x-2">
          <span className="ltr-num">
            {formatMoney(order.paye)} / {formatMoney(order.prix)}
          </span>
          {order.dernier && (
            <span className="ltr-num font-sans">
              {order.dernier.j}
              {order.dernier.par
                ? ` · ${t(lang, 'Encaissé par')} : ${order.dernier.par}`
                : ''}
            </span>
          )}
        </p>
      </div>

      {isSafeImageDataUrl(order.photo) && (
        <div className="mt-3">
          <img
            src={order.photo}
            alt={`${order.habit} — ${order.nom}`}
            className="max-h-48 w-auto max-w-full rounded-xl object-cover border border-[#dce8f1] dark:border-[#24445a]"
          />
        </div>
      )}

      {/* Quick Payment Row (with 1-tap "Tout" shortcut!) */}
      {balance > 0 && (
        <div className="mt-4 flex items-center gap-2">
          <input
            type="number"
            inputMode="numeric"
            min="1"
            max={balance}
            step="100"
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
            className="flex-1 min-w-0 min-h-[48px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] text-base font-mono-num text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => setAmountInput(String(balance))}
            className="min-h-[48px] px-3 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-xs font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#eef7fd] dark:hover:bg-[#1b3a4e] whitespace-nowrap shrink-0"
          >
            {t(lang, 'Tout')}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handlePay()}
            className="min-h-[48px] px-5 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:hover:bg-[#5eb9ec] text-white dark:text-[#08202f] text-sm font-bold transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {t(lang, 'Payer')}
          </button>
        </div>
      )}

      {/* Primary Actions: Only 3 big clear buttons + "Plus" toggle */}
      <div className="mt-3 pt-3 border-t border-[#e5eff6] dark:border-[#1f3c50] grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
        {primaryWaUrl && (
          <a
            href={primaryWaUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${balance > 0 ? t(lang, 'Rappel WhatsApp') : t(lang, 'Envoyer le reçu')} — ${order.nom} (${order.habit})`}
            className="min-h-[46px] px-3.5 py-2 rounded-xl border border-[#b7e4c7] dark:border-[#245940] bg-[#f2fbf5] dark:bg-[#132f23] text-sm font-semibold text-[#067647] dark:text-[#6ce9a6] hover:bg-[#e5f6eb] dark:hover:bg-[#194030] flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>WhatsApp</span>
          </a>
        )}

        <button
          type="button"
          onClick={() => onOpenReceipt(order)}
          aria-label={`${t(lang, 'Voir le reçu')} — ${order.nom} (${order.habit})`}
          className="min-h-[46px] px-3.5 py-2 rounded-xl border border-[#d9e6f0] dark:border-[#2a4a60] bg-white dark:bg-[#132b3b] text-sm font-semibold text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1b3a4e] flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
        >
          <FileText className="w-4 h-4 shrink-0" />
          <span>{t(lang, 'Reçu')}</span>
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={() => void onToggleDelivered(order, !order.livre)}
          aria-label={`${order.livre ? t(lang, 'Remettre en cours') : t(lang, 'Marquer livré')} — ${order.nom} (${order.habit})`}
          className={`min-h-[46px] px-3.5 py-2 rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
            order.livre
              ? 'border-[#b7e4c7] dark:border-[#245940] bg-[#f2fbf5] dark:bg-[#132f23] text-[#067647] dark:text-[#6ce9a6]'
              : 'border-[#d9e6f0] dark:border-[#2a4a60] bg-white dark:bg-[#132b3b] text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1b3a4e]'
          }`}
        >
          {order.livre ? (
            <>
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>{t(lang, 'En cours')}</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{t(lang, 'Livré')}</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => setShowMore((s) => !s)}
          aria-expanded={showMore}
          className="min-h-[46px] px-3.5 py-2 rounded-xl border border-transparent text-sm font-semibold text-[#4b677d] dark:text-[#9dbdd2] hover:bg-[#eef5fa] dark:hover:bg-[#1b3a4e] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap sm:ms-auto"
        >
          <span>{showMore ? t(lang, 'Moins') : t(lang, 'Plus')}</span>
          {showMore ? (
            <ChevronUp className="w-4 h-4 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 shrink-0" />
          )}
        </button>
      </div>

      {/* Expandable Secondary Controls (keeps main card calm & uncluttered) */}
      {showMore && (
        <div className="mt-3 pt-3 border-t border-[#e5eff6] dark:border-[#1f3c50] space-y-3">
          {hasMeasurements && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#4b677d] dark:text-[#9dbdd2] flex items-center gap-1.5">
                <Ruler className="w-3.5 h-3.5" />
                <span>
                  {t(lang, 'Mesures')}
                  {hasMultiPieces ? ` (${order.pieces!.length} pièces)` : ''}
                </span>
              </p>
              {hasMultiPieces ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {order.pieces!.map((p, idx) => {
                    const pText = formatMeasurementsText(lang, p.m ?? {}, p.note ?? '');
                    return (
                      <div
                        key={p.id || idx}
                        className="rounded-xl border border-[#dce8f1] dark:border-[#24445a] bg-white dark:bg-[#132b3b] px-3 py-2.5 space-y-1"
                      >
                        <p className="text-xs font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
                          {idx + 1}. {p.qty > 1 ? `${p.qty}x ` : ''}{p.name}
                        </p>
                        <p className="text-xs font-mono-num text-[#355269] dark:text-[#b6d0e2] whitespace-pre-line leading-relaxed">
                          {pText || '—'}
                        </p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-[#355269] dark:text-[#b6d0e2] whitespace-pre-line font-mono-num leading-relaxed">
                  {measurementsText}
                </p>
              )}
              {hasMultiPieces && order.autres?.trim() && (
                <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] whitespace-pre-line">
                  {order.autres.trim()}
                </p>
              )}
            </div>
          )}

          {paymentHistory.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#4b677d] dark:text-[#9dbdd2]">
                {t(lang, 'Historique des paiements')}
              </p>
              <div className="divide-y divide-[#e5eff6] dark:divide-[#1f3c50] rounded-xl border border-[#dce8f1] dark:border-[#24445a] bg-white dark:bg-[#132b3b]">
                {paymentHistory.map((h, i) => (
                  <div key={`${h.m}-${i}`} className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-[#4b677d] dark:text-[#9dbdd2]">
                      {h.d ? <span className="font-mono-num ltr-num me-1.5">{h.d}</span> : null}
                      {t(lang, 'Encaissé par')} :{' '}
                      <strong className="text-[#0f2d42] dark:text-[#e6f4fc]">
                        {h.par || 'Atelier principal'}
                      </strong>
                    </span>
                    <span className="font-mono-num font-semibold text-[#067647] dark:text-[#6ce9a6] ltr-num">
                      {formatMoney(h.v)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {receiptWaUrl && balance > 0 && (
              <a
                href={receiptWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#b9d9ea] dark:border-[#2f5b77] bg-white dark:bg-[#132b3b] text-sm font-medium text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#eef7fd] dark:hover:bg-[#1b3a4e] flex items-center gap-1.5 whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>{t(lang, 'Envoyer le reçu')}</span>
              </a>
            )}

            <button
              type="button"
              onClick={() => onEdit(order)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#d9e6f0] dark:border-[#2a4a60] bg-white dark:bg-[#132b3b] text-sm font-medium text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1b3a4e] flex items-center gap-1.5 whitespace-nowrap"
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
              className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-sm font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                confirmDelete
                  ? 'border-[#b42318] bg-[#b42318] text-white'
                  : 'border-[#d9e6f0] dark:border-[#2a4a60] bg-white dark:bg-[#132b3b] text-[#b42318] dark:text-[#ff9d9d] hover:bg-[#fef3f2] dark:hover:bg-[#3a1a1a]'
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
