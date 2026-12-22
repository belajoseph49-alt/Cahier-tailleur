import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { Download, LogIn, LogOut, Moon, RefreshCw, Sun, Upload } from 'lucide-react';
import { t, type Lang } from '../utils/tailor';

interface SettingsViewProps {
  atelier: string;
  lang: Lang;
  darkMode: boolean;
  user: User | null;
  localBackupCount: number;
  syncing: boolean;
  onSaveAtelier: (name: string) => Promise<void>;
  onChangeLang: (lang: Lang) => Promise<void>;
  onToggleDark: () => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSyncLocalToCloud: () => Promise<void>;
  onExportBackup: () => void;
  onImportBackup: (file: File) => Promise<void>;
  onLoadSampleData: () => void;
  onClearLocal: () => void;
}

export function SettingsView({
  atelier,
  lang,
  darkMode,
  user,
  localBackupCount,
  syncing,
  onSaveAtelier,
  onChangeLang,
  onToggleDark,
  onSignIn,
  onSignOut,
  onSyncLocalToCloud,
  onExportBackup,
  onImportBackup,
  onLoadSampleData,
  onClearLocal,
}: SettingsViewProps) {
  const [nameDraft, setNameDraft] = useState(atelier);

  useEffect(() => {
    setNameDraft(atelier);
  }, [atelier]);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await onImportBackup(file);
    e.target.value = '';
  };

  return (
    <section className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-[#0f2d42] dark:text-[#e6f4fc]">
          {t(lang, 'Paramètres')}
        </h2>
      </div>

      {/* Workshop Name */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void onSaveAtelier(nameDraft.trim());
        }}
        className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-5 space-y-3"
      >
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-[#0f2d42] dark:text-[#e6f4fc]">
            {t(lang, 'Nom de mon atelier')}
          </span>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              placeholder={t(lang, 'Ex. Couture La Grâce')}
              className="flex-1 min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
            />
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:hover:bg-[#5eb9ec] text-white dark:text-[#08202f] text-sm font-semibold transition-colors whitespace-nowrap"
            >
              {t(lang, 'Enregistrer')}
            </button>
          </div>
        </label>
      </form>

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
            <option value="fr">Français</option>
            <option value="en">English</option>
            <option value="ar">العربية</option>
            <option value="ff">Fulfulde</option>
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

      {/* Account Sync */}
      <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-5 space-y-4">
        <div>
          <h3 className="text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
            {t(lang, 'Compte Google')}
          </h3>
          <p className="text-sm text-[#4b677d] dark:text-[#9dbdd2] mt-1">
            {user
              ? `${user.email ?? ''} · ${t(lang, 'Sauvegarde automatique dans votre compte.')}`
              : t(lang, 'Connectez-vous pour retrouver votre cahier sur tous vos téléphones.')}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {user ? (
            <>
              {localBackupCount > 0 && (
                <button
                  type="button"
                  disabled={syncing}
                  onClick={() => void onSyncLocalToCloud()}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-sm font-semibold flex items-center gap-2 transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                  <span>
                    {t(lang, 'Importer mes notes locales')} ({localBackupCount})
                  </span>
                </button>
              )}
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
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
              <span>{t(lang, 'Connexion Google')}</span>
            </button>
          )}
        </div>
      </div>

      {/* JSON Backup & Restore */}
      <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-5 space-y-4">
        <div>
          <h3 className="text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
            {t(lang, 'Sauvegarde et restauration')}
          </h3>
          <p className="text-sm text-[#4b677d] dark:text-[#9dbdd2] mt-1">
            {t(lang, 'Exportez régulièrement une sauvegarde JSON pour garder une copie.')}
          </p>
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

        {!user && (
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
    </section>
  );
}
