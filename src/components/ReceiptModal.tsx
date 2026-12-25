import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Loader2,
  MessageCircle,
  Printer,
  Share2,
  X,
} from 'lucide-react';
import {
  buildReceiptMessage,
  countOrderPieces,
  diffDaysISO,
  formatDateDisplay,
  formatLeadTimeLabel,
  formatMoney,
  isSafeImageDataUrl,
  t,
  type AtelierProfile,
  type Lang,
  type TailorOrder,
} from '../utils/tailor';
import { buildReceiptNumber, shareOrDownloadReceipt } from '../utils/receiptImage';
import { computeOrderFinancials, type OrderExtraMeta } from '../utils/atelierPro';
import { ta } from '../utils/i18nAtelier';

interface ReceiptModalProps {
  order: TailorOrder | null;
  atelierProfile: AtelierProfile;
  lang: Lang;
  todayISO: string;
  meta?: OrderExtraMeta;
  onClose: () => void;
  onOpenReminder?: (order: TailorOrder) => void;
}

export function ReceiptModal({
  order,
  atelierProfile,
  lang,
  todayISO,
  meta,
  onClose,
  onOpenReminder,
}: ReceiptModalProps) {
  const [copied, setCopied] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [notice, setNotice] = useState<{ text: string; waUrl: string | null } | null>(null);

  useEffect(() => {
    setCopied(false);
    setSharing(false);
    setDownloading(false);
    setNotice(null);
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
  const receiptNumber = buildReceiptNumber(order);
  const fin = computeOrderFinancials(order.prix, order.paye, meta);
  const adjustment =
    fin.discount > 0 || fin.savCost > 0
      ? { discount: fin.discount, savCost: fin.savCost }
      : undefined;
  const receiptText = buildReceiptMessage(order, atelierProfile, lang, todayDisplay, adjustment);
  const balance = fin.netBalance;
  const isPaid = balance === 0;
  const isOverdue = !order.livre && order.date < todayISO;
  const leadDays =
    order.dateReception && order.date ? diffDaysISO(order.dateReception, order.date) : null;
  const hasLogo = isSafeImageDataUrl(atelierProfile.logo);
  const hasFooterContacts = Boolean(
    atelierProfile.phone?.trim() ||
      atelierProfile.email?.trim() ||
      atelierProfile.address?.trim(),
  );

  const handleShareReceipt = async () => {
    if (sharing || downloading) return;
    setSharing(true);
    setNotice(null);
    try {
      const result = await shareOrDownloadReceipt(
        order,
        atelierProfile,
        lang,
        todayDisplay,
        todayISO,
        false,
        adjustment,
      );
      if (result.status === 'downloaded') {
        setNotice({
          text: t(lang, 'Reçu image téléchargé. Joignez-le dans WhatsApp.'),
          waUrl: result.waUrl,
        });
      }
    } catch {
      setNotice({ text: t(lang, 'Impossible de générer le reçu.'), waUrl: null });
    } finally {
      setSharing(false);
    }
  };

  const handleDownloadReceipt = async () => {
    if (sharing || downloading) return;
    setDownloading(true);
    setNotice(null);
    try {
      const result = await shareOrDownloadReceipt(
        order,
        atelierProfile,
        lang,
        todayDisplay,
        todayISO,
        true,
        adjustment,
      );
      if (result.status === 'downloaded') {
        setNotice({
          text: t(lang, 'Reçu image téléchargé. Joignez-le dans WhatsApp.'),
          waUrl: result.waUrl,
        });
      }
    } catch {
      setNotice({ text: t(lang, 'Impossible de générer le reçu.'), waUrl: null });
    } finally {
      setDownloading(false);
    }
  };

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0f0d]/60 backdrop-blur-[2px] p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="printable-receipt"
        className="w-full max-w-md bg-white dark:bg-[#131916] text-[#101613] dark:text-[#f1f4f2] rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] shadow-2xl overflow-hidden my-auto print:bg-white print:text-black print:border-0 print:shadow-none print:rounded-none"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#e8ede9] dark:border-[#1e2722] bg-[#f4f6f4] dark:bg-[#0d1310] no-print">
          <h2 id="receipt-modal-title" className="text-lg font-bold font-display">
            {t(lang, 'Facture / Reçu')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'Fermer')}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#4e5953] dark:text-[#a9b5ae] hover:bg-[#e8ede9] dark:hover:bg-[#1e2722] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Branded Invoice Header matching the generated PNG receipt */}
        <div className="relative bg-gradient-to-br from-[#0a3f30] via-[#0f5c46] to-[#124e3c] text-white px-6 pt-6 pb-8 text-center border-b-4 border-[#d8b268]">
          {hasLogo && (
            <div className="flex justify-center mb-3">
              <img
                src={atelierProfile.logo}
                alt={atelierProfile.name || t(lang, 'Cahier du tailleur')}
                className="h-14 w-14 rounded-xl object-contain bg-white p-1 shadow-md"
              />
            </div>
          )}
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#f0c954]">
            {t(lang, 'Facture / Reçu')}
          </p>
          <p className="mt-1 text-2xl font-bold font-display tracking-tight">
            {atelierProfile.name.trim() || t(lang, 'Cahier du tailleur')}
          </p>
          <p className="mt-1 text-xs text-white/85 font-mono-num ltr-num">
            {receiptNumber} · {todayDisplay}
          </p>

          <span
            className={`inline-block absolute left-1/2 -translate-x-1/2 -bottom-3.5 px-4 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider border-2 border-white dark:border-[#131916] shadow-sm ${
              isPaid ? 'bg-[#0f5c46] text-white' : 'bg-[#d97706] text-white'
            }`}
          >
            {isPaid ? t(lang, 'PAYÉ') : t(lang, 'ACOMPTE')}
          </span>
        </div>

        <div className="p-6 pt-7 sm:p-7 sm:pt-8 space-y-5">
          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-[#5b665f] dark:text-[#a9b5ae] print:text-black/70">
                {t(lang, 'Client')}
              </span>
              <span className="font-semibold text-end">{order.nom}</span>
            </div>
            {order.tel && (
              <div className="flex justify-between gap-4">
                <span className="text-[#5b665f] dark:text-[#a9b5ae] print:text-black/70">
                  {t(lang, 'Téléphone')}
                </span>
                <span className="font-mono-num ltr-num text-end">{order.tel}</span>
              </div>
            )}
            <div className="flex justify-between gap-4">
              <span className="text-[#5b665f] dark:text-[#a9b5ae] print:text-black/70">
                {t(lang, 'Vêtement')}
              </span>
              <span className="font-medium text-end">
                {order.habit}
                {Array.isArray(order.pieces) && order.pieces.length > 0 ? (
                  <span className="block text-xs text-[#5b665f] dark:text-[#a9b5ae] print:text-black/70">
                    {order.pieces.map((p) => `${p.qty > 1 ? `${p.qty}x ` : ''}${p.name}`).join(' · ')}
                  </span>
                ) : countOrderPieces(order) > 1 ? (
                  <span className="ms-1.5 text-xs font-mono-num text-[#5b665f] dark:text-[#a9b5ae] print:text-black/70">
                    ({countOrderPieces(order)} pcs)
                  </span>
                ) : null}
              </span>
            </div>
            {order.createdByName && (
              <div className="flex justify-between gap-4">
                <span className="text-[#5b665f] dark:text-[#a9b5ae] print:text-black/70">
                  {t(lang, 'Accepté par')}
                </span>
                <span className="font-medium text-end">{order.createdByName}</span>
              </div>
            )}
            {order.dateReception && (
              <div className="flex justify-between gap-4">
                <span className="text-[#155db0] dark:text-[#74b3fa] print:text-black/70 font-medium">
                  {t(lang, 'Date de réception')}
                </span>
                <span className="font-mono-num ltr-num font-semibold text-end text-[#155db0] dark:text-[#74b3fa] print:text-black">
                  {formatDateDisplay(order.dateReception)}
                </span>
              </div>
            )}
            {order.date && (
              <div className="flex justify-between gap-4">
                <span className="text-[#b45309] dark:text-[#fbbf24] print:text-black/70 font-medium">
                  {order.livre ? t(lang, 'Livraison') : t(lang, 'À livrer le')}
                </span>
                <span
                  className={`font-mono-num ltr-num font-semibold text-end ${
                    isOverdue
                      ? 'text-[#b92b27] dark:text-[#f27c75] print:text-black'
                      : 'text-[#b45309] dark:text-[#fbbf24] print:text-black'
                  }`}
                >
                  {formatDateDisplay(order.date)}
                </span>
              </div>
            )}
            {leadDays !== null && leadDays >= 0 && (
              <div className="flex justify-between gap-4">
                <span className="text-[#5b665f] dark:text-[#a9b5ae] print:text-black/70">
                  {t(lang, 'Délai')}
                </span>
                <span className="font-mono-num ltr-num font-semibold text-end text-[#0f5c46] dark:text-[#4dd09a] print:text-black">
                  {formatLeadTimeLabel(leadDays, lang)}
                </span>
              </div>
            )}

            <div
              className={`mt-3 rounded-xl border p-3.5 space-y-2 ${
                isPaid
                  ? 'bg-[#eff8f3] dark:bg-[#10241c] border-[#b7ddc8] dark:border-[#1f4f3c]'
                  : 'bg-[#fcf8ef] dark:bg-[#241f14] border-[#e6d3ab] dark:border-[#4b3e24]'
              }`}
            >
              <div className="flex justify-between gap-4">
                <span className="text-[#4e5953] dark:text-[#c7d2cb] print:text-black/70">
                  {t(lang, 'Prix')}
                </span>
                <span className="font-mono-num font-medium ltr-num">{formatMoney(order.prix)}</span>
              </div>
              {fin.discount > 0 && (
                <div className="flex justify-between gap-4">
                  <span className="text-[#0f5c46] dark:text-[#36c18b] print:text-black/70">
                    {ta(lang, 'discountLabel')}
                  </span>
                  <span className="font-mono-num font-medium text-[#0f5c46] dark:text-[#36c18b] ltr-num">
                    -{formatMoney(fin.discount)}
                  </span>
                </div>
              )}
              {fin.savCost > 0 && (
                <div className="flex justify-between gap-4">
                  <span className="text-[#8c641c] dark:text-[#d8b268] print:text-black/70">
                    SAV
                  </span>
                  <span className="font-mono-num font-medium text-[#8c641c] dark:text-[#d8b268] ltr-num">
                    +{formatMoney(fin.savCost)}
                  </span>
                </div>
              )}
              {(fin.discount > 0 || fin.savCost > 0) && (
                <div className="flex justify-between gap-4 font-semibold">
                  <span className="text-[#101613] dark:text-[#f1f4f2] print:text-black">
                    {ta(lang, 'netTotalLabel')}
                  </span>
                  <span className="font-mono-num ltr-num">{formatMoney(fin.netTotal)}</span>
                </div>
              )}
              {order.dernier && (
                <div className="flex justify-between gap-4">
                  <span className="text-[#5b665f] dark:text-[#a9b5ae] print:text-black/70">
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
                <span className="font-medium text-[#0f5c46] dark:text-[#36c18b] print:text-black/70">
                  {t(lang, 'Total versé')}
                </span>
                <span className="font-mono-num font-semibold text-[#0f5c46] dark:text-[#36c18b] print:text-black ltr-num">
                  {formatMoney(order.paye)}
                </span>
              </div>
              <div className="flex justify-between gap-4 pt-2.5 border-t border-dashed border-[#c8d3cc] dark:border-[#394840] print:border-black/30 text-base font-bold">
                <span>{balance > 0 ? t(lang, 'Reste à payer') : t(lang, 'Tout est payé')}</span>
                <span
                  className={`font-mono-num ltr-num ${
                    balance > 0
                      ? 'text-[#8c641c] dark:text-[#d8b268] print:text-black'
                      : 'text-[#0f5c46] dark:text-[#36c18b] print:text-black'
                  }`}
                >
                  {formatMoney(balance)}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-dashed border-[#dfe5e0] dark:border-[#2a3630] print:border-black/25 text-center space-y-1">
            <p className="text-sm font-display italic font-medium text-[#101613] dark:text-[#f1f4f2] print:text-black">
              {t(lang, 'Merci')}
            </p>
            {hasFooterContacts && (
              <div className="pt-1 text-xs text-[#5b665f] dark:text-[#a9b5ae] print:text-black/70 space-y-0.5">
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

        <div className="px-5 py-4 bg-[#f4f6f4] dark:bg-[#0d1310] border-t border-[#e8ede9] dark:border-[#1e2722] space-y-2.5 no-print">
          {notice && (
            <div className="rounded-xl border border-[#b7ddc8] dark:border-[#1f4f3c] bg-[#eff8f3] dark:bg-[#10241c] px-3.5 py-2.5 text-xs text-[#0b4a38] dark:text-[#7ee0b4] flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium">{notice.text}</span>
              {notice.waUrl && (
                <a
                  href={notice.waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-bold underline underline-offset-2 whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{t(lang, 'Ouvrir WhatsApp')}</span>
                </a>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={sharing || downloading}
              onClick={() => void handleShareReceipt()}
              className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap disabled:opacity-60"
            >
              {sharing ? (
                <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
              ) : (
                <Share2 className="w-4 h-4 shrink-0" />
              )}
              <span>{sharing ? t(lang, 'Génération du reçu...') : t(lang, 'Envoyer le reçu')}</span>
            </button>

            <button
              type="button"
              disabled={sharing || downloading}
              onClick={() => void handleDownloadReceipt()}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-sm font-semibold text-[#101613] dark:text-[#f1f4f2] flex items-center justify-center gap-2 hover:bg-[#ebefec] dark:hover:bg-[#1e2722] transition-colors whitespace-nowrap disabled:opacity-60"
            >
              {downloading ? (
                <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
              ) : (
                <Download className="w-4 h-4 shrink-0" />
              )}
              <span>PNG</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-sm font-medium text-[#101613] dark:text-[#f1f4f2] flex items-center justify-center gap-2 hover:bg-[#ebefec] dark:hover:bg-[#1e2722] transition-colors whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              <span>{t(lang, 'Imprimer')}</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {onOpenReminder && (balance > 0 || !order.livre) && (
              <button
                type="button"
                onClick={() => onOpenReminder(order)}
                className="flex-1 min-h-[40px] px-3.5 py-2 rounded-xl border border-[#e3d4b5] dark:border-[#4b3e24] bg-[#f7f1e3] dark:bg-[#262116] text-xs font-semibold text-[#8c641c] dark:text-[#d8b268] hover:bg-[#f3ebda] dark:hover:bg-[#2d2618] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{balance === 0 ? t(lang, 'Tenue prête') : t(lang, 'Rappel WhatsApp')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-xs font-medium text-[#4e5953] dark:text-[#a9b5ae] flex items-center justify-center gap-1.5 hover:bg-[#ebefec] dark:hover:bg-[#1e2722] transition-colors whitespace-nowrap"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-[#0f5c46] dark:text-[#36c18b]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copied ? t(lang, 'Copié') : t(lang, 'Copier')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
