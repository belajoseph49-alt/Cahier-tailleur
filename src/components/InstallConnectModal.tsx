import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  LogIn,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface InstallConnectModalProps {
  open: boolean;
  prefillEmail?: string;
  isSignedIn: boolean;
  onClose: () => void;
  onContinueToLogin: () => void;
}

export function InstallConnectModal({
  open,
  prefillEmail = '',
  isSignedIn,
  onClose,
  onContinueToLogin,
}: InstallConnectModalProps) {
  const { isInstallable, isInstalled, isIOS, isInAppBrowser, install } = usePWAInstall();
  const [justInstalled, setJustInstalled] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [showManualHint, setShowManualHint] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (isInstalled) {
      setJustInstalled(true);
    }
  }, [open, isInstalled]);

  if (!open) return null;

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
      } else {
        onClose();
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Installer Cahier du tailleur"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#081924]/65 backdrop-blur-[3px] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-md rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] p-6 sm:p-7 shadow-2xl space-y-5">
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer"
          className="absolute top-4 end-4 w-9 h-9 rounded-lg flex items-center justify-center text-[#4b677d] dark:text-[#9dbdd2] hover:bg-[#eef5fa] dark:hover:bg-[#1b3a4e]"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Brand header */}
        <div className="flex items-center gap-3.5 pe-8">
          <img
            src="/pwa-192x192.png"
            alt="Cahier du tailleur"
            className="w-14 h-14 rounded-2xl shadow-sm border border-[#d9e6f0] dark:border-[#24445a] shrink-0"
          />
          <div className="min-w-0">
            <h2 className="text-xl font-bold font-display text-[#0f2d42] dark:text-[#e6f4fc] leading-tight">
              Cahier du tailleur
            </h2>
            <p className="text-xs sm:text-sm text-[#4b677d] dark:text-[#9dbdd2] mt-0.5">
              Installez l’application et connectez-vous
            </p>
          </div>
        </div>

        {/* Installed confirmation */}
        {justInstalled || isInstalled ? (
          <div className="rounded-xl border border-[#b7e4c7] dark:border-[#1f5e3e] bg-[#ecfdf3] dark:bg-[#102e20] p-4 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#067647] dark:text-[#6ce9a6] shrink-0 mt-0.5" />
            <div className="text-sm text-[#054f31] dark:text-[#d1fadf]">
              <p className="font-bold">Application installée sur cet appareil</p>
              <p className="text-xs mt-0.5 opacity-90">
                Vous pouvez maintenant vous connecter et utiliser le cahier même hors ligne.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Step 1: Install */}
            {isInstallable ? (
              <button
                type="button"
                disabled={installing}
                onClick={() => void handleInstallClick()}
                className="w-full min-h-[50px] px-5 py-3 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:hover:bg-[#5eb9ec] text-white dark:text-[#08202f] text-sm sm:text-base font-bold flex items-center justify-center gap-2.5 shadow-sm transition-colors disabled:opacity-60"
              >
                <Download className="w-5 h-5 shrink-0" />
                <span>
                  {installing ? 'Installation…' : '1. Installer sur mon téléphone'}
                </span>
              </button>
            ) : isIOS ? (
              <div className="rounded-xl border border-[#d9e6f0] dark:border-[#24445a] bg-[#f4f8fb] dark:bg-[#0c1d29] p-4 space-y-2">
                <p className="text-sm font-bold text-[#0f2d42] dark:text-[#e6f4fc] flex items-center gap-2">
                  <Share className="w-4 h-4 text-[#0b6fa8] dark:text-[#7cc9f2] shrink-0" />
                  <span>Installer sur iPhone / iPad</span>
                </p>
                <ol className="text-xs sm:text-sm text-[#355269] dark:text-[#b6d0e2] list-decimal list-inside space-y-1 leading-relaxed">
                  <li>
                    Appuyez sur <strong>Partager</strong> en bas de Safari.
                  </li>
                  <li>
                    Choisissez <strong>Sur l’écran d’accueil</strong> puis <strong>Ajouter</strong>.
                  </li>
                </ol>
              </div>
            ) : isInAppBrowser ? (
              <div className="rounded-xl border border-[#f3d1a9] dark:border-[#6e4f1e] bg-[#fffaeb] dark:bg-[#33240f] p-4 space-y-1.5">
                <p className="text-sm font-bold text-[#93370d] dark:text-[#fdb022] flex items-center gap-2">
                  <ExternalLink className="w-4 h-4 shrink-0" />
                  <span>Ouvrez dans Chrome pour installer</span>
                </p>
                <p className="text-xs sm:text-sm text-[#7a2e0e] dark:text-[#fde6c4] leading-relaxed">
                  Le navigateur intégré bloque l’installation directe. Appuyez sur{' '}
                  <strong>⋮</strong> en haut à droite puis{' '}
                  <strong>Ouvrir dans Chrome</strong> (ou Safari).
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => void handleInstallClick()}
                  className="w-full min-h-[50px] px-5 py-3 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:hover:bg-[#5eb9ec] text-white dark:text-[#08202f] text-sm sm:text-base font-bold flex items-center justify-center gap-2.5 shadow-sm transition-colors"
                >
                  <Smartphone className="w-5 h-5 shrink-0" />
                  <span>1. Installer sur mon téléphone</span>
                </button>
                {showManualHint && (
                  <p className="rounded-xl border border-[#d9e6f0] dark:border-[#24445a] bg-[#f4f8fb] dark:bg-[#0c1d29] p-3 text-xs sm:text-sm text-[#355269] dark:text-[#b6d0e2] leading-relaxed">
                    Sur Android Chrome, appuyez sur le menu <strong>⋮</strong> en haut à droite puis{' '}
                    <strong>Installer l’application</strong> (ou <strong>Ajouter à l’écran d’accueil</strong>).
                  </p>
                )}
              </div>
            )}

            <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] text-center leading-relaxed">
              Par sécurité, votre téléphone demande toujours 1 appui pour confirmer l’installation.
            </p>
          </div>
        )}

        {/* Prefilled account notice */}
        {prefillEmail && !isSignedIn && (
          <div className="rounded-xl border border-[#d9e6f0] dark:border-[#24445a] bg-[#f4f8fb] dark:bg-[#0c1d29] px-3.5 py-2.5 text-xs text-[#355269] dark:text-[#b6d0e2]">
            Identifiant pré-rempli :{' '}
            <strong className="text-[#0f2d42] dark:text-[#e6f4fc] ltr-num break-all">
              {prefillEmail}
            </strong>
          </div>
        )}

        {/* Step 2: Sign in / Enter app */}
        <div className="flex flex-col gap-2 pt-1">
          {!isSignedIn ? (
            <button
              type="button"
              onClick={onContinueToLogin}
              className={`w-full min-h-[48px] px-5 py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                justInstalled || isInstalled
                  ? 'bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white'
                  : 'border border-[#0b6fa8]/40 dark:border-[#7cc9f2]/40 bg-white dark:bg-[#132b3b] text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#eef7fd] dark:hover:bg-[#1b3a4e]'
              }`}
            >
              <LogIn className="w-4 h-4 shrink-0" />
              <span>
                {justInstalled || isInstalled ? 'Se connecter maintenant' : '2. Se connecter maintenant'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[48px] px-5 py-2.5 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-sm font-bold transition-colors"
            >
              Ouvrir mon cahier
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
