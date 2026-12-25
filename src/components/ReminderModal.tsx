import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarCheck,
  Check,
  Copy,
  Download,
  Loader2,
  MessageCircle,
  RotateCcw,
  Share2,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import {
  buildWhatsAppUrl,
  isSafeImageDataUrl,
  t,
  type AtelierProfile,
  type Lang,
  type TailorOrder,
} from '../utils/tailor';
import {
  buildSpecialReminderData,
  shareOrDownloadReminderCard,
  suggestReminderScenario,
  suggestReminderTone,
  type ReminderScenario,
  type ReminderTone,
} from '../utils/reminderCard';

interface ReminderModalProps {
  order: TailorOrder | null;
  atelierProfile: AtelierProfile;
  lang: Lang;
  todayISO: string;
  onClose: () => void;
}

const SCENARIO_STYLES: Record<
  ReminderScenario,
  {
    headerClass: string;
    eyebrowClass: string;
    badgeClass: string;
    panelClass: string;
    accentBarClass: string;
    amountClass: string;
    progressClass: string;
    tabActiveClass: string;
  }
> = {
  payment: {
    headerClass: 'from-[#4f350c] via-[#8c641c] to-[#6a4811] border-[#f0c954]',
    eyebrowClass: 'text-[#fae09e]',
    badgeClass: 'bg-[#b45309] text-white',
    panelClass: 'bg-[#fcf8ef] dark:bg-[#241f14] border-[#e6d3ab] dark:border-[#4b3e24]',
    accentBarClass: 'bg-[#d8b268]',
    amountClass: 'text-[#785012] dark:text-[#e8c474]',
    progressClass: 'bg-[#b45309] dark:bg-[#d8b268]',
    tabActiveClass:
      'border-[#b45309] bg-[#fcf8ef] text-[#785012] dark:border-[#d8b268] dark:bg-[#2a2213] dark:text-[#f0c954]',
  },
  urgent: {
    headerClass: 'from-[#4c1414] via-[#7f1d1d] to-[#5a1616] border-[#e5b96b]',
    eyebrowClass: 'text-[#f6d591]',
    badgeClass: 'bg-[#b92b27] text-white',
    panelClass: 'bg-[#fdf4f3] dark:bg-[#271515] border-[#ebc7c5] dark:border-[#5b2927]',
    accentBarClass: 'bg-[#e5b96b]',
    amountClass: 'text-[#991b1b] dark:text-[#f27c75]',
    progressClass: 'bg-[#b92b27] dark:bg-[#f27c75]',
    tabActiveClass:
      'border-[#b92b27] bg-[#fdf4f3] text-[#991b1b] dark:border-[#f27c75] dark:bg-[#2e1717] dark:text-[#f7a19c]',
  },
  ready: {
    headerClass: 'from-[#07392b] via-[#0f5c46] to-[#0b4635] border-[#d8b268]',
    eyebrowClass: 'text-[#f0c954]',
    badgeClass: 'bg-[#0f5c46] text-white',
    panelClass: 'bg-[#eff8f3] dark:bg-[#10241c] border-[#b7ddc8] dark:border-[#1f4f3c]',
    accentBarClass: 'bg-[#d8b268]',
    amountClass: 'text-[#0b4a38] dark:text-[#5ad4a1]',
    progressClass: 'bg-[#0f5c46] dark:bg-[#36c18b]',
    tabActiveClass:
      'border-[#0f5c46] bg-[#eff8f3] text-[#0b4a38] dark:border-[#36c18b] dark:bg-[#10291f] dark:text-[#6ee0b0]',
  },
  today: {
    headerClass: 'from-[#0e325c] via-[#155db0] to-[#124684] border-[#e8c474]',
    eyebrowClass: 'text-[#f5d68a]',
    badgeClass: 'bg-[#155db0] text-white',
    panelClass: 'bg-[#f0f6fc] dark:bg-[#111f2e] border-[#bfd7f2] dark:border-[#24466b]',
    accentBarClass: 'bg-[#e8c474]',
    amountClass: 'text-[#124684] dark:text-[#7ab6fa]',
    progressClass: 'bg-[#155db0] dark:bg-[#5ca4f7]',
    tabActiveClass:
      'border-[#155db0] bg-[#f0f6fc] text-[#124684] dark:border-[#5ca4f7] dark:bg-[#122438] dark:text-[#8cc1fc]',
  },
};

export function ReminderModal({
  order,
  atelierProfile,
  lang,
  todayISO,
  onClose,
}: ReminderModalProps) {
  const [scenario, setScenario] = useState<ReminderScenario>('payment');
  const [tone, setTone] = useState<ReminderTone>('pro');
  const [customMessage, setCustomMessage] = useState('');
  const [isEdited, setIsEdited] = useState(false);
  const [copied, setCopied] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [notice, setNotice] = useState<{ text: string; waUrl: string | null } | null>(null);

  useEffect(() => {
    if (!order) return;
    const nextScenario = suggestReminderScenario(order, todayISO);
    const nextTone = suggestReminderTone(nextScenario);
    setScenario(nextScenario);
    setTone(nextTone);
    setIsEdited(false);
    setCustomMessage('');
    setCopied(false);
    setSharing(false);
    setDownloading(false);
    setNotice(null);
  }, [order, todayISO]);

  useEffect(() => {
    if (!order) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [order, onClose]);

  const cardData = useMemo(() => {
    if (!order) return null;
    return buildSpecialReminderData(order, atelierProfile, lang, todayISO, scenario, tone);
  }, [order, atelierProfile, lang, todayISO, scenario, tone]);

  if (!order || !cardData) return null;

  const activeStyle = SCENARIO_STYLES[scenario];
  const effectiveMessage = isEdited ? customMessage : cardData.whatsappMessage;
  const waSendUrl = buildWhatsAppUrl(order.tel, effectiveMessage);
  const hasLogo = isSafeImageDataUrl(atelierProfile.logo);

  const scenarios: Array<{
    id: ReminderScenario;
    label: string;
    Icon: typeof Wallet;
  }> = [
    { id: 'urgent', label: t(lang, 'Relance urgente'), Icon: AlertTriangle },
    { id: 'payment', label: t(lang, 'Relance douce'), Icon: Wallet },
    { id: 'today', label: t(lang, 'Rappel du jour'), Icon: CalendarCheck },
    { id: 'ready', label: t(lang, 'Tenue prête'), Icon: Sparkles },
  ];

  const tones: Array<{ id: ReminderTone; label: string }> = [
    { id: 'soft', label: t(lang, 'Doux') },
    { id: 'pro', label: t(lang, 'Professionnel') },
    { id: 'firm', label: t(lang, 'Ferme') },
  ];

  const handleSelectScenario = (next: ReminderScenario) => {
    setScenario(next);
    setTone(suggestReminderTone(next));
    setIsEdited(false);
    setCustomMessage('');
    setNotice(null);
  };

  const handleSelectTone = (next: ReminderTone) => {
    setTone(next);
    setIsEdited(false);
    setCustomMessage('');
    setNotice(null);
  };

  const handleResetMessage = () => {
    setIsEdited(false);
    setCustomMessage('');
  };

  const handleShareCard = async (forceDownload = false) => {
    if (sharing || downloading) return;
    if (forceDownload) setDownloading(true);
    else setSharing(true);
    setNotice(null);
    try {
      const result = await shareOrDownloadReminderCard(
        order,
        atelierProfile,
        lang,
        todayISO,
        scenario,
        tone,
        effectiveMessage,
        forceDownload,
      );
      if (result.status === 'downloaded') {
        setNotice({
          text: t(lang, 'Carte de relance téléchargée. Joignez-la dans WhatsApp.'),
          waUrl: result.waUrl,
        });
      }
    } catch {
      setNotice({ text: t(lang, 'Impossible de générer la carte.'), waUrl: null });
    } finally {
      setSharing(false);
      setDownloading(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(effectiveMessage);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0f0d]/65 backdrop-blur-[3px] p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reminder-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[92dvh] flex flex-col bg-white dark:bg-[#131916] text-[#101613] dark:text-[#f1f4f2] rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] shadow-2xl overflow-hidden my-auto">
        {/* Top Studio Bar */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#e8ede9] dark:border-[#1e2722] bg-[#f4f6f4] dark:bg-[#0d1310] shrink-0">
          <div className="min-w-0">
            <h2 id="reminder-modal-title" className="text-lg font-bold font-display flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#a87e34] dark:text-[#d8b268] shrink-0" />
              <span className="truncate">{t(lang, 'Studio de relance')}</span>
            </h2>
            <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] truncate">
              {order.nom} · {order.habit}
              {order.tel ? <span className="ms-1.5 font-mono-num ltr-num">({order.tel})</span> : null}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'Fermer')}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#4e5953] dark:text-[#a9b5ae] hover:bg-[#e8ede9] dark:hover:bg-[#1e2722] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main Studio Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
            {/* LEFT: Live Couture Reminder Card Preview */}
            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#101613] shadow-lg overflow-hidden">
                {/* Gradient Couture Header */}
                <div
                  className={`relative bg-gradient-to-br ${activeStyle.headerClass} text-white px-5 pt-5 pb-8 text-center border-b-4`}
                >
                  <div className="absolute inset-2.5 rounded-xl border border-[#f0c954]/25 pointer-events-none" />
                  {hasLogo && (
                    <div className="flex justify-center mb-2.5 relative">
                      <img
                        src={atelierProfile.logo}
                        alt={cardData.shopName}
                        className="h-12 w-12 rounded-xl object-contain bg-white p-1 shadow-md"
                      />
                    </div>
                  )}
                  <p className={`text-[10px] font-bold uppercase tracking-[0.2em] ${activeStyle.eyebrowClass}`}>
                    {cardData.eyebrow}
                  </p>
                  <p className="mt-1 text-xl sm:text-2xl font-bold font-display tracking-tight">
                    {cardData.shopName}
                  </p>
                  <p className="mt-0.5 text-xs text-white/85">{cardData.headline}</p>

                  <span
                    className={`inline-block absolute left-1/2 -translate-x-1/2 -bottom-3.5 px-4 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider border-2 border-white dark:border-[#101613] shadow-sm whitespace-nowrap ${activeStyle.badgeClass}`}
                  >
                    {cardData.badgeText}
                  </span>
                </div>

                {/* Card Body */}
                <div className="px-5 pt-8 pb-5 space-y-4">
                  <div className="text-center space-y-0.5">
                    <p className="text-xs font-semibold text-[#5b665f] dark:text-[#98a69e]">
                      {cardData.clientName}
                    </p>
                    <p className="text-lg sm:text-xl font-bold font-display text-[#101613] dark:text-[#f1f4f2] leading-snug">
                      {cardData.garment}
                    </p>
                    {cardData.piecesSummary && (
                      <p className="text-[11px] text-[#6c7770] dark:text-[#8ea095]">
                        {cardData.piecesSummary}
                      </p>
                    )}
                  </div>

                  {/* Gold Diamond Stitch Rule */}
                  <div className="flex items-center justify-center gap-2.5">
                    <span className="h-px w-12 bg-[#d8b268]/70" />
                    <span className="w-2 h-2 rotate-45 bg-[#d8b268]" />
                    <span className="h-px w-12 bg-[#d8b268]/70" />
                  </div>

                  {/* Framed Personal Message Quote */}
                  <div className={`relative rounded-xl border p-3.5 ps-4 overflow-hidden ${activeStyle.panelClass}`}>
                    <span className={`absolute top-2.5 bottom-2.5 start-0 w-1 rounded-e ${activeStyle.accentBarClass}`} />
                    <p className="text-xs sm:text-[13px] leading-relaxed text-[#1d2621] dark:text-[#e6ece8] text-center">
                      {cardData.cardMessage}
                    </p>
                  </div>

                  {/* Compact Dates Strip */}
                  {(cardData.receptionDate || cardData.deliveryDate || cardData.leadTimeLabel) && (
                    <div className="grid grid-cols-3 gap-2">
                      {cardData.receptionDate && (
                        <div className="rounded-xl border border-[#e5e9e6] dark:border-[#232d28] bg-[#f6f7f5] dark:bg-[#171f1b] px-2 py-2 text-center">
                          <span className="block text-[10px] font-semibold text-[#5b665f] dark:text-[#98a69e] truncate">
                            {cardData.receptionLabel}
                          </span>
                          <span className="block mt-0.5 text-xs font-bold font-mono-num ltr-num text-[#155db0] dark:text-[#74b3fa]">
                            {cardData.receptionDate}
                          </span>
                        </div>
                      )}
                      {cardData.deliveryDate && (
                        <div className="rounded-xl border border-[#e5e9e6] dark:border-[#232d28] bg-[#f6f7f5] dark:bg-[#171f1b] px-2 py-2 text-center">
                          <span className="block text-[10px] font-semibold text-[#5b665f] dark:text-[#98a69e] truncate">
                            {cardData.deliveryLabel}
                          </span>
                          <span
                            className={`block mt-0.5 text-xs font-bold font-mono-num ltr-num ${
                              cardData.overdueDays > 0
                                ? 'text-[#b92b27] dark:text-[#f27c75]'
                                : 'text-[#b45309] dark:text-[#fbbf24]'
                            }`}
                          >
                            {cardData.deliveryDate}
                          </span>
                        </div>
                      )}
                      {cardData.leadTimeLabel && (
                        <div className="rounded-xl border border-[#e5e9e6] dark:border-[#232d28] bg-[#f6f7f5] dark:bg-[#171f1b] px-2 py-2 text-center">
                          <span className="block text-[10px] font-semibold text-[#5b665f] dark:text-[#98a69e] truncate">
                            {cardData.leadTimeHeading}
                          </span>
                          <span className="block mt-0.5 text-xs font-bold font-mono-num ltr-num text-[#0f5c46] dark:text-[#4dd09a]">
                            {cardData.leadTimeLabel}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Payment Progress & Balance Box */}
                  <div className="rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f8f6] dark:bg-[#161e1a] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-[#4e5953] dark:text-[#b4c0b9]">
                        {cardData.paidLabel} ({cardData.paidPercent}%)
                      </span>
                      <span className="font-mono-num ltr-num font-semibold text-[#101613] dark:text-[#f1f4f2]">
                        {cardData.paidValue} / {cardData.priceValue}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#e0e6e1] dark:bg-[#232d28] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${activeStyle.progressClass}`}
                        style={{ width: `${cardData.paidPercent}%` }}
                      />
                    </div>
                    <div className="pt-1 flex items-baseline justify-between gap-2">
                      <span className={`text-sm font-extrabold ${activeStyle.amountClass}`}>
                        {cardData.balanceLabel}
                      </span>
                      <span className={`text-lg font-extrabold font-mono-num ltr-num ${activeStyle.amountClass}`}>
                        {cardData.isPaid ? '0 F' : cardData.balanceValue}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT: Scenario Picker, Tone & Editable WhatsApp Message */}
            <div className="lg:col-span-6 space-y-4">
              {/* Scenario Picker (2x2 clean cards, zero overlap) */}
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[#5b665f] dark:text-[#98a69e]">
                  {t(lang, 'Rappel WhatsApp')}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {scenarios.map(({ id, label, Icon }) => {
                    const active = scenario === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => handleSelectScenario(id)}
                        className={`min-h-[48px] px-3 py-2.5 rounded-xl border text-start flex items-center gap-2 text-xs sm:text-sm font-semibold transition-all ${
                          active
                            ? `${SCENARIO_STYLES[id].tabActiveClass} shadow-xs`
                            : 'border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#19211d] text-[#3a453f] dark:text-[#c7d2cb] hover:bg-[#f4f6f4] dark:hover:bg-[#1f2924]'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tone Segmented Selector */}
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[#5b665f] dark:text-[#98a69e]">
                  {t(lang, 'Ton du message')}
                </p>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#eef1ee] dark:bg-[#0d1310] border border-[#dfe5e0] dark:border-[#232d28]">
                  {tones.map((item) => {
                    const active = tone === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectTone(item.id)}
                        className={`min-h-[38px] px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap truncate ${
                          active
                            ? 'bg-white dark:bg-[#1b241f] text-[#0f5c46] dark:text-[#d8b268] shadow-xs'
                            : 'text-[#5b665f] dark:text-[#98a69e] hover:text-[#101613] dark:hover:text-[#f1f4f2]'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Editable WhatsApp Message */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="reminder-custom-message"
                    className="text-xs font-bold uppercase tracking-wider text-[#5b665f] dark:text-[#98a69e]"
                  >
                    {t(lang, 'Message personnalisé')}
                  </label>
                  {isEdited && (
                    <button
                      type="button"
                      onClick={handleResetMessage}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#8c641c] dark:text-[#d8b268] hover:underline"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{t(lang, 'Réinitialiser le message')}</span>
                    </button>
                  )}
                </div>
                <textarea
                  id="reminder-custom-message"
                  rows={8}
                  value={effectiveMessage}
                  onChange={(e) => {
                    setIsEdited(true);
                    setCustomMessage(e.target.value);
                  }}
                  className="w-full rounded-2xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f8faf8] dark:bg-[#0d1310] px-3.5 py-3 text-xs sm:text-sm leading-relaxed text-[#101613] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#0f5c46] dark:focus:ring-[#d8b268] resize-y"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Action Bar */}
        <div className="px-4 sm:px-6 py-4 bg-[#f4f6f4] dark:bg-[#0d1310] border-t border-[#e8ede9] dark:border-[#1e2722] space-y-2.5 shrink-0">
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

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
            <button
              type="button"
              disabled={sharing || downloading}
              onClick={() => void handleShareCard(false)}
              className="w-full sm:w-auto sm:flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap disabled:opacity-60 shadow-xs"
            >
              {sharing ? (
                <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
              ) : (
                <Share2 className="w-4 h-4 shrink-0" />
              )}
              <span>
                {sharing ? t(lang, 'Génération de la carte...') : t(lang, 'Partager la carte')}
              </span>
            </button>

            {waSendUrl && (
              <a
                href={waSendUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto sm:flex-1 min-h-[44px] px-4 py-2 rounded-xl border border-[#b9decb] dark:border-[#1f4f3c] bg-[#ebf4f0] dark:bg-[#10241c] text-[#0f5c46] dark:text-[#36c18b] hover:bg-[#dceee5] dark:hover:bg-[#163126] text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>{t(lang, 'Envoyer sur WhatsApp')}</span>
              </a>
            )}

            <div className="grid grid-cols-2 sm:flex items-center gap-2">
              <button
                type="button"
                disabled={sharing || downloading}
                onClick={() => void handleShareCard(true)}
                aria-label="PNG"
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-sm font-semibold text-[#101613] dark:text-[#f1f4f2] flex items-center justify-center gap-1.5 hover:bg-[#ebefec] dark:hover:bg-[#1e2722] transition-colors whitespace-nowrap disabled:opacity-60"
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
                onClick={handleCopy}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-sm font-medium text-[#4e5953] dark:text-[#a9b5ae] flex items-center justify-center gap-1.5 hover:bg-[#ebefec] dark:hover:bg-[#1e2722] transition-colors whitespace-nowrap"
              >
                {copied ? (
                  <Check className="w-4 h-4 text-[#0f5c46] dark:text-[#36c18b]" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                <span>{copied ? t(lang, 'Copié') : t(lang, 'Copier')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
