import { useState } from 'react';
import {
  CheckCircle2,
  FileText,
  MessageCircle,
  Pencil,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  buildReceiptMessage,
  buildReminderMessage,
  buildWhatsAppUrl,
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
  const [showMeasurements, setShowMeasurements] = useState(false);

  const balance = Math.max(0, order.prix - order.paye);
  const deadline = getDeadlineStatus(order, todayISO);
  const measurementsText = formatMeasurementsText(lang, order.m ?? {}, order.autres ?? '');
  const hasMeasurements = Boolean(measurementsText);

  const reminderUrl = buildWhatsAppUrl(
    order.tel,
    buildReminderMessage(order, atelierProfile, lang, todayISO),
  );
  const receiptUrl = buildWhatsAppUrl(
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
      className={`rounded-xl border p-4 sm:p-5 transition-colors ${
        deadline === 'late'
          ? 'border-[#f1c4c1] dark:border-[#6e3030] bg-[#fffafa] dark:bg-[#1e2731]'
          : 'border-[#dce8f1] dark:border-[#24445a] bg-[#f9fcfe] dark:bg-[#0f2533]'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc] leading-snug">
            {order.habit}
          </h3>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
            <span className={`font-semibold ${statusColorClass}`}>
              {order.livre ? (
                t(lang, 'Livré')
              ) : (
                <>
                  {t(lang, 'À livrer le')}{' '}
                  <span className="font-mono-num ltr-num">{formatDateDisplay(order.date)}</span>
                </>
              )}
            </span>
            {statusText && !order.livre && (
              <>
                <span aria-hidden="true" className="text-[#9bb2c4]">·</span>
                <span className={`font-semibold ${statusColorClass}`}>{statusText}</span>
              </>
            )}
          </div>
        </div>

        <div className="sm:text-end shrink-0">
          <p className="text-sm font-semibold text-[#0f2d42] dark:text-[#e6f4fc]">
            {balance > 0 ? (
              <>
                <span className="text-[#4b677d] dark:text-[#9dbdd2] font-normal me-1">
                  {t(lang, 'Reste à payer')} :
                </span>
                <span className="font-mono-num ltr-num">{formatMoney(balance)}</span>
              </>
            ) : (
              <span className="text-[#067647] dark:text-[#6ce9a6]">
                {t(lang, 'Tout est payé')}
              </span>
            )}
          </p>
          <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] font-mono-num mt-0.5 flex sm:justify-end flex-wrap items-center gap-x-1.5">
            <span className="ltr-num">
              {formatMoney(order.paye)} / {formatMoney(order.prix)}
            </span>
            {order.dernier && (
              <>
                <span aria-hidden="true">·</span>
                <span className="ltr-num">{order.dernier.j}</span>
              </>
            )}
          </p>
        </div>
      </div>

      {isSafeImageDataUrl(order.photo) && (
        <div className="mt-3">
          <img
            src={order.photo}
            alt={`${order.habit} — ${order.nom}`}
            className="max-h-56 w-auto max-w-full rounded-xl object-cover border border-[#dce8f1] dark:border-[#24445a]"
          />
        </div>
      )}

      {hasMeasurements && (
        <div className="mt-3 pt-2.5 border-t border-[#e5eff6] dark:border-[#1f3c50]">
          <button
            type="button"
            onClick={() => setShowMeasurements((s) => !s)}
            aria-expanded={showMeasurements}
            className="text-xs font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:underline py-1"
          >
            {showMeasurements
              ? `${t(lang, 'Mesures')} — ${t(lang, 'Fermer')}`
              : t(lang, 'Mesures')}
          </button>
          {showMeasurements && (
            <div className="mt-1.5 text-sm text-[#355269] dark:text-[#b6d0e2] whitespace-pre-line font-mono-num leading-relaxed">
              {measurementsText}
            </div>
          )}
        </div>
      )}

      {balance > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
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
            className="w-36 min-h-[44px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] text-sm font-mono-num text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => void handlePay()}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:hover:bg-[#5eb9ec] text-white dark:text-[#08202f] text-sm font-semibold transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            {t(lang, 'Ajouter le paiement')}
          </button>
        </div>
      )}

      <div className="mt-3 pt-3 border-t border-[#e5eff6] dark:border-[#1f3c50] flex flex-wrap items-center gap-2">
        {reminderUrl && (
          <a
            href={reminderUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${t(lang, 'Rappel WhatsApp')} — ${order.nom} (${order.habit})`}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#b9d9ea] dark:border-[#2f5b77] bg-white dark:bg-[#132b3b] text-sm font-medium text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#eef7fd] dark:hover:bg-[#1b3a4e] flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>{t(lang, 'Rappel WhatsApp')}</span>
          </a>
        )}
        {receiptUrl && (
          <a
            href={receiptUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${t(lang, 'Envoyer le reçu')} — ${order.nom} (${order.habit})`}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#b9d9ea] dark:border-[#2f5b77] bg-white dark:bg-[#132b3b] text-sm font-medium text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#eef7fd] dark:hover:bg-[#1b3a4e] flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>{t(lang, 'Envoyer le reçu')}</span>
          </a>
        )}
        <button
          type="button"
          onClick={() => onOpenReceipt(order)}
          aria-label={`${t(lang, 'Voir le reçu')} — ${order.nom} (${order.habit})`}
          className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#d9e6f0] dark:border-[#2a4a60] text-sm font-medium text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1b3a4e] flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <FileText className="w-4 h-4 shrink-0" />
          <span>{t(lang, 'Reçu')}</span>
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={() => void onToggleDelivered(order, !order.livre)}
          aria-label={`${order.livre ? t(lang, 'Remettre en cours') : t(lang, 'Marquer livré')} — ${order.nom} (${order.habit})`}
          className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#d9e6f0] dark:border-[#2a4a60] text-sm font-medium text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1b3a4e] flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          {order.livre ? (
            <>
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>{t(lang, 'Remettre en cours')}</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{t(lang, 'Marquer livré')}</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => onEdit(order)}
          aria-label={`${t(lang, 'Modifier')} — ${order.nom} (${order.habit})`}
          className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#d9e6f0] dark:border-[#2a4a60] text-sm font-medium text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1b3a4e] flex items-center gap-1.5 transition-colors whitespace-nowrap"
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
          aria-label={`${confirmDelete ? t(lang, 'Confirmer la suppression') : t(lang, 'Supprimer')} — ${order.nom} (${order.habit})`}
          className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-sm font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
            confirmDelete
              ? 'border-[#b42318] bg-[#b42318] text-white'
              : 'border-[#d9e6f0] dark:border-[#2a4a60] text-[#b42318] dark:text-[#ff9d9d] hover:bg-[#fef3f2] dark:hover:bg-[#3a1a1a]'
          }`}
        >
          <Trash2 className="w-4 h-4 shrink-0" />
          <span>{confirmDelete ? t(lang, 'Confirmer la suppression') : t(lang, 'Supprimer')}</span>
        </button>
      </div>
    </article>
  );
}
