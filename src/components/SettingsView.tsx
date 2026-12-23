import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileText,
  ImagePlus,
  KeyRound,
  LogIn,
  LogOut,
  Moon,
  RefreshCw,
  Share2,
  Shield,
  Sun,
  Trash2,
  Upload,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { buildInstallShareMessage, buildInstallUrl } from '../utils/installLink';
import { isSafeImageDataUrl, LANGUAGE_OPTIONS, t, type AtelierProfile, type Lang } from '../utils/tailor';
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
  darkMode,
  account,
  hasPin,
  pinUpdatedAt,
  isAdmin,
  isOnline,
  pendingSyncCount,
  localBackupCount,
  syncing,
  onSaveProfile,
  onChangeLang,
  onToggleDark,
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
  const [addressDraft, setAddressDraft] = useState(atelierProfile.address ?? '');
  const [logoError, setLogoError] = useState<string | null>(null);
  const [copiedAdminLink, setCopiedAdminLink] = useState(false);

  useEffect(() => {
    setNameDraft(atelierProfile.name);
    setLogoDraft(atelierProfile.logo ?? '');
    setPhoneDraft(atelierProfile.phone ?? '');
    setEmailDraft(atelierProfile.email ?? '');
    setAddressDraft(atelierProfile.address ?? '');
  }, [
    atelierProfile.name,
    atelierProfile.logo,
    atelierProfile.phone,
    atelierProfile.email,
    atelierProfile.address,
  ]);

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
      window.setTimeout(() => setCopiedAdminLink(false), 2000);
    } catch {
      setCopiedAdminLink(false);
    }
  };

  return (
    <section className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-[#0f2d42] dark:text-[#e6f4fc]">
          {t(lang, 'Paramètres')}
        </h2>
      </div>

      {/* Branded Invoice / Workshop Details */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void onSaveProfile({
            name: nameDraft.trim(),
            logo: isSafeImageDataUrl(logoDraft) ? logoDraft : '',
            phone: phoneDraft.trim(),
            email: emailDraft.trim(),
            address: addressDraft.trim(),
          });
        }}
        className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-5 space-y-4"
      >
        <div>
          <h3 className="text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
            {t(lang, 'Coordonnées de l’atelier')}
          </h3>
          <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] mt-0.5">
            Sur chaque facture et WhatsApp.
          </p>
        </div>

        {/* Logo uploader */}
        <div className="flex flex-wrap items-center gap-4">
          {isSafeImageDataUrl(logoDraft) ? (
            <img
              src={logoDraft}
              alt={t(lang, 'Logo de l’atelier')}
              className="w-16 h-16 rounded-xl object-contain border border-[#c9dceb] dark:border-[#2e526b] bg-white p-1 shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-xl border border-dashed border-[#b9d9ea] dark:border-[#2e526b] bg-[#f4f8fb] dark:bg-[#0e2230] flex items-center justify-center text-[#698397] shrink-0">
              <ImagePlus className="w-6 h-6" />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <label className="min-h-[42px] px-4 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] text-sm font-medium text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1c394d] flex items-center gap-2 cursor-pointer whitespace-nowrap">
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
                className="min-h-[42px] px-3 py-2 rounded-xl border border-[#d9e6f0] dark:border-[#2a4a60] text-xs font-medium text-[#b42318] dark:text-[#ff9d9d] hover:bg-[#fef3f2] dark:hover:bg-[#3a1a1a] flex items-center gap-1.5 whitespace-nowrap"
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

          <label className="block space-y-1.5 sm:col-span-2">
            <span className="text-sm font-semibold text-[#0f2d42] dark:text-[#e6f4fc]">
              {t(lang, 'Adresse de l’atelier')}
            </span>
            <input
              type="text"
              value={addressDraft}
              onChange={(e) => setAddressDraft(e.target.value)}
              placeholder="Quartier, ville, repère..."
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
            />
          </label>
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

      {/* Install on Phone + Offline Sync */}
      <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
              {t(lang, 'Installer sur le téléphone')}
            </h3>
            <p className="text-sm text-[#4b677d] dark:text-[#9dbdd2] flex items-center gap-2">
              {isOnline ? (
                <Wifi className="w-4 h-4 text-[#067647] dark:text-[#6ce9a6] shrink-0" />
              ) : (
                <WifiOff className="w-4 h-4 text-[#b54708] dark:text-[#fdb022] shrink-0" />
              )}
              <span>
                {isOnline ? t(lang, 'En ligne') : t(lang, 'Hors ligne')} ·{' '}
                {pendingSyncCount > 0 ? (
                  <>
                    <span className="font-mono-num ltr-num font-semibold">
                      {pendingSyncCount}
                    </span>{' '}
                    {pendingSyncCount > 1
                      ? t(lang, 'modifications en attente')
                      : t(lang, 'modification en attente')}
                  </>
                ) : (
                  t(lang, 'Synchronisation automatique à la reconnexion.')
                )}
              </span>
            </p>
          </div>
          <PWAInstallButton lang={lang} />
        </div>
        <div className="rounded-xl border border-[#dce8f1] dark:border-[#24445a] bg-[#f4f8fb] dark:bg-[#0c1d29] p-3.5 space-y-2.5">
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
              Lien direct d’installation et de connexion
            </p>
            <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] font-mono-num break-all ltr-num">
              {typeof window !== 'undefined' ? buildInstallUrl(window.location.origin) : '/?install=1'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const url = buildInstallUrl(window.location.origin);
                void navigator.clipboard?.writeText(url).then(
                  () => onFeedback('Lien d’installation copié.'),
                  () => onFeedback('Impossible de copier automatiquement.', true),
                );
              }}
              className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-xs font-semibold text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1c394d] flex items-center gap-1.5 whitespace-nowrap"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copier le lien</span>
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(
                typeof window !== 'undefined'
                  ? buildInstallShareMessage(window.location.origin)
                  : '',
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#067647] hover:bg-[#05603a] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Envoyer sur WhatsApp</span>
            </a>
          </div>
        </div>
        <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2]">
          Android Chrome : <strong>⋮</strong> → <strong>Installer l’application</strong> · iPhone Safari : <strong>Partager</strong> → <strong>Sur l’écran d’accueil</strong>.
        </p>
      </div>

      {/* Language & Theme */}
      <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-5 grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div className="space-y-2">
          <label htmlFor="settings-lang" className="block text-sm font-semibold text-[#0f2d42] dark:text-[#e6f4fc]">
            {t(lang, 'Langue')}
          </label>
          <select
            id="settings-lang"
            value={lang}
            onChange={(e) => void onChangeLang(e.target.value as Lang)}
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <span className="block text-sm font-semibold text-[#0f2d42] dark:text-[#e6f4fc]">
            {t(lang, 'Thème')}
          </span>
          <button
            type="button"
            onClick={onToggleDark}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] text-sm font-medium text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1c394d] flex items-center justify-center gap-2 transition-colors"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span>{darkMode ? t(lang, 'Clair') : t(lang, 'Sombre')}</span>
          </button>
        </div>
      </div>

      {/* Account & Security */}
      <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-5 space-y-4">
        <div>
          <h3 className="text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
            Compte & connexion
          </h3>
          <p className="text-sm text-[#4b677d] dark:text-[#9dbdd2] mt-1">
            {account
              ? `${account.email} · ${t(lang, 'Sauvegarde automatique dans votre compte.')}`
              : t(lang, 'Connectez-vous pour retrouver votre cahier sur tous vos téléphones.')}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {account ? (
            <>
              <button
                type="button"
                disabled={syncing || !isOnline}
                onClick={() => void onSyncNow()}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-sm font-semibold flex items-center gap-2 transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                <span>
                  {t(lang, 'Synchroniser maintenant')}
                  {pendingSyncCount > 0 ? ` (${pendingSyncCount})` : localBackupCount > 0 ? '' : ''}
                </span>
              </button>
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] text-sm font-medium text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1c394d] flex items-center gap-2 transition-colors whitespace-nowrap"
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
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <LogIn className="w-4 h-4" />
                <span>{t(lang, 'Connexion Google')}</span>
              </button>
              <button
                type="button"
                onClick={onOpenAuthModal}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#0b6fa8] dark:border-[#7cc9f2] text-sm font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#eef7fd] dark:hover:bg-[#1b3a4e] flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <KeyRound className="w-4 h-4" />
                <span>PIN 4 chiffres / Code</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* 4-Digit Manual PIN Security */}
      {account && (
        <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-5">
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

      {/* Owner-only Team & Employees */}
      {account && account.role !== 'employee' && (
        <EmployeesSettingsSection
          lang={lang}
          employees={employees}
          onEmployeesChange={onEmployeesChange}
          onFeedback={onFeedback}
        />
      )}

      {/* Admin Direct Link (visible to admin, copyable for phone bookmarking) */}
      {isAdmin && (
        <div className="rounded-2xl border border-[#b9d9ea] dark:border-[#2f5b77] bg-[#f4f9fd] dark:bg-[#10293a] p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-[#0b6fa8] dark:text-[#7cc9f2]" />
            <h3 className="text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
              {t(lang, 'Lien admin pour téléphone')}
            </h3>
          </div>
          <p className="text-xs sm:text-sm font-mono-num text-[#355269] dark:text-[#b6d0e2] break-all">
            {adminUrl}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onOpenAdmin}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap"
            >
              <Shield className="w-4 h-4" />
              <span>{t(lang, 'Interface admin')}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopyAdminUrl()}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-sm font-medium text-[#0f2d42] dark:text-[#e6f4fc] flex items-center gap-2 whitespace-nowrap"
            >
              {copiedAdminLink ? (
                <Check className="w-4 h-4 text-[#067647]" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              <span>{copiedAdminLink ? t(lang, 'Copié') : t(lang, 'Copier le lien')}</span>
            </button>
          </div>
        </div>
      )}

      {/* JSON Backup & Restore */}
      <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-5 space-y-4">
        <div>
          <h3 className="text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
            {t(lang, 'Sauvegarde et restauration')}
          </h3>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onExportBackup}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#0b6fa8] dark:border-[#7cc9f2] text-sm font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#eef7fd] dark:hover:bg-[#1b3a4e] flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>{t(lang, 'Sauvegarder mes notes')}</span>
          </button>

          <label className="min-h-[44px] px-4 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] text-sm font-medium text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1c394d] flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap">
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
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#d9e6f0] dark:border-[#2a4a60] text-xs font-medium text-[#4b677d] dark:text-[#9dbdd2] hover:bg-[#eef5fa] dark:hover:bg-[#1c394d] transition-colors whitespace-nowrap"
            >
              {t(lang, 'Recharger des exemples')}
            </button>
            <button
              type="button"
              onClick={onClearLocal}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#d9e6f0] dark:border-[#2a4a60] text-xs font-medium text-[#b42318] dark:text-[#ff9d9d] hover:bg-[#fef3f2] dark:hover:bg-[#3a1a1a] transition-colors whitespace-nowrap"
            >
              {t(lang, 'Tout effacer (local)')}
            </button>
          </div>
        )}
      </div>

      {/* Privacy Policy (required for Google Play Store) */}
      <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <h3 className="text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc] flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#0b6fa8] dark:text-[#7cc9f2] shrink-0" />
            <span>Politique de confidentialité</span>
          </h3>
          <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] font-mono-num break-all ltr-num">
            {typeof window !== 'undefined' ? `${window.location.origin}/privacy` : '/privacy'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenPrivacy}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-xs font-semibold whitespace-nowrap"
          >
            Ouvrir la page
          </button>
          <button
            type="button"
            onClick={() => {
              const url = `${window.location.origin}/privacy`;
              void navigator.clipboard?.writeText(url).then(
                () => onFeedback('Lien de confidentialité copié.'),
                () => onFeedback('Impossible de copier automatiquement.', true),
              );
            }}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] text-xs font-semibold text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1c394d] flex items-center gap-1.5 whitespace-nowrap"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copier l’URL</span>
          </button>
        </div>
      </div>
    </section>
  );
}
