import React, { useEffect, useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  Download,
  Globe,
  ImagePlus,
  KeyRound,
  LogIn,
  LogOut,
  MapPin,
  Moon,
  RefreshCw,
  Share2,
  Shield,
  Smartphone,
  Sun,
  Tag,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { isNativeCapacitorApp } from '../lib/apiBase';
import {
  buildInstallShareMessage,
  buildInstallUrl,
  resolveApkDistributionInput,
} from '../utils/installLink';
import {
  CURRENCY_OPTIONS,
  getActiveCurrency,
  setActiveCurrency,
  subscribeCurrency,
  type CurrencyCode,
} from '../utils/atelierPro';
import { ta } from '../utils/i18nAtelier';
import { ts } from '../utils/i18nScreens';
import {
  LANGUAGE_OPTIONS,
  isSafeImageDataUrl,
  t,
  type AtelierProfile,
  type Lang,
} from '../utils/tailor';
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
  onOpenAdmin: () => void;
  onOpenPrivacy: () => void;
  onPinUpdated: (pinUpdatedAt: string) => void;
  onFeedback: (msg: string, isError?: boolean) => void;
  employees: EmployeeItem[];
  onEmployeesChange: (next: EmployeeItem[]) => void;
  apkUrl?: string;
  onApkUrlUpdated?: (nextApkUrl: string) => void;
  onExportBackup?: () => void;
  onImportBackup?: (file: File) => Promise<void>;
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
  darkMode,
  account,
  hasPin,
  pinUpdatedAt,
  isAdmin,
  isOnline,
  pendingSyncCount,
  syncing,
  onSaveProfile,
  onChangeLang,
  onToggleDark,
  onSignIn,
  onOpenAuthModal,
  onSignOut,
  onSyncNow,
  onOpenAdmin,
  onOpenPrivacy,
  onPinUpdated,
  onFeedback,
  employees,
  onEmployeesChange,
  apkUrl = '',
  onApkUrlUpdated,
  onExportBackup,
  onImportBackup,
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
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [referralDraft, setReferralDraft] = useState('');
  const [applyingReferral, setApplyingReferral] = useState(false);
  const [referralLinkedMsg, setReferralLinkedMsg] = useState<string | null>(null);
  const [copiedAdminLink, setCopiedAdminLink] = useState(false);
  const [copiedInstallLink, setCopiedInstallLink] = useState(false);
  const [quickGithubRepo, setQuickGithubRepo] = useState('');
  const [savingQuickApk, setSavingQuickApk] = useState(false);
  const [currency, setCurrency] = useState<CurrencyCode>(() => getActiveCurrency());

  useEffect(() => subscribeCurrency(setCurrency), []);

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
      onFeedback(ts(lang, 'geoUnavailableToast'), true);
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
              onFeedback(ts(lang, 'geoPrefilledToast'));
            } else {
              onFeedback(ts(lang, 'geoPartialToast'));
            }
          } else {
            onFeedback(ts(lang, 'geoPartialToast'));
          }
        } catch {
          onFeedback(ts(lang, 'geoPartialToast'));
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        onFeedback(ts(lang, 'geoDeniedToast'), true);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  };

  const handleLogoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLogoError(null);
    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
      setLogoError(ts(lang, 'logoFormatErr'));
      return;
    }
    const dataUrl = await compressLogoFile(file);
    if (!dataUrl) {
      setLogoError(ts(lang, 'logoLoadErr'));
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
      onFeedback(ts(lang, 'adminLinkCopiedToast'));
      window.setTimeout(() => setCopiedAdminLink(false), 2000);
    } catch {
      onFeedback(ts(lang, 'copyFailed'), true);
    }
  };

  const handleCopyInstallUrl = async () => {
    try {
      const url = buildInstallUrl(window.location.origin);
      await navigator.clipboard.writeText(url);
      setCopiedInstallLink(true);
      onFeedback(ts(lang, 'installLinkCopiedToast'));
      window.setTimeout(() => setCopiedInstallLink(false), 2000);
    } catch {
      onFeedback(ts(lang, 'copyFailed'), true);
    }
  };

  const handleApplyReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = referralDraft.trim().toUpperCase();
    if (!cleaned) {
      onFeedback(ts(lang, 'referralEmptyErr'), true);
      return;
    }
    setApplyingReferral(true);
    try {
      const res = await authFetch('/api/referral/apply', {
        method: 'POST',
        body: JSON.stringify({ referralCode: cleaned }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        onFeedback(body.error || ts(lang, 'referralEmptyErr'), true);
        return;
      }
      setReferralLinkedMsg(body.message || `${cleaned} — ${ts(lang, 'referralSavedToast')}`);
      setReferralDraft('');
      onFeedback(body.message || ts(lang, 'referralSavedToast'));
    } catch {
      onFeedback(ts(lang, 'networkError'), true);
    } finally {
      setApplyingReferral(false);
    }
  };

  const handleQuickSaveGithubApk = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolved = resolveApkDistributionInput({
      githubRepo: quickGithubRepo.trim(),
      apkUrl: quickGithubRepo.trim(),
    });
    if (!resolved.apkUrl) {
      onFeedback(
        'Entrez votre dépôt GitHub (ex. moncompte/cahier-du-tailleur) ou un lien .apk valide.',
        true,
      );
      return;
    }
    setSavingQuickApk(true);
    try {
      const res = await authFetch('/api/admin/app-distribution', {
        method: 'PUT',
        body: JSON.stringify({
          githubRepo: resolved.githubRepo,
          apkUrl: resolved.apkUrl,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        apkUrl?: string | null;
        error?: string;
      };
      if (!res.ok || !body.apkUrl) {
        onFeedback(body.error || 'Impossible d’activer le lien APK.', true);
        return;
      }
      onApkUrlUpdated?.(body.apkUrl);
      setQuickGithubRepo('');
      onFeedback('APK Android activé instantanément sur toute l’application.');
    } catch {
      onFeedback('Connexion réseau indisponible.', true);
    } finally {
      setSavingQuickApk(false);
    }
  };

  return (
    <section className="w-full space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
        {/* Left column: Workshop Identity + Team */}
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setPhoneError(null);
              if (phoneDraft.replace(/\D/g, '').length < 8) {
                const msg = ts(lang, 'whatsappRequiredErr');
                setPhoneError(msg);
                onFeedback(msg, true);
                return;
              }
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
            className="rounded-3xl border border-[#e9e3d7] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 sm:p-6 space-y-5 shadow-xs"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#ebf4f0] dark:bg-[#10241c] border border-[#cce3d8] dark:border-[#1f4f3c] flex items-center justify-center text-[#14382c] dark:text-[#36c18b] shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-display font-semibold text-[#17221e] dark:text-[#f1f4f2]">
                  {t(lang, 'Coordonnées de l’atelier')}
                </h3>
                <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] mt-0.5">
                  {ts(lang, 'settingsProfileSub')}
                </p>
              </div>
            </div>

            {/* Logo uploader */}
            <div className="flex flex-wrap items-center gap-4 pt-1">
              {isSafeImageDataUrl(logoDraft) ? (
                <img
                  src={logoDraft}
                  alt={t(lang, 'Logo de l’atelier')}
                  className="w-16 h-16 rounded-2xl object-contain border border-[#e9e3d7] dark:border-[#2a3630] bg-white p-1 shrink-0"
                />
              ) : (
                <div className="w-16 h-16 rounded-2xl border border-dashed border-[#d9d2c3] dark:border-[#324039] bg-[#faf7f2] dark:bg-[#0d1310] flex items-center justify-center text-[#6c7770] dark:text-[#89988f] shrink-0">
                  <ImagePlus className="w-6 h-6" />
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <label className="min-h-[42px] px-4 py-2 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-[#faf7f2] dark:bg-[#0d1310] text-sm font-medium text-[#17221e] dark:text-[#f1f4f2] hover:bg-[#e7ece8] dark:hover:bg-[#1e2722] flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors">
                  <ImagePlus className="w-4 h-4 text-[#a87e34] dark:text-[#d8b268]" />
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
                    className="min-h-[42px] px-3 py-2 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] text-xs font-medium text-[#b92b27] dark:text-[#f27c75] hover:bg-[#fdf2f2] dark:hover:bg-[#2d1616] flex items-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t(lang, 'Retirer le logo')}</span>
                  </button>
                )}
              </div>
              {logoError && (
                <p className="w-full text-xs text-[#b92b27] dark:text-[#f27c75]">{logoError}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5 sm:col-span-2">
                <span className="text-sm font-semibold text-[#17221e] dark:text-[#f1f4f2]">
                  {t(lang, 'Nom de mon atelier')}
                </span>
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder={t(lang, 'Ex. Couture La Grâce')}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-[#faf7f2] dark:bg-[#0d1310] text-[#17221e] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#14382c] dark:focus:ring-[#36c18b]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-[#17221e] dark:text-[#f1f4f2]">
                  {ts(lang, 'atelierWhatsappLabel')}{' '}
                  <span className="text-[#b92b27] dark:text-[#f27c75]">*</span>
                </span>
                <input
                  type="tel"
                  inputMode="tel"
                  required
                  value={phoneDraft}
                  onChange={(e) => {
                    setPhoneDraft(e.target.value);
                    setPhoneError(null);
                  }}
                  placeholder="+237 6XX XX XX XX"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-[#faf7f2] dark:bg-[#0d1310] text-[#17221e] dark:text-[#f1f4f2] font-mono-num focus:outline-none focus:ring-2 focus:ring-[#14382c] dark:focus:ring-[#36c18b]"
                />
                {phoneError && (
                  <p className="text-xs text-[#b92b27] dark:text-[#f27c75]">{phoneError}</p>
                )}
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-[#17221e] dark:text-[#f1f4f2]">
                  {t(lang, 'Adresse Gmail / Email')}
                </span>
                <input
                  type="email"
                  value={emailDraft}
                  onChange={(e) => setEmailDraft(e.target.value)}
                  placeholder="monatelier@gmail.com"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-[#faf7f2] dark:bg-[#0d1310] text-[#17221e] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#14382c] dark:focus:ring-[#36c18b]"
                />
              </label>

              <div className="sm:col-span-2 pt-3 border-t border-[#efeae0] dark:border-[#1e2722] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#17221e] dark:text-[#f1f4f2]">
                    {ts(lang, 'atelierLocationTitle')}
                  </span>
                  <button
                    type="button"
                    disabled={locating}
                    onClick={handleLocateWorkshop}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[#e3d4b5] dark:border-[#4b3e24] bg-[#fbf6ea] dark:bg-[#241f14] text-xs font-semibold text-[#8c641c] dark:text-[#d8b268] hover:bg-[#f4e9cf] dark:hover:bg-[#312919] flex items-center gap-1.5 disabled:opacity-50 transition-colors"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{locating ? ts(lang, 'locatingBtn') : ts(lang, 'locateMeBtn')}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                      {ts(lang, 'countryLabel')}
                    </span>
                    <input
                      type="text"
                      value={countryDraft}
                      onChange={(e) => setCountryDraft(e.target.value)}
                      placeholder={ts(lang, 'countryPh')}
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-[#faf7f2] dark:bg-[#0d1310] text-sm text-[#17221e] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#14382c] dark:focus:ring-[#36c18b]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                      {ts(lang, 'cityLabel')}
                    </span>
                    <input
                      type="text"
                      value={cityDraft}
                      onChange={(e) => setCityDraft(e.target.value)}
                      placeholder={ts(lang, 'cityPh')}
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-[#faf7f2] dark:bg-[#0d1310] text-sm text-[#17221e] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#14382c] dark:focus:ring-[#36c18b]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                      {ts(lang, 'neighborhoodLabel')}
                    </span>
                    <input
                      type="text"
                      value={neighborhoodDraft}
                      onChange={(e) => setNeighborhoodDraft(e.target.value)}
                      placeholder={ts(lang, 'neighborhoodPh')}
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-[#faf7f2] dark:bg-[#0d1310] text-sm text-[#17221e] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#14382c] dark:focus:ring-[#36c18b]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                      {ts(lang, 'streetLabel')}
                    </span>
                    <input
                      type="text"
                      value={streetDraft}
                      onChange={(e) => setStreetDraft(e.target.value)}
                      placeholder={ts(lang, 'streetPh')}
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-[#faf7f2] dark:bg-[#0d1310] text-sm text-[#17221e] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#14382c] dark:focus:ring-[#36c18b]"
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="pt-1 flex justify-end">
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#14382c] hover:bg-[#0e2a21] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold transition-colors whitespace-nowrap shadow-xs"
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

        {/* Right column: Account, Appearance, Mobile App, Security & Admin */}
        <div className="space-y-5">
          {/* Account & Connection */}
          <div className="rounded-3xl border border-[#e9e3d7] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 sm:p-6 space-y-4 shadow-xs">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#ebf4f0] dark:bg-[#10241c] border border-[#cce3d8] dark:border-[#1f4f3c] flex items-center justify-center text-[#14382c] dark:text-[#36c18b] shrink-0">
                <UserCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-display font-semibold text-[#17221e] dark:text-[#f1f4f2]">
                  {ts(lang, 'accountConnTitle')}
                </h3>
                <p
                  className={`text-xs sm:text-sm text-[#5b665f] dark:text-[#a9b5ae] mt-0.5 ${
                    account ? 'break-all' : ''
                  }`}
                >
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
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#14382c] hover:bg-[#0e2a21] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold flex items-center gap-2 transition-colors disabled:opacity-60 whitespace-nowrap"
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
                    className="min-h-[42px] px-4 py-2 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] text-sm font-medium text-[#17221e] dark:text-[#f1f4f2] hover:bg-[#eff3f0] dark:hover:bg-[#1e2722] flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>{t(lang, 'Déconnexion')}</span>
                  </button>
                </>
              ) : (
                <>
                  {!isNativeCapacitorApp() && (
                    <button
                      type="button"
                      onClick={() => void onSignIn()}
                      className="min-h-[42px] px-5 py-2 rounded-xl bg-[#14382c] hover:bg-[#0e2a21] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shadow-xs"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>{t(lang, 'Connexion Google')}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onOpenAuthModal}
                    className={
                      isNativeCapacitorApp()
                        ? 'min-h-[42px] px-5 py-2 rounded-xl bg-[#14382c] hover:bg-[#0e2a21] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shadow-xs'
                        : 'min-h-[42px] px-4 py-2 rounded-xl border border-[#e3d4b5] dark:border-[#4b3e24] bg-[#fbf6ea] dark:bg-[#241f14] text-sm font-semibold text-[#8c641c] dark:text-[#d8b268] hover:bg-[#f4e9cf] dark:hover:bg-[#312919] flex items-center gap-2 transition-colors whitespace-nowrap'
                    }
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>{ts(lang, 'pin4CodeBtn')}</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Appearance & Language */}
          <div className="rounded-3xl border border-[#e9e3d7] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 sm:p-6 space-y-4 shadow-xs">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#f7f1e3] dark:bg-[#262116] border border-[#e3d4b5] dark:border-[#4b3e24] flex items-center justify-center text-[#a87e34] dark:text-[#d8b268] shrink-0">
                <Globe className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-display font-semibold text-[#17221e] dark:text-[#f1f4f2]">
                  {ts(lang, 'appearanceLangTitle')}
                </h3>
                <p className="text-xs sm:text-sm text-[#5b665f] dark:text-[#a9b5ae] mt-0.5">
                  {ts(lang, 'appearanceLangSub')}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                  {t(lang, 'Langue')}
                </span>
                <select
                  value={lang}
                  aria-label={t(lang, 'Langue')}
                  onChange={(e) => void onChangeLang(e.target.value as Lang)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-[#faf7f2] dark:bg-[#0d1310] text-sm font-medium text-[#17221e] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#14382c] dark:focus:ring-[#36c18b]"
                >
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.shortLabel} · {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                  {t(lang, 'Thème')}
                </span>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-[#faf7f2] dark:bg-[#0d1310]">
                  <button
                    type="button"
                    onClick={() => {
                      if (darkMode) onToggleDark();
                    }}
                    aria-pressed={!darkMode}
                    className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                      !darkMode
                        ? 'bg-white text-[#17221e] shadow-xs border border-[#e9e3d7]'
                        : 'text-[#89988f] hover:text-[#f1f4f2]'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5 shrink-0" />
                    <span>{t(lang, 'Clair')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!darkMode) onToggleDark();
                    }}
                    aria-pressed={darkMode}
                    className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                      darkMode
                        ? 'bg-[#1a241f] text-[#d8b268] shadow-xs border border-[#2d3b34]'
                        : 'text-[#5b665f] hover:text-[#17221e]'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5 shrink-0" />
                    <span>{t(lang, 'Sombre')}</span>
                  </button>
                </div>
              </div>

              <label className="block space-y-1.5 sm:col-span-2">
                <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                  {ta(lang, 'currencyLabel')}
                </span>
                <select
                  value={currency}
                  aria-label={ta(lang, 'currencyLabel')}
                  onChange={(e) => {
                    const next = e.target.value as CurrencyCode;
                    setActiveCurrency(next);
                    onFeedback(`${ta(lang, 'currencyLabel')} : ${next}`);
                  }}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-[#faf7f2] dark:bg-[#0d1310] text-sm font-medium text-[#17221e] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#14382c] dark:focus:ring-[#36c18b]"
                >
                  {CURRENCY_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.symbol} · {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {/* Full JSON Backup Export & Import */}
          {(onExportBackup || onImportBackup) && (
            <div className="rounded-3xl border border-[#e9e3d7] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 sm:p-6 space-y-4 shadow-xs">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#ebf4f0] dark:bg-[#10241c] border border-[#cce3d8] dark:border-[#1f4f3c] flex items-center justify-center text-[#14382c] dark:text-[#36c18b] shrink-0">
                  <Download className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-display font-semibold text-[#17221e] dark:text-[#f1f4f2]">
                    {ta(lang, 'backupTitle')}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#5b665f] dark:text-[#a9b5ae] mt-0.5">
                    {ta(lang, 'backupSubtitle')}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {onExportBackup && (
                  <button
                    type="button"
                    data-sound="pop"
                    onClick={onExportBackup}
                    className="group fx-btn min-h-[42px] px-4 py-2 rounded-xl bg-[#14382c] hover:bg-[#0e2a21] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span>{ta(lang, 'exportJsonBtn')}</span>
                  </button>
                )}
                {onImportBackup && (
                  <label className="group fx-btn min-h-[42px] px-4 py-2 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-[#faf7f2] dark:bg-[#0d1310] hover:bg-[#e7ece8] dark:hover:bg-[#1e2722] text-[#17221e] dark:text-[#f1f4f2] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer">
                    <Upload className="w-4 h-4 shrink-0 text-[#14382c] dark:text-[#d8b268]" />
                    <span>{ta(lang, 'importJsonBtn')}</span>
                    <input
                      type="file"
                      accept="application/json,.json"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (file) void onImportBackup(file);
                      }}
                    />
                  </label>
                )}
              </div>
            </div>
          )}

          {/* Install on Phone */}
          <div className="rounded-3xl border border-[#e9e3d7] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 sm:p-6 space-y-4 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#ebf4f0] dark:bg-[#10241c] border border-[#cce3d8] dark:border-[#1f4f3c] flex items-center justify-center text-[#14382c] dark:text-[#36c18b] shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-display font-semibold text-[#17221e] dark:text-[#f1f4f2]">
                    {t(lang, 'Installer sur le téléphone')}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#5b665f] dark:text-[#a9b5ae] mt-0.5">
                    {apkUrl
                      ? ts(lang, 'installApkSub')
                      : ts(lang, 'installPwaSub')}
                  </p>
                </div>
              </div>
              <PWAInstallButton lang={lang} apkUrl={apkUrl} />
            </div>

            {isAdmin && !apkUrl && (
              <form
                onSubmit={(e) => void handleQuickSaveGithubApk(e)}
                className="rounded-2xl border border-[#e3d4b5] dark:border-[#4b3e24] bg-[#fbf6ea] dark:bg-[#241f14] p-3.5 space-y-2.5"
              >
                <p className="text-xs font-semibold text-[#17221e] dark:text-[#f1f4f2]">
                  Coller le lien de votre APK Android (GitHub)
                </p>
                <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae]">
                  Après avoir poussé le projet sur GitHub, entrez votre dépôt (ex.{' '}
                  <span className="font-mono-num">moncompte/cahier-du-tailleur</span>) ou le lien direct du fichier <span className="font-mono-num">.apk</span> : le bouton « Télécharger l’APK Android » apparaîtra aussitôt partout.
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={quickGithubRepo}
                    onChange={(e) => setQuickGithubRepo(e.target.value)}
                    placeholder="moncompte/cahier-du-tailleur ou https://.../cahier-du-tailleur.apk"
                    className="flex-1 min-h-[40px] px-3 py-1.5 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-xs sm:text-sm font-mono-num text-[#17221e] dark:text-[#f1f4f2]"
                  />
                  <button
                    type="submit"
                    disabled={savingQuickApk || !quickGithubRepo.trim()}
                    className="min-h-[40px] px-4 py-1.5 rounded-xl bg-[#14382c] hover:bg-[#0e2a21] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-xs font-semibold disabled:opacity-50 whitespace-nowrap transition-colors"
                  >
                    {savingQuickApk ? 'Activation...' : 'Activer l’APK'}
                  </button>
                </div>
              </form>
            )}

            <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-[#efeae0] dark:border-[#1e2722]">
              <button
                type="button"
                onClick={() => void handleCopyInstallUrl()}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-[#faf7f2] dark:bg-[#0d1310] text-xs sm:text-sm font-semibold text-[#17221e] dark:text-[#f1f4f2] hover:bg-[#e7ece8] dark:hover:bg-[#1e2722] flex items-center gap-2 whitespace-nowrap transition-colors"
              >
                {copiedInstallLink ? (
                  <Check className="w-4 h-4 text-[#14382c] dark:text-[#36c18b]" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                <span>{copiedInstallLink ? t(lang, 'Copié') : ts(lang, 'copyAccessLink')}</span>
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(
                  typeof window !== 'undefined'
                    ? buildInstallShareMessage(window.location.origin)
                    : '',
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#14382c] hover:bg-[#0e2a21] text-white text-xs sm:text-sm font-semibold flex items-center gap-2 whitespace-nowrap transition-colors"
              >
                <Share2 className="w-4 h-4" />
                <span>{ts(lang, 'shareOnWhatsapp')}</span>
              </a>
            </div>
          </div>

          {/* 4-Digit Manual PIN Security */}
          {account && (
            <div className="rounded-3xl border border-[#e9e3d7] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 sm:p-6 shadow-xs">
              <PinSettingsSection
                lang={lang}
                hasPin={hasPin}
                pinUpdatedAt={pinUpdatedAt}
                authMethod={account.authMethod}
                userEmail={account.email}
                onPinUpdated={onPinUpdated}
                onFeedback={onFeedback}
              />
            </div>
          )}

          {/* Field Agent Referral Code Attribution (for manual installs) */}
          {account && account.role !== 'employee' && (
            <form
              onSubmit={(e) => void handleApplyReferral(e)}
              className="rounded-3xl border border-[#e9e3d7] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 sm:p-6 space-y-3.5 shadow-xs"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#f7f1e3] dark:bg-[#262116] border border-[#e3d4b5] dark:border-[#4b3e24] flex items-center justify-center text-[#a87e34] dark:text-[#d8b268] shrink-0">
                  <Tag className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-display font-semibold text-[#17221e] dark:text-[#f1f4f2]">
                    {ts(lang, 'referralTitle')}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#5b665f] dark:text-[#a9b5ae] mt-0.5">
                    {ts(lang, 'referralSub')}
                  </p>
                </div>
              </div>
              {referralLinkedMsg ? (
                <p className="rounded-xl border border-[#b9decb] dark:border-[#1f4f3c] bg-[#ebf4f0] dark:bg-[#10241c] px-3.5 py-2.5 text-xs font-semibold text-[#14382c] dark:text-[#36c18b]">
                  {referralLinkedMsg}
                </p>
              ) : (
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={referralDraft}
                    onChange={(e) => setReferralDraft(e.target.value.toUpperCase())}
                    placeholder="AG-MARC01"
                    className="flex-1 min-h-[42px] px-3.5 py-2 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-[#faf7f2] dark:bg-[#0d1310] text-sm font-mono-num uppercase text-[#17221e] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#14382c] dark:focus:ring-[#36c18b]"
                  />
                  <button
                    type="submit"
                    disabled={applyingReferral || !referralDraft.trim()}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#14382c] hover:bg-[#0e2a21] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    {applyingReferral ? ts(lang, 'validating') : ts(lang, 'validateCodeBtn')}
                  </button>
                </div>
              )}
            </form>
          )}

          {/* Admin Direct Console Access */}
          {isAdmin && (
            <div className="rounded-3xl bg-[#0f1512] dark:bg-[#080b0a] border border-[#1d2b24] text-white p-5 sm:p-6 space-y-4 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#d8b268] text-[#0b0f0d] flex items-center justify-center shrink-0">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-display font-semibold text-white">
                    {ts(lang, 'adminConsoleTitle')}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#a9b8af] mt-0.5">
                    {ts(lang, 'adminConsoleSub')}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#d8b268] hover:bg-[#e5c27b] text-[#0b0f0d] text-sm font-semibold flex items-center gap-2 whitespace-nowrap transition-colors"
                >
                  <Shield className="w-4 h-4" />
                  <span>{t(lang, 'Interface admin')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyAdminUrl()}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-white/15 bg-white/8 text-sm font-medium text-white hover:bg-white/15 flex items-center gap-2 whitespace-nowrap transition-colors"
                >
                  {copiedAdminLink ? (
                    <Check className="w-4 h-4 text-[#36c18b]" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                  <span>{copiedAdminLink ? t(lang, 'Copié') : t(lang, 'Copier le lien')}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Discreet legal footer */}
      <div className="pt-3 border-t border-[#e9e3d7] dark:border-[#232d28] flex flex-wrap items-center justify-between gap-2 text-xs text-[#6c7770] dark:text-[#89988f]">
        <span>{t(lang, 'Cahier du tailleur')}</span>
        <button
          type="button"
          onClick={onOpenPrivacy}
          className="hover:text-[#14382c] dark:hover:text-[#d8b268] hover:underline font-medium"
        >
          {ts(lang, 'privacyTermsLink')}
        </button>
      </div>
    </section>
  );
}
