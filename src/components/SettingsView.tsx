import React, { useEffect, useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  Database,
  Download,
  ImagePlus,
  KeyRound,
  LogIn,
  LogOut,
  MapPin,
  RefreshCw,
  Share2,
  Shield,
  Smartphone,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { buildInstallShareMessage, buildInstallUrl } from '../utils/installLink';
import { isSafeImageDataUrl, t, type AtelierProfile, type Lang } from '../utils/tailor';
import { PWAInstallButton } from './PWAInstallButton';
import { PinSettingsSection } from './PinSettingsSection';
import {
  EmployeesSettingsSection,
  type EmployeeItem,
} from './EmployeesSettingsSection';
import type { ActiveSessionAccount } from './AdminView';

interface SettingsViewProps {
  atelierProfile: AtelierProfile;
  lang: Lang;
  darkMode: boolean;
  account: ActiveSessionAccount | null;
  hasPin: boolean;
  pinUpdatedAt: string | null;
  isAdmin: boolean;
  isOnline: boolean;
  pendingSyncCount: number;
  localBackupCount: number;
  syncing: boolean;
  onSaveProfile: (profile: AtelierProfile) => Promise<void>;
  onChangeLang: (lang: Lang) => Promise<void>;
  onToggleDark: () => void;
  onSignIn: () => Promise<void>;
  onOpenAuthModal: () => void;
  onSignOut: () => Promise<void>;
  onSyncNow: () => Promise<void>;
  onExportBackup: () => void;
  onImportBackup: (file: File) => Promise<void>;
  onLoadSampleData: () => void;
  onClearLocal: () => void;
  onOpenAdmin: () => void;
  onOpenPrivacy: () => void;
  onPinUpdated: (pinUpdatedAt: string) => void;
  onFeedback: (msg: string, isError?: boolean) => void;
  employees: EmployeeItem[];
  onEmployeesChange: (next: EmployeeItem[]) => void;
}

async function compressLogoFile(file: File): Promise<string | null> {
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

export function SettingsView({
  atelierProfile,
  lang,
  account,
  hasPin,
  pinUpdatedAt,
  isAdmin,
  isOnline,
  pendingSyncCount,
  syncing,
  onSaveProfile,
  onSignIn,
  onOpenAuthModal,
  onSignOut,
  onSyncNow,
  onExportBackup,
  onImportBackup,
  onLoadSampleData,
  onClearLocal,
  onOpenAdmin,
  onOpenPrivacy,
  onPinUpdated,
  onFeedback,
  employees,
  onEmployeesChange,
}: SettingsViewProps) {
  const [nameDraft, setNameDraft] = useState(atelierProfile.name);
  const [logoDraft, setLogoDraft] = useState(atelierProfile.logo ?? '');
  const [phoneDraft, setPhoneDraft] = useState(atelierProfile.phone ?? '');
  const [emailDraft, setEmailDraft] = useState(atelierProfile.email ?? '');
  const [countryDraft, setCountryDraft] = useState(atelierProfile.country || 'Cameroun');
  const [cityDraft, setCityDraft] = useState(atelierProfile.city ?? '');
  const [neighborhoodDraft, setNeighborhoodDraft] = useState(
    atelierProfile.neighborhood ?? '',
  );
  const [streetDraft, setStreetDraft] = useState(atelierProfile.street ?? '');
  const [latDraft, setLatDraft] = useState(atelierProfile.lat ?? '');
  const [lngDraft, setLngDraft] = useState(atelierProfile.lng ?? '');
  const [locating, setLocating] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [copiedAdminLink, setCopiedAdminLink] = useState(false);
  const [copiedInstallLink, setCopiedInstallLink] = useState(false);
  const [copiedPrivacyLink, setCopiedPrivacyLink] = useState(false);

  useEffect(() => {
    setNameDraft(atelierProfile.name);
    setLogoDraft(atelierProfile.logo ?? '');
    setPhoneDraft(atelierProfile.phone ?? '');
    setEmailDraft(atelierProfile.email ?? '');
    setCountryDraft(atelierProfile.country || 'Cameroun');
    setCityDraft(atelierProfile.city ?? '');
    setNeighborhoodDraft(atelierProfile.neighborhood ?? '');
    setStreetDraft(atelierProfile.street ?? '');
    setLatDraft(atelierProfile.lat ?? '');
    setLngDraft(atelierProfile.lng ?? '');
  }, [
    atelierProfile.name,
    atelierProfile.logo,
    atelierProfile.phone,
    atelierProfile.email,
    atelierProfile.country,
    atelierProfile.city,
    atelierProfile.neighborhood,
    atelierProfile.street,
    atelierProfile.lat,
    atelierProfile.lng,
  ]);

  const handleLocateWorkshop = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      onFeedback('La géolocalisation n’est pas disponible sur cet appareil.', true);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = String(Number(pos.coords.latitude.toFixed(6)));
        const lng = String(Number(pos.coords.longitude.toFixed(6)));
        setLatDraft(lat);
        setLngDraft(lng);
        try {
          if (account) {
            const res = await authFetch('/api/geocode/reverse', {
              method: 'POST',
              body: JSON.stringify({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
            });
            if (res.ok) {
              const data = (await res.json()) as {
                country?: string;
                city?: string;
                neighborhood?: string;
                street?: string;
              };
              if (data.country) setCountryDraft(data.country);
              if (data.city) setCityDraft(data.city);
              if (data.neighborhood) setNeighborhoodDraft(data.neighborhood);
              if (data.street) setStreetDraft(data.street);
              onFeedback('Adresse de l’atelier pré-remplie. Cliquez sur Enregistrer.');
            } else {
              onFeedback('Position enregistrée. Complétez la ville et le quartier.');
            }
          } else {
            onFeedback('Position enregistrée. Complétez la ville et le quartier.');
          }
        } catch {
          onFeedback('Position enregistrée. Complétez la ville et le quartier.');
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        onFeedback('Autorisation de localisation refusée ou indisponible.', true);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await onImportBackup(file);
    e.target.value = '';
  };

  const handleLogoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLogoError(null);
    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
      setLogoError('Choisissez une image JPG, PNG ou WebP.');
      return;
    }
    const dataUrl = await compressLogoFile(file);
    if (!dataUrl) {
      setLogoError('Impossible de charger ce logo.');
      return;
    }
    setLogoDraft(dataUrl);
  };

  const adminUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/admin` : '/admin';

  const handleCopyAdminUrl = async () => {
    try {
      await navigator.clipboard.writeText(adminUrl);
      setCopiedAdminLink(true);
      onFeedback('Lien de la console admin copié.');
      window.setTimeout(() => setCopiedAdminLink(false), 2000);
    } catch {
      onFeedback('Impossible de copier automatiquement.', true);
    }
  };

  const handleCopyInstallUrl = async () => {
    try {
      const url = buildInstallUrl(window.location.origin);
      await navigator.clipboard.writeText(url);
      setCopiedInstallLink(true);
      onFeedback('Lien d’installation copié.');
      window.setTimeout(() => setCopiedInstallLink(false), 2000);
    } catch {
      onFeedback('Impossible de copier automatiquement.', true);
    }
  };

  const handleCopyPrivacyUrl = async () => {
    try {
      const url = `${window.location.origin}/privacy`;
      await navigator.clipboard.writeText(url);
      setCopiedPrivacyLink(true);
      onFeedback('Lien de confidentialité copié.');
      window.setTimeout(() => setCopiedPrivacyLink(false), 2000);
    } catch {
      onFeedback('Impossible de copier automatiquement.', true);
    }
  };

  return (
    <section className="w-full space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-2 pb-1 border-b border-[#e2ecf4] dark:border-[#1e3a4d]">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0f2d42] dark:text-[#e6f4fc]">
            {t(lang, 'Paramètres')}
          </h2>
          <p className="text-xs sm:text-sm text-[#4b677d] dark:text-[#9dbdd2] mt-0.5">
            Configuration de l’atelier, accès et sauvegarde.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
        {/* Left column: Workshop Identity + Team */}
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const composedAddress = [
                streetDraft.trim(),
                neighborhoodDraft.trim(),
                cityDraft.trim(),
                countryDraft.trim(),
              ]
                .filter(Boolean)
                .join(', ');
              void onSaveProfile({
                name: nameDraft.trim(),
                logo: isSafeImageDataUrl(logoDraft) ? logoDraft : '',
                phone: phoneDraft.trim(),
                email: emailDraft.trim(),
                address: composedAddress,
                country: countryDraft.trim(),
                city: cityDraft.trim(),
                neighborhood: neighborhoodDraft.trim(),
                street: streetDraft.trim(),
                lat: latDraft.trim(),
                lng: lngDraft.trim(),
              });
            }}
            className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-5 sm:p-6 space-y-5"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#eef6fc] dark:bg-[#0e2433] border border-[#d5e7f3] dark:border-[#24445a] flex items-center justify-center text-[#0b6fa8] dark:text-[#7cc9f2] shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
                  {t(lang, 'Coordonnées de l’atelier')}
                </h3>
                <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] mt-0.5">
                  Affichées sur vos factures, reçus et partages WhatsApp.
                </p>
              </div>
            </div>

            {/* Logo uploader */}
            <div className="flex flex-wrap items-center gap-4 pt-1">
              {isSafeImageDataUrl(logoDraft) ? (
                <img
                  src={logoDraft}
                  alt={t(lang, 'Logo de l’atelier')}
                  className="w-16 h-16 rounded-xl object-contain border border-[#c9dceb] dark:border-[#2e526b] bg-white p-1 shrink-0"
                />
              ) : (
                <div className="w-16 h-16 rounded-xl border border-dashed border-[#b9d9ea] dark:border-[#2e526b] bg-[#f6fafd] dark:bg-[#0e2230] flex items-center justify-center text-[#698397] shrink-0">
                  <ImagePlus className="w-6 h-6" />
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <label className="min-h-[42px] px-4 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] text-sm font-medium text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1c394d] flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors">
                  <ImagePlus className="w-4 h-4 text-[#0b6fa8] dark:text-[#7cc9f2]" />
                  <span>{t(lang, 'Logo de l’atelier')}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => void handleLogoFile(e)}
                    className="sr-only"
                  />
                </label>
                {isSafeImageDataUrl(logoDraft) && (
                  <button
                    type="button"
                    onClick={() => setLogoDraft('')}
                    className="min-h-[42px] px-3 py-2 rounded-xl border border-[#d9e6f0] dark:border-[#2a4a60] text-xs font-medium text-[#b42318] dark:text-[#ff9d9d] hover:bg-[#fef3f2] dark:hover:bg-[#3a1a1a] flex items-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t(lang, 'Retirer le logo')}</span>
                  </button>
                )}
              </div>
              {logoError && (
                <p className="w-full text-xs text-[#b42318] dark:text-[#ffb4ab]">{logoError}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5 sm:col-span-2">
                <span className="text-sm font-semibold text-[#0f2d42] dark:text-[#e6f4fc]">
                  {t(lang, 'Nom de mon atelier')}
                </span>
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder={t(lang, 'Ex. Couture La Grâce')}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-[#0f2d42] dark:text-[#e6f4fc]">
                  {t(lang, 'Téléphone de l’atelier')}
                </span>
                <input
                  type="tel"
                  inputMode="tel"
                  value={phoneDraft}
                  onChange={(e) => setPhoneDraft(e.target.value)}
                  placeholder="+237 6XX XX XX XX"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] text-[#0f2d42] dark:text-[#e6f4fc] font-mono-num focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-[#0f2d42] dark:text-[#e6f4fc]">
                  {t(lang, 'Adresse Gmail / Email')}
                </span>
                <input
                  type="email"
                  value={emailDraft}
                  onChange={(e) => setEmailDraft(e.target.value)}
                  placeholder="monatelier@gmail.com"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
                />
              </label>

              <div className="sm:col-span-2 pt-2 border-t border-[#e8f0f6] dark:border-[#1f3c50] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#0f2d42] dark:text-[#e6f4fc]">
                    Localisation de l’atelier (reçus &amp; factures)
                  </span>
                  <button
                    type="button"
                    disabled={locating}
                    onClick={handleLocateWorkshop}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#c9dceb] dark:border-[#2e526b] bg-[#f6fafd] dark:bg-[#0e2230] text-xs font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#eaf4fb] dark:hover:bg-[#19364a] flex items-center gap-1.5 disabled:opacity-50 transition-colors"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{locating ? 'Localisation...' : 'Remplir avec ma position'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
                      Pays
                    </span>
                    <input
                      type="text"
                      value={countryDraft}
                      onChange={(e) => setCountryDraft(e.target.value)}
                      placeholder="Ex. Cameroun"
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] text-sm text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
                      Ville
                    </span>
                    <input
                      type="text"
                      value={cityDraft}
                      onChange={(e) => setCityDraft(e.target.value)}
                      placeholder="Ex. Douala, Yaoundé, Bafoussam..."
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] text-sm text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
                      Quartier
                    </span>
                    <input
                      type="text"
                      value={neighborhoodDraft}
                      onChange={(e) => setNeighborhoodDraft(e.target.value)}
                      placeholder="Ex. Akwa, Bonapriso, Bastos..."
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] text-sm text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
                      Rue / Repère
                    </span>
                    <input
                      type="text"
                      value={streetDraft}
                      onChange={(e) => setStreetDraft(e.target.value)}
                      placeholder="Ex. Rue Joss, face pharmacie..."
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] text-sm text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="pt-1 flex justify-end">
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:hover:bg-[#5eb9ec] text-white dark:text-[#08202f] text-sm font-semibold transition-colors whitespace-nowrap"
              >
                {t(lang, 'Enregistrer')}
              </button>
            </div>
          </form>

          {/* Owner-only Team & Employees */}
          {account && account.role !== 'employee' && (
            <EmployeesSettingsSection
              lang={lang}
              employees={employees}
              onEmployeesChange={onEmployeesChange}
              onFeedback={onFeedback}
            />
          )}
        </div>

        {/* Right column: Account, Mobile App, Security, Backup & Admin */}
        <div className="space-y-5">
          {/* Account & Connection */}
          <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-5 sm:p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#eef6fc] dark:bg-[#0e2433] border border-[#d5e7f3] dark:border-[#24445a] flex items-center justify-center text-[#0b6fa8] dark:text-[#7cc9f2] shrink-0">
                <UserCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
                  Compte & connexion
                </h3>
                <p className="text-xs sm:text-sm text-[#4b677d] dark:text-[#9dbdd2] mt-0.5 break-all">
                  {account
                    ? account.email
                    : t(lang, 'Connectez-vous pour retrouver votre cahier sur tous vos téléphones.')}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {account ? (
                <>
                  <button
                    type="button"
                    disabled={syncing || !isOnline}
                    onClick={() => void onSyncNow()}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-sm font-semibold flex items-center gap-2 transition-colors disabled:opacity-60 whitespace-nowrap"
                  >
                    <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                    <span>
                      {t(lang, 'Synchroniser maintenant')}
                      {pendingSyncCount > 0 ? ` (${pendingSyncCount})` : ''}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onSignOut()}
                    className="min-h-[42px] px-4 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] text-sm font-medium text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1c394d] flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>{t(lang, 'Déconnexion')}</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => void onSignIn()}
                    className="min-h-[42px] px-5 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>{t(lang, 'Connexion Google')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenAuthModal}
                    className="min-h-[42px] px-4 py-2 rounded-xl border border-[#0b6fa8] dark:border-[#7cc9f2] text-sm font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#eef7fd] dark:hover:bg-[#1b3a4e] flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>PIN 4 chiffres / Code</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Install on Phone — clean, zero technical/clutter text */}
          <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#eef6fc] dark:bg-[#0e2433] border border-[#d5e7f3] dark:border-[#24445a] flex items-center justify-center text-[#0b6fa8] dark:text-[#7cc9f2] shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
                    {t(lang, 'Installer sur le téléphone')}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#4b677d] dark:text-[#9dbdd2] mt-0.5">
                    Installez l’application sur votre téléphone avec mises à jour automatiques.
                  </p>
                </div>
              </div>
              <PWAInstallButton lang={lang} />
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1 border-t border-[#e8f0f6] dark:border-[#1f3c50]">
              <button
                type="button"
                onClick={() => void handleCopyInstallUrl()}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] text-xs sm:text-sm font-semibold text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1c394d] flex items-center gap-2 whitespace-nowrap transition-colors"
              >
                {copiedInstallLink ? (
                  <Check className="w-4 h-4 text-[#067647] dark:text-[#6ce9a6]" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                <span>{copiedInstallLink ? t(lang, 'Copié') : 'Copier le lien d’accès'}</span>
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(
                  typeof window !== 'undefined'
                    ? buildInstallShareMessage(window.location.origin)
                    : '',
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#067647] hover:bg-[#05603a] text-white text-xs sm:text-sm font-semibold flex items-center gap-2 whitespace-nowrap transition-colors"
              >
                <Share2 className="w-4 h-4" />
                <span>Partager sur WhatsApp</span>
              </a>
            </div>
          </div>

          {/* 4-Digit Manual PIN Security */}
          {account && (
            <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-5 sm:p-6">
              <PinSettingsSection
                hasPin={hasPin}
                pinUpdatedAt={pinUpdatedAt}
                authMethod={account.authMethod}
                userEmail={account.email}
                onPinUpdated={onPinUpdated}
                onFeedback={onFeedback}
              />
            </div>
          )}

          {/* Admin Direct Console Access */}
          {isAdmin && (
            <div className="rounded-2xl border border-[#b9d9ea] dark:border-[#2f5b77] bg-[#f4f9fd] dark:bg-[#10293a] p-5 sm:p-6 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#0b6fa8] dark:bg-[#7cc9f2] text-white dark:text-[#08202f] flex items-center justify-center shrink-0">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
                    Console d’administration
                  </h3>
                  <p className="text-xs sm:text-sm text-[#4b677d] dark:text-[#9dbdd2] mt-0.5">
                    Gérez les ateliers, abonnements, paiements et dépannages en toute autonomie.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap transition-colors"
                >
                  <Shield className="w-4 h-4" />
                  <span>{t(lang, 'Interface admin')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyAdminUrl()}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-sm font-medium text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1c394d] flex items-center gap-2 whitespace-nowrap transition-colors"
                >
                  {copiedAdminLink ? (
                    <Check className="w-4 h-4 text-[#067647] dark:text-[#6ce9a6]" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                  <span>{copiedAdminLink ? t(lang, 'Copié') : t(lang, 'Copier le lien')}</span>
                </button>
              </div>
            </div>
          )}

          {/* JSON Backup & Restore */}
          <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-5 sm:p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#eef6fc] dark:bg-[#0e2433] border border-[#d5e7f3] dark:border-[#24445a] flex items-center justify-center text-[#0b6fa8] dark:text-[#7cc9f2] shrink-0">
                <Database className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
                  {t(lang, 'Sauvegarde et restauration')}
                </h3>
                <p className="text-xs sm:text-sm text-[#4b677d] dark:text-[#9dbdd2] mt-0.5">
                  Exportez ou restaurez vos commandes au format fichier.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={onExportBackup}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-[#0b6fa8] dark:border-[#7cc9f2] text-sm font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#eef7fd] dark:hover:bg-[#1b3a4e] flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>{t(lang, 'Sauvegarder mes notes')}</span>
              </button>

              <label className="min-h-[42px] px-4 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] text-sm font-medium text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1c394d] flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap">
                <Upload className="w-4 h-4" />
                <span>{t(lang, 'Recharger une sauvegarde')}</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={(e) => void handleFile(e)}
                  className="sr-only"
                />
              </label>
            </div>

            {!account && (
              <div className="pt-3 border-t border-[#e5eff6] dark:border-[#1f3c50] flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onLoadSampleData}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#d9e6f0] dark:border-[#2a4a60] text-xs font-medium text-[#4b677d] dark:text-[#9dbdd2] hover:bg-[#eef5fa] dark:hover:bg-[#1c394d] transition-colors whitespace-nowrap"
                >
                  {t(lang, 'Recharger des exemples')}
                </button>
                <button
                  type="button"
                  onClick={onClearLocal}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#d9e6f0] dark:border-[#2a4a60] text-xs font-medium text-[#b42318] dark:text-[#ff9d9d] hover:bg-[#fef3f2] dark:hover:bg-[#3a1a1a] transition-colors whitespace-nowrap"
                >
                  {t(lang, 'Tout effacer (local)')}
                </button>
              </div>
            )}
          </div>

        </div>
      </div>

      {/* Discreet legal footer — privacy & terms are validated during registration */}
      <div className="pt-2 border-t border-[#e2ecf4] dark:border-[#1e3a4d] flex flex-wrap items-center justify-between gap-2 text-xs text-[#5e7a8f] dark:text-[#8db2c9]">
        <span>Cahier du tailleur · Mises à jour automatiques</span>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onOpenPrivacy}
            className="hover:text-[#0b6fa8] dark:hover:text-[#7cc9f2] hover:underline font-medium"
          >
            Politique de confidentialité & conditions
          </button>
          <button
            type="button"
            onClick={() => void handleCopyPrivacyUrl()}
            className="hover:text-[#0b6fa8] dark:hover:text-[#7cc9f2] hover:underline font-medium flex items-center gap-1"
          >
            {copiedPrivacyLink ? (
              <Check className="w-3 h-3 text-[#067647] dark:text-[#6ce9a6]" />
            ) : (
              <Copy className="w-3 h-3" />
            )}
            <span>{copiedPrivacyLink ? t(lang, 'Copié') : 'Lien Play Store'}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
