import { useState } from 'react';
import { CheckCircle2, Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { t, type Lang } from '../utils/tailor';

interface PWAInstallButtonProps {
  lang: Lang;
  compact?: boolean;
}

export function PWAInstallButton({ lang, compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (compact) return null;
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#b7e4c7] dark:border-[#1e5638] bg-[#ecfdf3] dark:bg-[#0d2b1d] text-xs font-semibold text-[#067647] dark:text-[#6ce9a6] whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5" />
        <span>Installée</span>
      </span>
    );
  }

  const label = compact
    ? t(lang, 'Installer')
    : isAndroid
      ? 'Télécharger l’app Android'
      : 'Installer l’app (PWA)';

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
            ? 'min-h-[38px] px-3 py-1.5 rounded-lg border border-[#0b6fa8]/40 dark:border-[#7cc9f2]/40 bg-white dark:bg-[#132b3b] text-xs font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#eef7fd] dark:hover:bg-[#1b3a4e] flex items-center gap-1.5 transition-colors whitespace-nowrap'
            : 'min-h-[42px] px-4 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:hover:bg-[#5eb9ec] text-white dark:text-[#08202f] text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0'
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c1d29]/55 backdrop-blur-xs p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
                {isAndroid
                  ? 'Installer l’application Android'
                  : isIOS
                    ? 'Installer l’application (PWA)'
                    : 'Installer l’application'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label={t(lang, 'Fermer')}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#4b677d] dark:text-[#9dbdd2] hover:bg-[#eef5fa] dark:hover:bg-[#1c394d]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {isIOS ? (
              <ol className="space-y-2 text-sm text-[#355269] dark:text-[#b6d0e2] list-decimal list-inside leading-relaxed">
                <li>
                  Touchez le bouton <strong>Partager</strong> en bas de l’écran.
                </li>
                <li>
                  Choisissez <strong>Sur l’écran d’accueil</strong>.
                </li>
                <li>
                  Validez avec <strong>Ajouter</strong> pour ouvrir directement l’application.
                </li>
              </ol>
            ) : isAndroid ? (
              <ol className="space-y-2 text-sm text-[#355269] dark:text-[#b6d0e2] list-decimal list-inside leading-relaxed">
                <li>
                  Ouvrez le menu en haut à droite de votre navigateur.
                </li>
                <li>
                  Touchez <strong>Installer l’application</strong> ou{' '}
                  <strong>Ajouter à l’écran d’accueil</strong>.
                </li>
                <li>
                  L’icône <strong>Cahier du tailleur</strong> apparaît directement sur votre téléphone.
                </li>
              </ol>
            ) : (
              <p className="text-sm text-[#355269] dark:text-[#b6d0e2] leading-relaxed">
                Utilisez l’icône d’installation dans la barre d’adresse de votre navigateur pour installer{' '}
                <strong>Cahier du tailleur</strong> sur votre appareil.
              </p>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[42px] rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-sm font-semibold transition-colors"
            >
              {t(lang, 'Fermer')}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

