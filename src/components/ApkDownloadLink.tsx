import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, ExternalLink, Loader2, RefreshCw, X } from 'lucide-react';
import { DEFAULT_APK_FILENAME } from '../utils/installLink';
import { apiFetch, resolveApiUrl } from '../lib/apiBase';
import { ts } from '../utils/i18nScreens';
import type { Lang } from '../utils/tailor';

interface DistributionCheckResponse {
  apkUrl?: string | null;
  downloadUrl?: string | null;
  githubRepo?: string;
  available?: boolean;
  httpStatus?: number;
}

interface ApkDownloadLinkProps {
  lang?: Lang;
  apkUrl: string;
  className: string;
  children: React.ReactNode;
  onStarted?: () => void;
  title?: string;
}

function triggerSameOriginApkDownload(href: string) {
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.setAttribute('download', DEFAULT_APK_FILENAME);
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

/**
 * Downloads the Android APK through the app's own same-origin streaming route
 * so embedded iframes never navigate directly to github.com (which sends
 * X-Frame-Options: DENY and displays "github.com n'autorise pas la connexion.").
 * If the remote GitHub APK is not yet published or the repo is still private,
 * shows a concise in-app guide modal instead of a broken page.
 */
export function ApkDownloadLink({
  lang = 'fr',
  apkUrl,
  className,
  children,
  onStarted,
  title,
}: ApkDownloadLinkProps) {
  const [checking, setChecking] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [info, setInfo] = useState<{
    githubRepo: string;
    httpStatus: number;
    targetUrl: string;
  }>({ githubRepo: '', httpStatus: 404, targetUrl: apkUrl });

  const isLocal = apkUrl.startsWith('/downloads/');

  const verifyAndDownload = async (fromModalRetry = false) => {
    if (isLocal) {
      triggerSameOriginApkDownload(apkUrl);
      onStarted?.();
      return;
    }

    setChecking(true);
    try {
      const res = await apiFetch('/api/app-distribution?fresh=1', { cache: 'no-store' });
      const data = (res.ok ? await res.json() : {}) as DistributionCheckResponse;

      if (data.available) {
        const downloadHref = resolveApiUrl(data.downloadUrl || '/api/app-distribution/download');
        triggerSameOriginApkDownload(downloadHref);
        setGuideOpen(false);
        onStarted?.();
        return;
      }

      setInfo({
        githubRepo: data.githubRepo || '',
        httpStatus: typeof data.httpStatus === 'number' ? data.httpStatus : 404,
        targetUrl: data.apkUrl || apkUrl,
      });
      if (!fromModalRetry) {
        setGuideOpen(true);
      }
    } catch {
      setInfo({
        githubRepo: '',
        httpStatus: 0,
        targetUrl: apkUrl,
      });
      if (!fromModalRetry) {
        setGuideOpen(true);
      }
    } finally {
      setChecking(false);
    }
  };

  const repoSettingsUrl = info.githubRepo
    ? `https://github.com/${info.githubRepo}/settings`
    : info.targetUrl;
  const repoActionsUrl = info.githubRepo
    ? `https://github.com/${info.githubRepo}/actions`
    : info.targetUrl;

  return (
    <>
      <button
        type="button"
        title={title}
        disabled={checking}
        onClick={() => void verifyAndDownload(false)}
        className={`${className} disabled:opacity-70`}
      >
        {checking ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : null}
        {children}
      </button>

      {guideOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={ts(lang, 'apkPendingTitle')}
            className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0b0f0d]/65 backdrop-blur-[2px] p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setGuideOpen(false);
            }}
          >
            <div className="relative w-full max-w-md rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] text-[#101613] dark:text-[#f1f4f2] p-6 shadow-2xl space-y-4">
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label={ts(lang, 'close')}
                className="absolute top-4 end-4 w-9 h-9 rounded-lg flex items-center justify-center text-[#4e5953] dark:text-[#a9b5ae] hover:bg-[#ebefec] dark:hover:bg-[#1e2722]"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-start gap-3 pe-8">
                <div className="w-10 h-10 rounded-xl bg-[#fbf6ea] dark:bg-[#262116] border border-[#e3d4b5] dark:border-[#6e5019] flex items-center justify-center text-[#9e6e1d] dark:text-[#dfb55b] shrink-0">
                  <AlertCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-display font-semibold text-[#101613] dark:text-[#f1f4f2]">
                    {ts(lang, 'apkPendingTitle')}
                  </h3>
                  <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] mt-0.5">
                    {info.githubRepo ? (
                      <>
                        Dépôt : <span className="font-mono-num font-semibold">{info.githubRepo}</span>
                      </>
                    ) : (
                      'Le fichier APK distant n’est pas encore accessible.'
                    )}
                  </p>
                </div>
              </div>

              <ol className="space-y-2 text-xs sm:text-sm text-[#4e5953] dark:text-[#a9b5ae] list-decimal list-inside leading-relaxed rounded-xl border border-[#dfe5e0] dark:border-[#232d28] bg-[#f4f6f4] dark:bg-[#0d1310] p-3.5">
                <li>
                  Dans GitHub, passez le dépôt en <strong>Public</strong> (<em>Settings → Danger Zone → Change visibility</em>) pour autoriser le téléchargement direct.
                </li>
                <li>
                  Ouvrez l’onglet <strong>Actions</strong> sur GitHub et vérifiez que le workflow <strong>Build Android APK</strong> est terminé avec succès.
                </li>
                <li>
                  Revenez ici et touchez <strong>Vérifier à nouveau</strong> : le téléchargement de <span className="font-mono-num">cahier-du-tailleur.apk</span> démarrera aussitôt.
                </li>
              </ol>

              <div className="flex flex-wrap gap-2">
                {info.githubRepo && (
                  <>
                    <a
                      href={repoSettingsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 min-h-[40px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-xs font-semibold text-[#101613] dark:text-[#f1f4f2] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Réglages GitHub</span>
                    </a>
                    <a
                      href={repoActionsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 min-h-[40px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-xs font-semibold text-[#101613] dark:text-[#f1f4f2] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Actions APK</span>
                    </a>
                  </>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                <button
                  type="button"
                  disabled={checking}
                  onClick={() => void verifyAndDownload(true)}
                  className="flex-1 min-h-[42px] px-4 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
                  <span>{checking ? ts(lang, 'verifying') : ts(lang, 'apkCheckAgainBtn')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setGuideOpen(false)}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] text-sm font-medium text-[#101613] dark:text-[#f1f4f2] hover:bg-[#ebefec] dark:hover:bg-[#1e2722]"
                >
                  {ts(lang, 'close')}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
