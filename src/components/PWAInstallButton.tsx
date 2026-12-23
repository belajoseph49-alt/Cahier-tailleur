import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { t, type Lang } from '../utils/tailor';

interface PWAInstallButtonProps {
  lang: Lang;
  compact?: boolean;
}

export function PWAInstallButton({ lang, compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={
          compact
            ? 'min-h-[38px] px-3 py-1.5 rounded-lg border border-[#0b6fa8]/40 dark:border-[#7cc9f2]/40 bg-white dark:bg-[#132b3b] text-xs font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#eef7fd] dark:hover:bg-[#1b3a4e] flex items-center gap-1.5 transition-colors whitespace-nowrap'
            : 'min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:hover:bg-[#5eb9ec] text-white dark:text-[#08202f] text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap'
        }
      >
        <Download className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
        <span>{compact ? t(lang, 'Installer') : t(lang, 'Installer sur le téléphone')}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            compact
              ? 'min-h-[38px] px-3 py-1.5 rounded-lg border border-[#0b6fa8]/40 dark:border-[#7cc9f2]/40 bg-white dark:bg-[#132b3b] text-xs font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#eef7fd] dark:hover:bg-[#1b3a4e] flex items-center gap-1.5 transition-colors whitespace-nowrap'
              : 'min-h-[44px] px-4 py-2.5 rounded-xl border border-[#0b6fa8] dark:border-[#7cc9f2] text-sm font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#eef7fd] dark:hover:bg-[#1b3a4e] flex items-center gap-2 transition-colors whitespace-nowrap'
          }
        >
          <Share className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
          <span>{compact ? t(lang, 'Installer') : t(lang, 'Installer sur le téléphone')}</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c1d29]/55 backdrop-blur-xs p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowIOSGuide(false);
            }}
          >
            <div className="w-full max-w-sm rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
                  {t(lang, 'Installer sur le téléphone')}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label={t(lang, 'Fermer')}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#4b677d] dark:text-[#9dbdd2] hover:bg-[#eef5fa] dark:hover:bg-[#1c394d]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ol className="space-y-2 text-sm text-[#355269] dark:text-[#b6d0e2] list-decimal list-inside leading-relaxed">
                <li>Appuyez sur le bouton <strong>Partager</strong> de Safari.</li>
                <li>Faites défiler puis choisissez <strong>Sur l’écran d’accueil</strong>.</li>
                <li>Appuyez sur <strong>Ajouter</strong>.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[44px] rounded-xl bg-[#0b6fa8] text-white text-sm font-semibold"
              >
                {t(lang, 'Fermer')}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
