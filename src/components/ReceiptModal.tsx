import { useEffect, useState } from 'react';
import { Check, Copy, MessageCircle, Printer, X } from 'lucide-react';
import {
  buildReceiptMessage,
  buildWhatsAppUrl,
  formatMoney,
  t,
  type Lang,
  type TailorOrder,
} from '../utils/tailor';

interface ReceiptModalProps {
  order: TailorOrder | null;
  atelier: string;
  lang: Lang;
  onClose: () => void;
}

export function ReceiptModal({ order, atelier, lang, onClose }: ReceiptModalProps) {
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
  const receiptText = buildReceiptMessage(order, atelier, lang, todayDisplay);
  const waUrl = buildWhatsAppUrl(order.tel, receiptText);
  const balance = Math.max(0, order.prix - order.paye);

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c1d29]/55 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="printable-receipt"
        className="w-full max-w-md bg-white dark:bg-[#132b3b] text-[#0f2d42] dark:text-[#e6f4fc] rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#d9e6f0] dark:border-[#24445a] no-print">
          <h2 id="receipt-modal-title" className="text-lg font-bold">
            {t(lang, 'Reçu')}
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
          <div className="text-center border-b border-dashed border-[#c9dceb] dark:border-[#2e526b] pb-4">
            <p className="text-xl font-bold font-display">
              {atelier.trim() || t(lang, 'Cahier du tailleur')}
            </p>
            <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] mt-1">
              {t(lang, 'Reçu')} · <span className="font-mono-num ltr-num">{todayDisplay}</span>
            </p>
          </div>

          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-[#4b677d] dark:text-[#9dbdd2]">{t(lang, 'Client')}</span>
              <span className="font-semibold text-end">{order.nom}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[#4b677d] dark:text-[#9dbdd2]">{t(lang, 'Vêtement')}</span>
              <span className="font-medium text-end">{order.habit}</span>
            </div>
            <div className="flex justify-between gap-4 pt-2 border-t border-[#e5eff6] dark:border-[#1f3c50]">
              <span className="text-[#4b677d] dark:text-[#9dbdd2]">{t(lang, 'Prix')}</span>
              <span className="font-mono-num font-medium ltr-num">{formatMoney(order.prix)}</span>
            </div>
            {order.dernier && (
              <div className="flex justify-between gap-4">
                <span className="text-[#4b677d] dark:text-[#9dbdd2]">
                  {t(lang, 'Dernier paiement')} (<span className="ltr-num">{order.dernier.j}</span>)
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

          <p className="text-center text-sm text-[#4b677d] dark:text-[#9dbdd2]">
            {t(lang, 'Merci')}
          </p>
        </div>

        <div className="px-5 py-4 bg-[#f4f8fb] dark:bg-[#0e2230] border-t border-[#d9e6f0] dark:border-[#24445a] flex flex-wrap gap-2 no-print">
          {waUrl && (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{t(lang, 'Envoyer le reçu')}</span>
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
