import { useState } from 'react';
import { CheckCircle2, Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { t, type Lang } from '../utils/tailor';
import { ts } from '../utils/i18nScreens';
import { ApkDownloadLink } from './ApkDownloadLink';

interface PWAInstallButtonProps {
  lang: Lang;
  compact?: boolean;
  apkUrl?: string;
}

export function PWAInstallButton({
  lang,
  compact = false,
  apkUrl = '',
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  const hasDirectApk = Boolean(apkUrl && !isIOS);

  if (hasDirectApk) {
    return (
      <ApkDownloadLink
        lang={lang}
        apkUrl={apkUrl}
        className={
          compact
            ? 'min-h-[38px] px-3 py-1.5 rounded-lg border border-[#e3d4b5] dark:border-[#4b3e24] bg-[#f7f1e3] dark:bg-[#262116] text-xs font-semibold text-[#8c641c] dark:text-[#d8b268] hover:bg-[#f3ebda] dark:hover:bg-[#362d1b] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap'
            : 'min-h-[42px] px-4 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0'
        }
      >
        <Download className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
        <span>{compact ? ts(lang, 'dlApkShort') : ts(lang, 'dlApkAndroid')}</span>
      </ApkDownloadLink>
    );
  }

  if (isInstalled) {
    if (compact) return null;
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#cce3d8] dark:border-[#1f4f3c] bg-[#ebf4f0] dark:bg-[#10241c] text-xs font-semibold text-[#0f5c46] dark:text-[#36c18b] whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5" />
        <span>{ts(lang, 'installedBadge')}</span>
      </span>
    );
  }

  const label = compact
    ? t(lang, 'Installer')
    : isAndroid
      ? ts(lang, 'dlAndroidApp')
      : ts(lang, 'installPwaApp');

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  if (compact && !isInstallable && !isIOS && !isAndroid) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={
          compact
            ? 'min-h-[38px] px-3 py-1.5 rounded-lg border border-[#e3d4b5] dark:border-[#4b3e24] bg-[#f7f1e3] dark:bg-[#262116] text-xs font-semibold text-[#8c641c] dark:text-[#d8b268] hover:bg-[#f3ebda] dark:hover:bg-[#362d1b] flex items-center gap-1.5 transition-colors whitespace-nowrap'
            : 'min-h-[42px] px-4 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0'
        }
      >
        {isIOS ? (
          <Share className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
        ) : isAndroid ? (
          <Smartphone className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
        ) : (
          <Download className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
        )}
        <span>{label}</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0f0d]/55 backdrop-blur-xs p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-display font-semibold text-[#101613] dark:text-[#f1f4f2]">
                {ts(lang, 'installAppTitle')}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label={t(lang, 'Fermer')}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#5b665f] dark:text-[#a9b5ae] hover:bg-[#ebefec] dark:hover:bg-[#1e2722]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {isIOS ? (
              <ol className="space-y-2 text-sm text-[#4e5953] dark:text-[#a9b5ae] list-decimal list-inside leading-relaxed">
                <li>{ts(lang, 'installGuideIos1')}</li>
                <li>{ts(lang, 'installGuideIos2')}</li>
                <li>{ts(lang, 'installGuideIos3')}</li>
              </ol>
            ) : isAndroid ? (
              <ol className="space-y-2 text-sm text-[#4e5953] dark:text-[#a9b5ae] list-decimal list-inside leading-relaxed">
                <li>{ts(lang, 'installGuideAndroid1')}</li>
                <li>{ts(lang, 'installGuideAndroid2')}</li>
                <li>{ts(lang, 'installGuideAndroid3')}</li>
              </ol>
            ) : (
              <p className="text-sm text-[#4e5953] dark:text-[#a9b5ae] leading-relaxed">
                {ts(lang, 'installGuideDesktop')}
              </p>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[42px] rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold transition-colors"
            >
              {t(lang, 'Fermer')}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

