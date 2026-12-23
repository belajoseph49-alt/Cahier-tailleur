import { useEffect, useState } from 'react';
import { Check, Copy, MessageCircle, Printer, X } from 'lucide-react';
import {
  buildReceiptMessage,
  buildReminderMessage,
  buildWhatsAppUrl,
  countOrderPieces,
  formatDateDisplay,
  formatMoney,
  isSafeImageDataUrl,
  t,
  type AtelierProfile,
  type Lang,
  type TailorOrder,
} from '../utils/tailor';

interface ReceiptModalProps {
  order: TailorOrder | null;
  atelierProfile: AtelierProfile;
  lang: Lang;
  todayISO: string;
  onClose: () => void;
}

export function ReceiptModal({
  order,
  atelierProfile,
  lang,
  todayISO,
  onClose,
}: ReceiptModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [order]);

  useEffect(() => {
    if (!order) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [order, onClose]);

  if (!order) return null;

  const todayDisplay = new Date().toLocaleDateString('fr-FR');
  const receiptText = buildReceiptMessage(order, atelierProfile, lang, todayDisplay);
  const reminderText = buildReminderMessage(order, atelierProfile, lang, todayISO);
  const waReceiptUrl = buildWhatsAppUrl(order.tel, receiptText);
  const waReminderUrl = buildWhatsAppUrl(order.tel, reminderText);
  const balance = Math.max(0, order.prix - order.paye);
  const isOverdue = !order.livre && order.date < todayISO;
  const hasLogo = isSafeImageDataUrl(atelierProfile.logo);
  const hasFooterContacts = Boolean(
    atelierProfile.phone?.trim() ||
      atelierProfile.email?.trim() ||
      atelierProfile.address?.trim(),
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(receiptText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c1d29]/55 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="printable-receipt"
        className="w-full max-w-md bg-white dark:bg-[#132b3b] text-[#0f2d42] dark:text-[#e6f4fc] rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] shadow-2xl overflow-hidden my-auto"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#d9e6f0] dark:border-[#24445a] no-print">
          <h2 id="receipt-modal-title" className="text-lg font-bold">
            {t(lang, 'Facture / Reçu')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'Fermer')}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#4b677d] dark:text-[#9dbdd2] hover:bg-[#eef5fa] dark:hover:bg-[#1c394d]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Branded Invoice Header (Logo + Workshop Name) */}
          <div className="text-center border-b border-dashed border-[#c9dceb] dark:border-[#2e526b] pb-4 space-y-2">
            {hasLogo && (
              <div className="flex justify-center">
                <img
                  src={atelierProfile.logo}
                  alt={atelierProfile.name || t(lang, 'Cahier du tailleur')}
                  className="h-16 w-16 rounded-xl object-contain border border-[#dce8f1] dark:border-[#2a4a60] bg-white p-1"
                />
              </div>
            )}
            <p className="text-xl font-bold font-display">
              {atelierProfile.name.trim() || t(lang, 'Cahier du tailleur')}
            </p>
            <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2]">
              {t(lang, 'Facture / Reçu')} ·{' '}
              <span className="font-mono-num ltr-num">{todayDisplay}</span>
            </p>
          </div>

          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-[#4b677d] dark:text-[#9dbdd2]">{t(lang, 'Client')}</span>
              <span className="font-semibold text-end">{order.nom}</span>
            </div>
            {order.tel && (
              <div className="flex justify-between gap-4">
                <span className="text-[#4b677d] dark:text-[#9dbdd2]">{t(lang, 'Téléphone')}</span>
                <span className="font-mono-num ltr-num text-end">{order.tel}</span>
              </div>
            )}
            <div className="flex justify-between gap-4">
              <span className="text-[#4b677d] dark:text-[#9dbdd2]">{t(lang, 'Vêtement')}</span>
              <span className="font-medium text-end">
                {order.habit}
                {Array.isArray(order.pieces) && order.pieces.length > 0 ? (
                  <span className="block text-xs text-[#4b677d] dark:text-[#9dbdd2]">
                    {order.pieces.map((p) => `${p.qty > 1 ? `${p.qty}x ` : ''}${p.name}`).join(' · ')}
                  </span>
                ) : countOrderPieces(order) > 1 ? (
                  <span className="ms-1.5 text-xs font-mono-num text-[#4b677d] dark:text-[#9dbdd2]">
                    ({countOrderPieces(order)} pcs)
                  </span>
                ) : null}
              </span>
            </div>
            {order.createdByName && (
              <div className="flex justify-between gap-4">
                <span className="text-[#4b677d] dark:text-[#9dbdd2]">
                  {t(lang, 'Accepté par')}
                </span>
                <span className="font-medium text-end">{order.createdByName}</span>
              </div>
            )}
            {!order.livre && order.date && (
              <div className="flex justify-between gap-4">
                <span className="text-[#4b677d] dark:text-[#9dbdd2]">{t(lang, 'À livrer le')}</span>
                <span
                  className={`font-mono-num ltr-num font-medium text-end ${
                    isOverdue ? 'text-[#b42318] dark:text-[#ff9d9d]' : ''
                  }`}
                >
                  {formatDateDisplay(order.date)}
                </span>
              </div>
            )}
            <div className="flex justify-between gap-4 pt-2 border-t border-[#e5eff6] dark:border-[#1f3c50]">
              <span className="text-[#4b677d] dark:text-[#9dbdd2]">{t(lang, 'Prix')}</span>
              <span className="font-mono-num font-medium ltr-num">{formatMoney(order.prix)}</span>
            </div>
            {order.dernier && (
              <div className="flex justify-between gap-4">
                <span className="text-[#4b677d] dark:text-[#9dbdd2]">
                  {t(lang, 'Dernier paiement')} (<span className="ltr-num">{order.dernier.j}</span>)
                  {order.dernier.par && (
                    <span className="block text-[11px]">
                      {t(lang, 'Encaissé par')} : {order.dernier.par}
                    </span>
                  )}
                </span>
                <span className="font-mono-num ltr-num">{formatMoney(order.dernier.v)}</span>
              </div>
            )}
            <div className="flex justify-between gap-4">
              <span className="text-[#4b677d] dark:text-[#9dbdd2]">{t(lang, 'Total versé')}</span>
              <span className="font-mono-num font-semibold text-[#067647] dark:text-[#6ce9a6] ltr-num">
                {formatMoney(order.paye)}
              </span>
            </div>
            <div className="flex justify-between gap-4 pt-2 border-t border-dashed border-[#c9dceb] dark:border-[#2e526b] text-base font-bold">
              <span>{balance > 0 ? t(lang, 'Reste à payer') : t(lang, 'Tout est payé')}</span>
              <span className="font-mono-num ltr-num">{formatMoney(balance)}</span>
            </div>
          </div>

          <div className="pt-3 border-t border-dashed border-[#c9dceb] dark:border-[#2e526b] text-center space-y-1">
            <p className="text-sm font-medium text-[#0f2d42] dark:text-[#e6f4fc]">
              {t(lang, 'Merci')}
            </p>
            {hasFooterContacts && (
              <div className="pt-1 text-xs text-[#4b677d] dark:text-[#9dbdd2] space-y-0.5">
                {atelierProfile.phone?.trim() && (
                  <p>
                    <span className="font-mono-num ltr-num">{atelierProfile.phone.trim()}</span>
                  </p>
                )}
                {atelierProfile.email?.trim() && (
                  <p className="break-all">{atelierProfile.email.trim()}</p>
                )}
                {atelierProfile.address?.trim() && <p>{atelierProfile.address.trim()}</p>}
              </div>
            )}
          </div>
        </div>

        <div className="px-5 py-4 bg-[#f4f8fb] dark:bg-[#0e2230] border-t border-[#d9e6f0] dark:border-[#24445a] flex flex-wrap gap-2 no-print">
          {waReceiptUrl && (
            <a
              href={waReceiptUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>{t(lang, 'Envoyer le reçu')}</span>
            </a>
          )}
          {waReminderUrl && balance > 0 && (
            <a
              href={waReminderUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[#b9d9ea] dark:border-[#2f5b77] bg-white dark:bg-[#132b3b] text-sm font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#eef7fd] dark:hover:bg-[#1b3a4e] flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>{t(lang, 'Rappel WhatsApp')}</span>
            </a>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-sm font-medium flex items-center justify-center gap-2 hover:bg-[#eef5fa] dark:hover:bg-[#1c394d] transition-colors whitespace-nowrap"
          >
            {copied ? <Check className="w-4 h-4 text-[#067647]" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? t(lang, 'Copié') : t(lang, 'Copier')}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-sm font-medium flex items-center justify-center gap-2 hover:bg-[#eef5fa] dark:hover:bg-[#1c394d] transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>{t(lang, 'Imprimer')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
