import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Download,
  ExternalLink,
  ImagePlus,
  LogIn,
  Share,
  Smartphone,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  formatMoney,
  isSafeImageDataUrl,
  REGISTRATION_FEE,
  t,
  type Lang,
} from '../utils/tailor';
import { ts, tsf } from '../utils/i18nScreens';
import { ApkDownloadLink } from './ApkDownloadLink';

export interface QuickWorkshopSetupPayload {
  name: string;
  phone: string;
  logo?: string;
  country: string;
  city: string;
  neighborhood: string;
}

interface InstallConnectModalProps {
  lang?: Lang;
  open: boolean;
  prefillEmail?: string;
  referralCode?: string;
  apkUrl?: string;
  isSignedIn: boolean;
  needsWorkshopSetup?: boolean;
  initialWorkshopName?: string;
  initialWorkshopPhone?: string;
  initialWorkshopLogo?: string;
  onSaveWorkshopQuick?: (payload: QuickWorkshopSetupPayload) => Promise<void>;
  onClose: () => void;
  onContinueToLogin: () => void;
}

async function compressWorkshopLogo(file: File): Promise<string | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const maxDim = 240;
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const png = canvas.toDataURL('image/png');
    if (isSafeImageDataUrl(png)) return png;
    const jpeg = canvas.toDataURL('image/jpeg', 0.82);
    return isSafeImageDataUrl(jpeg) ? jpeg : null;
  } catch {
    return null;
  }
}

export function InstallConnectModal({
  lang = 'fr',
  open,
  prefillEmail = '',
  referralCode = '',
  apkUrl = '',
  isSignedIn,
  needsWorkshopSetup = false,
  initialWorkshopName = '',
  initialWorkshopPhone = '',
  initialWorkshopLogo = '',
  onSaveWorkshopQuick,
  onClose,
  onContinueToLogin,
}: InstallConnectModalProps) {
  const { isInstallable, isInstalled, isIOS, isAndroid, isInAppBrowser, install } =
    usePWAInstall();
  const [justInstalled, setJustInstalled] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [apkTriggered, setApkTriggered] = useState(false);
  const [showManualHint, setShowManualHint] = useState(false);
  const [workshopName, setWorkshopName] = useState(initialWorkshopName);
  const [workshopPhone, setWorkshopPhone] = useState(initialWorkshopPhone);
  const [workshopLogo, setWorkshopLogo] = useState(initialWorkshopLogo);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [workshopCountry, setWorkshopCountry] = useState('Cameroun');
  const [workshopCity, setWorkshopCity] = useState('');
  const [workshopNeighborhood, setWorkshopNeighborhood] = useState('');
  const [savingWorkshop, setSavingWorkshop] = useState(false);
  const [workshopSaved, setWorkshopSaved] = useState(false);
  const [setupError, setSetupError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (isInstalled) setJustInstalled(true);
    setWorkshopName(initialWorkshopName);
    setWorkshopPhone(initialWorkshopPhone);
    setWorkshopLogo(initialWorkshopLogo);
    setLogoError(null);
    setSetupError(null);
    setWorkshopSaved(false);
    setApkTriggered(false);
  }, [open, isInstalled, initialWorkshopName, initialWorkshopPhone, initialWorkshopLogo]);

  if (!open) return null;

  const phoneDigits = workshopPhone.replace(/\D/g, '');
  const hasValidWhatsApp = phoneDigits.length >= 8;
  const mustCompleteWorkshopSetup = Boolean(
    isSignedIn && needsWorkshopSetup && onSaveWorkshopQuick && !workshopSaved,
  );

  const handleInstallClick = async () => {
    if (!isInstallable) {
      setShowManualHint(true);
      return;
    }
    setInstalling(true);
    const outcome = await install();
    setInstalling(false);
    if (outcome === 'accepted') {
      setJustInstalled(true);
      if (!isSignedIn) {
        onContinueToLogin();
      } else if (!mustCompleteWorkshopSetup) {
        onClose();
      }
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLogoError(null);
    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
      setLogoError(ts(lang, 'logoFormatErr'));
      return;
    }
    const dataUrl = await compressWorkshopLogo(file);
    if (!dataUrl) {
      setLogoError(ts(lang, 'logoLoadErr'));
      return;
    }
    setWorkshopLogo(dataUrl);
  };

  const handleSaveWorkshop = async (e: React.FormEvent) => {
    e.preventDefault();
    setSetupError(null);
    if (!onSaveWorkshopQuick) return;
    if (!workshopName.trim()) {
      setSetupError(ts(lang, 'icmAtelierNameReq'));
      return;
    }
    if (!hasValidWhatsApp) {
      setSetupError(ts(lang, 'whatsappRequiredErr'));
      return;
    }
    setSavingWorkshop(true);
    try {
      await onSaveWorkshopQuick({
        name: workshopName.trim(),
        phone: workshopPhone.trim(),
        logo: isSafeImageDataUrl(workshopLogo) ? workshopLogo : '',
        country: workshopCountry.trim() || 'Cameroun',
        city: workshopCity.trim(),
        neighborhood: workshopNeighborhood.trim(),
      });
      setWorkshopSaved(true);
    } catch {
      setSetupError(ts(lang, 'networkError'));
    } finally {
      setSavingWorkshop(false);
    }
  };

  const installCtaLabel = isAndroid
    ? ts(lang, 'dlAndroidApp')
    : ts(lang, 'icmInstallHome');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        mustCompleteWorkshopSetup
          ? ts(lang, 'icmSetupTitle')
          : ts(lang, 'icmInstallTitle')
      }
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0f0d]/65 backdrop-blur-[2px] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !mustCompleteWorkshopSetup) {
          onClose();
        }
      }}
    >
      <div className="relative w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] text-[#101613] dark:text-[#f1f4f2] p-6 sm:p-7 shadow-2xl space-y-5">
        {!mustCompleteWorkshopSetup && (
          <button
            type="button"
            onClick={onClose}
            aria-label={ts(lang, 'close')}
            className="absolute top-4 end-4 w-9 h-9 rounded-lg flex items-center justify-center text-[#4e5953] dark:text-[#a9b5ae] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        )}

        {/* Brand header */}
        <div className={`flex items-center gap-3.5 ${mustCompleteWorkshopSetup ? '' : 'pe-8'}`}>
          <img
            src="/pwa-192x192.png"
            alt={t(lang, 'Cahier du tailleur')}
            className="w-14 h-14 rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] shrink-0"
          />
          <div className="min-w-0">
            <h2 className="text-xl font-bold font-display text-[#101613] dark:text-[#f1f4f2] leading-tight">
              {mustCompleteWorkshopSetup
                ? ts(lang, 'icmSetupTitle')
                : isSignedIn
                  ? ts(lang, 'icmWelcomeTitle')
                  : ts(lang, 'icmInstallTitle')}
            </h2>
            <p className="text-xs sm:text-sm text-[#4e5953] dark:text-[#a9b5ae] mt-0.5">
              {mustCompleteWorkshopSetup
                ? ts(lang, 'icmSetupSub')
                : tsf(lang, 'subHeroRegTrial', { fee: formatMoney(REGISTRATION_FEE) })}
            </p>
          </div>
        </div>

        {/* Active Agent Referral Notice */}
        {referralCode && !isSignedIn && (
          <div className="rounded-xl border border-[#e3d4b5] dark:border-[#4b3e24] bg-[#fbf6ea] dark:bg-[#241f14] px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-[#4e5953] dark:text-[#a9b5ae]">
            <Tag className="w-4 h-4 text-[#8c641c] dark:text-[#d8b268] shrink-0" />
            <span>
              Invitation enregistrée · Code agent{' '}
              <strong className="font-mono-num text-[#101613] dark:text-[#f1f4f2]">
                {referralCode}
              </strong>
            </span>
          </div>
        )}

        {/* Mandatory First-Step Workshop Configuration (Photo/Logo + Name + Mandatory WhatsApp) */}
        {mustCompleteWorkshopSetup && (
          <form
            onSubmit={(e) => void handleSaveWorkshop(e)}
            className="rounded-xl border border-[#e3d4b5] dark:border-[#4b3e24] bg-[#f4f6f4] dark:bg-[#0d1310] p-4 space-y-3.5"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-[#101613] dark:text-[#f1f4f2]">
              <Building2 className="w-4 h-4 text-[#8c641c] dark:text-[#d8b268]" />
              <span>{ts(lang, 'icmIdentityTitle')}</span>
            </div>

            {/* Workshop Photo / Logo uploader */}
            <div className="flex items-center gap-3.5">
              {isSafeImageDataUrl(workshopLogo) ? (
                <img
                  src={workshopLogo}
                  alt={t(lang, 'Logo de l’atelier')}
                  className="w-14 h-14 rounded-xl object-contain border border-[#dfe5e0] dark:border-[#2a3630] bg-white p-1 shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-xl border border-dashed border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] flex items-center justify-center text-[#6c7770] dark:text-[#89988f] shrink-0">
                  <ImagePlus className="w-5 h-5" />
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <label className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-xs font-semibold text-[#101613] dark:text-[#f1f4f2] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] flex items-center gap-1.5 cursor-pointer transition-colors">
                  <ImagePlus className="w-3.5 h-3.5 text-[#8c641c] dark:text-[#d8b268]" />
                  <span>{isSafeImageDataUrl(workshopLogo) ? ts(lang, 'icmChangePhoto') : ts(lang, 'icmAddLogo')}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => void handleLogoUpload(e)}
                    className="sr-only"
                  />
                </label>
                {isSafeImageDataUrl(workshopLogo) && (
                  <button
                    type="button"
                    onClick={() => setWorkshopLogo('')}
                    aria-label={ts(lang, 'remove')}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-[#dfe5e0] dark:border-[#232d28] text-xs font-medium text-[#b92b27] dark:text-[#f27c75] hover:bg-[#fdf2f2] dark:hover:bg-[#2d1616] flex items-center gap-1 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{ts(lang, 'remove')}</span>
                  </button>
                )}
              </div>
            </div>
            {logoError && (
              <p className="text-xs text-[#b92b27] dark:text-[#f27c75]">{logoError}</p>
            )}

            <div className="space-y-2.5">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                  {ts(lang, 'icmAtelierNameReq')} <span className="text-[#b92b27] dark:text-[#f27c75]">*</span>
                </span>
                <input
                  type="text"
                  required
                  value={workshopName}
                  onChange={(e) => {
                    setWorkshopName(e.target.value);
                    setSetupError(null);
                  }}
                  placeholder={t(lang, 'Ex. Couture La Grâce')}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-sm text-[#101613] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#a87e34] dark:focus:ring-[#d8b268]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                  {ts(lang, 'atelierWhatsappLabel')}{' '}
                  <span className="text-[#b92b27] dark:text-[#f27c75]">{ts(lang, 'icmRequiredTag')}</span>
                </span>
                <input
                  type="tel"
                  inputMode="tel"
                  required
                  value={workshopPhone}
                  onChange={(e) => {
                    setWorkshopPhone(e.target.value);
                    setSetupError(null);
                  }}
                  placeholder="+237 6XX XX XX XX"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-sm font-mono-num text-[#101613] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#a87e34] dark:focus:ring-[#d8b268]"
                />
                <span className="block text-[11px] text-[#6c7770] dark:text-[#89988f]">
                  {ts(lang, 'icmWhatsappHint')}
                </span>
              </label>

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={workshopCountry}
                  onChange={(e) => setWorkshopCountry(e.target.value)}
                  placeholder={ts(lang, 'countryLabel')}
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-xs sm:text-sm text-[#101613] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#a87e34] dark:focus:ring-[#d8b268]"
                />
                <input
                  type="text"
                  value={workshopCity}
                  onChange={(e) => setWorkshopCity(e.target.value)}
                  placeholder={ts(lang, 'cityLabel')}
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-xs sm:text-sm text-[#101613] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#a87e34] dark:focus:ring-[#d8b268]"
                />
              </div>
              <input
                type="text"
                value={workshopNeighborhood}
                onChange={(e) => setWorkshopNeighborhood(e.target.value)}
                placeholder={ts(lang, 'neighborhoodLabel')}
                className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-xs sm:text-sm text-[#101613] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#a87e34] dark:focus:ring-[#d8b268]"
              />
            </div>

            {setupError && (
              <div
                role="alert"
                className="rounded-xl border border-[#f2c4c2] dark:border-[#6e3030] bg-[#fdf2f2] dark:bg-[#2d1616] px-3 py-2 text-xs font-medium text-[#b92b27] dark:text-[#f27c75] flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{setupError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={savingWorkshop || !workshopName.trim() || !hasValidWhatsApp}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
            >
              {savingWorkshop ? ts(lang, 'validating') : ts(lang, 'icmValidateContinue')}
            </button>
          </form>
        )}

        {workshopSaved && (
          <div className="rounded-xl border border-[#cce3d8] dark:border-[#1f4f3c] bg-[#ebf4f0] dark:bg-[#10241c] px-3.5 py-2.5 text-xs font-semibold text-[#0f5c46] dark:text-[#36c18b] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{ts(lang, 'icmConfiguredSync')}</span>
          </div>
        )}

        {/* Direct Android APK + PWA Install Block (shown only once mandatory setup is done) */}
        {!mustCompleteWorkshopSetup && (
          <>
            {(justInstalled || isInstalled) && !(workshopSaved && apkUrl && !isIOS) ? (
              <div className="rounded-xl border border-[#cce3d8] dark:border-[#1f4f3c] bg-[#ebf4f0] dark:bg-[#10241c] p-4 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-[#0f5c46] dark:text-[#36c18b] shrink-0 mt-0.5" />
                <div className="text-sm text-[#0f5c46] dark:text-[#36c18b]">
                  <p className="font-bold">{ts(lang, 'installedBadge')}</p>
                  <p className="text-xs mt-0.5 opacity-90">
                    {ts(lang, 'installGuideAndroid3')}
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Direct GitHub Release / Local APK download when configured */}
                {apkUrl && !isIOS && (
                  <div className="space-y-2">
                    <ApkDownloadLink
                      lang={lang}
                      apkUrl={apkUrl}
                      onStarted={() => setApkTriggered(true)}
                      className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm sm:text-base font-bold flex items-center justify-center gap-2.5 transition-colors"
                    >
                      <Download className="w-5 h-5 shrink-0" />
                      <span>{ts(lang, 'icmDlInstallApk')}</span>
                    </ApkDownloadLink>
                    {apkTriggered && (
                      <p className="text-xs text-[#0f5c46] dark:text-[#36c18b] text-center">
                        {ts(lang, 'installApkSub')}
                      </p>
                    )}
                  </div>
                )}

                {isInstallable ? (
                  <button
                    type="button"
                    disabled={installing}
                    onClick={() => void handleInstallClick()}
                    className={`w-full min-h-[48px] px-5 py-3 rounded-xl text-sm sm:text-base font-bold flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60 ${
                      apkUrl && !isIOS
                        ? 'border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-[#101613] dark:text-[#f1f4f2] hover:bg-[#ebefec] dark:hover:bg-[#1e2722]'
                        : 'bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d]'
                    }`}
                  >
                    <Smartphone className="w-5 h-5 shrink-0" />
                    <span>{installing ? ts(lang, 'validating') : installCtaLabel}</span>
                  </button>
                ) : isIOS ? (
                  <div className="rounded-xl border border-[#dfe5e0] dark:border-[#232d28] bg-[#f4f6f4] dark:bg-[#0d1310] p-4 space-y-2">
                    <p className="text-sm font-bold text-[#101613] dark:text-[#f1f4f2] flex items-center gap-2">
                      <Share className="w-4 h-4 text-[#8c641c] dark:text-[#d8b268] shrink-0" />
                      <span>{ts(lang, 'installAppTitle')}</span>
                    </p>
                    <ol className="text-xs sm:text-sm text-[#4e5953] dark:text-[#a9b5ae] list-decimal list-inside space-y-1 leading-relaxed">
                      <li>{ts(lang, 'installGuideIos1')}</li>
                      <li>{ts(lang, 'installGuideIos2')}</li>
                      <li>{ts(lang, 'installGuideIos3')}</li>
                    </ol>
                  </div>
                ) : isInAppBrowser ? (
                  <div className="rounded-xl border border-[#e3d4b5] dark:border-[#6e5019] bg-[#fbf6ea] dark:bg-[#262116] p-4 space-y-1.5">
                    <p className="text-sm font-bold text-[#9e6e1d] dark:text-[#dfb55b] flex items-center gap-2">
                      <ExternalLink className="w-4 h-4 shrink-0" />
                      <span>{ts(lang, 'installAppTitle')}</span>
                    </p>
                    <p className="text-xs sm:text-sm text-[#744c0c] dark:text-[#ebd196] leading-relaxed">
                      {ts(lang, 'installGuideDesktop')}
                    </p>
                  </div>
                ) : !apkUrl ? (
                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => void handleInstallClick()}
                      className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm sm:text-base font-bold flex items-center justify-center gap-2.5 transition-colors"
                    >
                      <Smartphone className="w-5 h-5 shrink-0" />
                      <span>{installCtaLabel}</span>
                    </button>
                    {showManualHint && (
                      <p className="rounded-xl border border-[#dfe5e0] dark:border-[#232d28] bg-[#f4f6f4] dark:bg-[#0d1310] p-3 text-xs text-[#4e5953] dark:text-[#a9b5ae] leading-relaxed">
                        {isAndroid
                          ? ts(lang, 'installGuideAndroid2')
                          : ts(lang, 'installGuideDesktop')}
                      </p>
                    )}
                  </div>
                ) : null}
              </div>
            )}

            {/* Prefilled account notice */}
            {prefillEmail && !isSignedIn && (
              <div className="rounded-xl border border-[#dfe5e0] dark:border-[#232d28] bg-[#f4f6f4] dark:bg-[#0d1310] px-3.5 py-2.5 text-xs text-[#4e5953] dark:text-[#a9b5ae]">
                <strong className="text-[#101613] dark:text-[#f1f4f2] ltr-num break-all">
                  {prefillEmail}
                </strong>
              </div>
            )}

            {/* Action button */}
            <div className="flex flex-col gap-2 pt-1">
              {!isSignedIn ? (
                <button
                  type="button"
                  onClick={onContinueToLogin}
                  className={`w-full min-h-[46px] px-5 py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                    justInstalled || isInstalled
                      ? 'bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d]'
                      : 'border border-[#e3d4b5] dark:border-[#4b3e24] bg-[#f7f1e3] dark:bg-[#262116] text-[#8c641c] dark:text-[#d8b268] hover:bg-[#f3ebda] dark:hover:bg-[#2d2618]'
                  }`}
                >
                  <LogIn className="w-4 h-4 shrink-0" />
                  <span>{ts(lang, 'icmCreateOrLogin')}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className={`w-full min-h-[46px] px-5 py-2.5 rounded-xl text-sm font-bold transition-colors ${
                    justInstalled || isInstalled
                      ? 'bg-[#0f5c46] hover:bg-[#0b4a38] text-white'
                      : 'border border-[#dfe5e0] dark:border-[#2a3630] text-[#101613] dark:text-[#f1f4f2] hover:bg-[#ebefec] dark:hover:bg-[#1e2722]'
                  }`}
                >
                  {ts(lang, 'icmOpenNotebook')}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
