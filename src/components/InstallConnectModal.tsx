import { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Download,
  ExternalLink,
  LogIn,
  Share,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export interface QuickWorkshopSetupPayload {
  name: string;
  phone: string;
  country: string;
  city: string;
  neighborhood: string;
}

interface InstallConnectModalProps {
  open: boolean;
  prefillEmail?: string;
  isSignedIn: boolean;
  needsWorkshopSetup?: boolean;
  initialWorkshopName?: string;
  initialWorkshopPhone?: string;
  onSaveWorkshopQuick?: (payload: QuickWorkshopSetupPayload) => Promise<void>;
  onClose: () => void;
  onContinueToLogin: () => void;
}

export function InstallConnectModal({
  open,
  prefillEmail = '',
  isSignedIn,
  needsWorkshopSetup = false,
  initialWorkshopName = '',
  initialWorkshopPhone = '',
  onSaveWorkshopQuick,
  onClose,
  onContinueToLogin,
}: InstallConnectModalProps) {
  const { isInstallable, isInstalled, isIOS, isAndroid, isInAppBrowser, install } =
    usePWAInstall();
  const [justInstalled, setJustInstalled] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [showManualHint, setShowManualHint] = useState(false);
  const [workshopName, setWorkshopName] = useState(initialWorkshopName);
  const [workshopPhone, setWorkshopPhone] = useState(initialWorkshopPhone);
  const [workshopCountry, setWorkshopCountry] = useState('Cameroun');
  const [workshopCity, setWorkshopCity] = useState('');
  const [workshopNeighborhood, setWorkshopNeighborhood] = useState('');
  const [savingWorkshop, setSavingWorkshop] = useState(false);
  const [workshopSaved, setWorkshopSaved] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (isInstalled) setJustInstalled(true);
    setWorkshopName(initialWorkshopName);
    setWorkshopPhone(initialWorkshopPhone);
    setWorkshopSaved(false);
  }, [open, isInstalled, initialWorkshopName, initialWorkshopPhone]);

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
      } else if (!needsWorkshopSetup || workshopSaved) {
        onClose();
      }
    }
  };

  const handleSaveWorkshop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveWorkshopQuick || !workshopName.trim()) return;
    setSavingWorkshop(true);
    try {
      await onSaveWorkshopQuick({
        name: workshopName.trim(),
        phone: workshopPhone.trim(),
        country: workshopCountry.trim() || 'Cameroun',
        city: workshopCity.trim(),
        neighborhood: workshopNeighborhood.trim(),
      });
      setWorkshopSaved(true);
    } finally {
      setSavingWorkshop(false);
    }
  };

  const platformTitle = isAndroid
    ? 'Application Android'
    : isIOS
      ? 'Application iPhone / iPad (PWA)'
      : 'Application Web (PWA)';

  const installCtaLabel = isAndroid
    ? 'Télécharger et installer l’application Android'
    : 'Installer l’application Web (PWA)';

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
      <div className="relative w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#112636] p-6 sm:p-7 shadow-2xl space-y-5">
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
            className="w-14 h-14 rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] shrink-0"
          />
          <div className="min-w-0">
            <h2 className="text-xl font-bold font-display text-[#0f2d42] dark:text-[#e6f4fc] leading-tight">
              {isSignedIn ? 'Bienvenue sur Cahier du tailleur' : 'Cahier du tailleur'}
            </h2>
            <p className="text-xs sm:text-sm text-[#4b677d] dark:text-[#9dbdd2] mt-0.5">
              {platformTitle} · Mises à jour automatiques
            </p>
          </div>
        </div>

        {/* Quick Workshop Info right after account creation */}
        {isSignedIn && needsWorkshopSetup && onSaveWorkshopQuick && !workshopSaved && (
          <form
            onSubmit={(e) => void handleSaveWorkshop(e)}
            className="rounded-xl border border-[#cde0ee] dark:border-[#294c64] bg-[#f6fafd] dark:bg-[#0c1d29] p-4 space-y-3"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
              <Building2 className="w-4 h-4 text-[#0b6fa8] dark:text-[#7cc9f2]" />
              <span>Enregistrez votre atelier</span>
            </div>
            <div className="space-y-2.5">
              <input
                type="text"
                required
                value={workshopName}
                onChange={(e) => setWorkshopName(e.target.value)}
                placeholder="Nom de votre atelier (ex. Couture La Grâce) *"
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-sm text-[#0f2d42] dark:text-[#e6f4fc]"
              />
              <input
                type="tel"
                required
                value={workshopPhone}
                onChange={(e) => setWorkshopPhone(e.target.value)}
                placeholder="Numéro WhatsApp de l’atelier (ex. 677 XX XX XX) *"
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-sm font-mono-num text-[#0f2d42] dark:text-[#e6f4fc]"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={workshopCountry}
                  onChange={(e) => setWorkshopCountry(e.target.value)}
                  placeholder="Pays (Cameroun)"
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-xs sm:text-sm text-[#0f2d42] dark:text-[#e6f4fc]"
                />
                <input
                  type="text"
                  value={workshopCity}
                  onChange={(e) => setWorkshopCity(e.target.value)}
                  placeholder="Ville (Douala, Yaoundé...)"
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-xs sm:text-sm text-[#0f2d42] dark:text-[#e6f4fc]"
                />
              </div>
              <input
                type="text"
                value={workshopNeighborhood}
                onChange={(e) => setWorkshopNeighborhood(e.target.value)}
                placeholder="Quartier (ex. Akwa, Bastos...)"
                className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-xs sm:text-sm text-[#0f2d42] dark:text-[#e6f4fc]"
              />
            </div>
            <button
              type="submit"
              disabled={savingWorkshop || !workshopName.trim() || !workshopPhone.trim()}
              className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-xs sm:text-sm font-semibold disabled:opacity-50"
            >
              {savingWorkshop ? 'Enregistrement...' : 'Enregistrer mon atelier'}
            </button>
          </form>
        )}

        {workshopSaved && (
          <div className="rounded-xl border border-[#b7e4c7] dark:border-[#1f5e3e] bg-[#ecfdf3] dark:bg-[#102e20] px-3.5 py-2.5 text-xs font-semibold text-[#054f31] dark:text-[#d1fadf] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Coordonnées de votre atelier enregistrées.</span>
          </div>
        )}

        {/* Smart Android vs iPhone/PWA Install block */}
        {justInstalled || isInstalled ? (
          <div className="rounded-xl border border-[#b7e4c7] dark:border-[#1f5e3e] bg-[#ecfdf3] dark:bg-[#102e20] p-4 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#067647] dark:text-[#6ce9a6] shrink-0 mt-0.5" />
            <div className="text-sm text-[#054f31] dark:text-[#d1fadf]">
              <p className="font-bold">
                {isAndroid
                  ? 'Application Android installée !'
                  : 'Application installée sur votre appareil !'}
              </p>
              <p className="text-xs mt-0.5 opacity-90">
                Cliquez sur l’icône <strong>Cahier du tailleur</strong> sur votre écran d’accueil pour l’ouvrir directement.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {isInstallable ? (
              <button
                type="button"
                disabled={installing}
                onClick={() => void handleInstallClick()}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:hover:bg-[#5eb9ec] text-white dark:text-[#08202f] text-sm sm:text-base font-bold flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
              >
                <Download className="w-5 h-5 shrink-0" />
                <span>{installing ? 'Installation…' : installCtaLabel}</span>
              </button>
            ) : isIOS ? (
              <div className="rounded-xl border border-[#d9e6f0] dark:border-[#24445a] bg-[#f4f8fb] dark:bg-[#0c1d29] p-4 space-y-2">
                <p className="text-sm font-bold text-[#0f2d42] dark:text-[#e6f4fc] flex items-center gap-2">
                  <Share className="w-4 h-4 text-[#0b6fa8] dark:text-[#7cc9f2] shrink-0" />
                  <span>Installer la PWA sur iPhone / iPad</span>
                </p>
                <ol className="text-xs sm:text-sm text-[#355269] dark:text-[#b6d0e2] list-decimal list-inside space-y-1 leading-relaxed">
                  <li>
                    Appuyez sur <strong>Partager</strong> dans Safari.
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
                  <span>Ouvrez dans le navigateur pour installer</span>
                </p>
                <p className="text-xs sm:text-sm text-[#7a2e0e] dark:text-[#fde6c4] leading-relaxed">
                  Ouvrez ce lien dans Chrome (Android) ou Safari (iPhone) pour installer l’application directement sur votre écran d’accueil.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => void handleInstallClick()}
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:hover:bg-[#5eb9ec] text-white dark:text-[#08202f] text-sm sm:text-base font-bold flex items-center justify-center gap-2.5 transition-colors"
                >
                  <Smartphone className="w-5 h-5 shrink-0" />
                  <span>{installCtaLabel}</span>
                </button>
                {showManualHint && (
                  <p className="rounded-xl border border-[#d9e6f0] dark:border-[#24445a] bg-[#f4f8fb] dark:bg-[#0c1d29] p-3 text-xs text-[#355269] dark:text-[#b6d0e2] leading-relaxed">
                    {isAndroid
                      ? 'Appuyez sur le menu du navigateur puis sur « Installer l’application ».'
                      : 'Utilisez l’icône d’installation dans la barre d’adresse de votre navigateur pour installer la PWA.'}
                  </p>
                )}
              </div>
            )}

            <div className="flex items-center justify-center gap-2 text-xs text-[#4b677d] dark:text-[#9dbdd2] text-center">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Mises à jour automatiques à chaque nouvelle fonctionnalité.</span>
            </div>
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

        {/* Action button */}
        <div className="flex flex-col gap-2 pt-1">
          {!isSignedIn ? (
            <button
              type="button"
              onClick={onContinueToLogin}
              className={`w-full min-h-[46px] px-5 py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                justInstalled || isInstalled
                  ? 'bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white'
                  : 'border border-[#0b6fa8]/40 dark:border-[#7cc9f2]/40 bg-white dark:bg-[#132b3b] text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#eef7fd] dark:hover:bg-[#1b3a4e]'
              }`}
            >
              <LogIn className="w-4 h-4 shrink-0" />
              <span>Se connecter maintenant</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className={`w-full min-h-[46px] px-5 py-2.5 rounded-xl text-sm font-bold transition-colors ${
                justInstalled || isInstalled
                  ? 'bg-[#067647] hover:bg-[#05603a] text-white'
                  : 'border border-[#c9dceb] dark:border-[#2e526b] text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1b3a4e]'
              }`}
            >
              {justInstalled || isInstalled ? 'Ouvrir l’application maintenant' : 'Ouvrir mon cahier'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
