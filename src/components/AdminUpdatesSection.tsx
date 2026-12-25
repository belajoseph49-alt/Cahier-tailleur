import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Megaphone,
  MessageCircle,
  RefreshCw,
  RotateCcw,
  Send,
  Smartphone,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { resolveApkDistributionInput } from '../utils/installLink';
import type { AppAnnouncementRecord } from '../utils/tailor';
import { ApkDownloadLink } from './ApkDownloadLink';
import {
  buildUpdateWhatsAppMessage,
  buildWhatsAppLink,
  filterWorkshopsForBroadcast,
  type BroadcastAudience,
} from '../utils/updateBroadcast';
import type { AdminWorkshop } from './AdminWorkshopDrawer';

interface AdminUpdatesSectionProps {
  workshops: AdminWorkshop[];
  onFeedback: (msg: string, isError?: boolean) => void;
}

export function AdminUpdatesSection({
  workshops,
  onFeedback,
}: AdminUpdatesSectionProps) {
  const [announcements, setAnnouncements] = useState<AppAnnouncementRecord[]>([]);
  const [loading, setLoading] = useState(false);

  // Publish form
  const [version, setVersion] = useState('v2.5');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  // WhatsApp broadcast state
  const [selectedAnnouncementId, setSelectedAnnouncementId] = useState<number | null>(null);
  const [audience, setAudience] = useState<BroadcastAudience>('new_30d');
  const [sentIds, setSentIds] = useState<Set<number>>(new Set());
  const [copiedMsg, setCopiedMsg] = useState(false);

  // Android APK distribution state
  const [githubRepoInput, setGithubRepoInput] = useState('');
  const [apkUrlInput, setApkUrlInput] = useState('');
  const [activeApkUrl, setActiveApkUrl] = useState('');
  const [apkSource, setApkSource] = useState<string>('none');
  const [apkAvailable, setApkAvailable] = useState<boolean | null>(null);
  const [checkingApk, setCheckingApk] = useState(false);
  const [savingApk, setSavingApk] = useState(false);
  const [copiedApkLink, setCopiedApkLink] = useState(false);

  const loadAppDistribution = useCallback(async (fresh = false) => {
    if (fresh) setCheckingApk(true);
    try {
      const res = await fetch(
        fresh ? '/api/app-distribution?fresh=1' : '/api/app-distribution?check=1',
        { cache: 'no-store' },
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        apkUrl?: string | null;
        githubRepo?: string;
        source?: string;
        available?: boolean;
      };
      const nextUrl = typeof data.apkUrl === 'string' ? data.apkUrl : '';
      setActiveApkUrl(nextUrl);
      setGithubRepoInput(data.githubRepo || '');
      setApkUrlInput(nextUrl);
      setApkSource(data.source || 'none');
      setApkAvailable(typeof data.available === 'boolean' ? data.available : null);
    } catch {
      // ignore initial load error
    } finally {
      if (fresh) setCheckingApk(false);
    }
  }, []);

  const loadAnnouncements = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/admin/announcements');
      if (res.ok) {
        const data = (await res.json()) as { announcements?: AppAnnouncementRecord[] };
        const list = data.announcements ?? [];
        setAnnouncements(list);
        if (list.length > 0) {
          setSelectedAnnouncementId((prev) => prev ?? list[0].id);
        }
      }
    } catch {
      onFeedback('Impossible de charger les mises à jour.', true);
    } finally {
      setLoading(false);
    }
  }, [onFeedback]);

  useEffect(() => {
    void loadAnnouncements();
    void loadAppDistribution();
  }, [loadAnnouncements, loadAppDistribution]);

  const resolvedApkPreview = useMemo(
    () =>
      resolveApkDistributionInput({
        githubRepo: githubRepoInput,
        apkUrl: apkUrlInput,
      }),
    [githubRepoInput, apkUrlInput],
  );

  const handleSaveApkDistribution = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingApk(true);
    try {
      const res = await authFetch('/api/admin/app-distribution', {
        method: 'PUT',
        body: JSON.stringify({
          githubRepo: githubRepoInput.trim(),
          apkUrl: apkUrlInput.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        apkUrl?: string | null;
        githubRepo?: string;
        available?: boolean;
        error?: string;
      };
      if (!res.ok) {
        onFeedback(data.error || 'Impossible d’enregistrer le lien APK Android.', true);
        return;
      }
      const savedUrl = typeof data.apkUrl === 'string' ? data.apkUrl : '';
      setActiveApkUrl(savedUrl);
      setApkUrlInput(savedUrl);
      setGithubRepoInput(data.githubRepo || '');
      setApkSource(savedUrl ? 'admin' : 'none');
      setApkAvailable(typeof data.available === 'boolean' ? data.available : null);
      onFeedback(
        savedUrl
          ? data.available
            ? 'APK Android prêt et relié instantanément à tous les boutons de téléchargement.'
            : 'Dépôt enregistré. Passez-le en Public sur GitHub et laissez Actions compiler l’APK.'
          : 'Lien APK retiré (retour au mode PWA).',
        Boolean(savedUrl && data.available === false),
      );
    } catch {
      onFeedback('Erreur réseau lors de l’enregistrement du lien APK.', true);
    } finally {
      setSavingApk(false);
    }
  };

  const handleCopyApkUrl = async () => {
    if (!activeApkUrl) return;
    try {
      const fullUrl = activeApkUrl.startsWith('/')
        ? `${window.location.origin}${activeApkUrl}`
        : activeApkUrl;
      await navigator.clipboard.writeText(fullUrl);
      setCopiedApkLink(true);
      onFeedback('Lien de téléchargement APK copié.');
      window.setTimeout(() => setCopiedApkLink(false), 2000);
    } catch {
      onFeedback('Impossible de copier automatiquement.', true);
    }
  };

  const activeAnnouncement = useMemo(
    () =>
      announcements.find((a) => a.id === selectedAnnouncementId) ??
      announcements[0] ??
      null,
    [announcements, selectedAnnouncementId],
  );

  const targetWorkshops = useMemo(
    () => filterWorkshopsForBroadcast(workshops, audience),
    [workshops, audience],
  );

  const nextUnsent = useMemo(
    () => targetWorkshops.find((w) => !sentIds.has(w.id)) ?? null,
    [targetWorkshops, sentIds],
  );

  const appUrl =
    typeof window !== 'undefined' ? window.location.origin : '';

  const previewText = useMemo(() => {
    const v = activeAnnouncement?.version || version || 'v2.5';
    const t = activeAnnouncement?.title || title || 'Nouvelles fonctionnalités disponibles';
    const s =
      activeAnnouncement?.summary ||
      summary ||
      'Prise de mesures améliorée avec virgule et demi-cm\nRelances WhatsApp clients en 1 clic';
    return buildUpdateWhatsAppMessage({
      version: v,
      title: t,
      summary: s,
      atelierName: nextUnsent?.atelierName || targetWorkshops[0]?.atelierName || 'Maison Couture',
      appUrl,
    });
  }, [activeAnnouncement, version, title, summary, nextUnsent, targetWorkshops, appUrl]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !summary.trim()) {
      onFeedback('Indiquez le titre et le détail des nouveautés.', true);
      return;
    }
    setPublishing(true);
    try {
      const res = await authFetch('/api/admin/announcements', {
        method: 'POST',
        body: JSON.stringify({
          version: version.trim() || 'v2.5',
          title: title.trim(),
          summary: summary.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        created?: AppAnnouncementRecord;
        announcements?: AppAnnouncementRecord[];
        error?: string;
      };
      if (!res.ok) {
        onFeedback(data.error || 'Impossible de publier la mise à jour.', true);
        return;
      }
      setAnnouncements(data.announcements ?? []);
      if (data.created) {
        setSelectedAnnouncementId(data.created.id);
      }
      setTitle('');
      setSummary('');
      setSentIds(new Set());
      onFeedback('Mise à jour publiée ! Elle s’affiche désormais dans l’application des utilisateurs.');
    } catch {
      onFeedback('Erreur réseau lors de la publication.', true);
    } finally {
      setPublishing(false);
    }
  };

  const handleDelete = async (id: number) => {
    setDeletingId(id);
    try {
      const res = await authFetch(`/api/admin/announcements/${id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        const data = (await res.json()) as { announcements?: AppAnnouncementRecord[] };
        setAnnouncements(data.announcements ?? []);
        onFeedback('Annonce supprimée.');
      }
    } finally {
      setDeletingId(null);
    }
  };

  const handleCopyBroadcast = async () => {
    try {
      await navigator.clipboard.writeText(previewText);
      setCopiedMsg(true);
      onFeedback('Message de mise à jour copié.');
      window.setTimeout(() => setCopiedMsg(false), 2000);
    } catch {
      onFeedback('Impossible de copier automatiquement.', true);
    }
  };

  const markSent = (id: number) => {
    setSentIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  return (
    <div className="space-y-5">
      {/* Direct Android APK (GitHub Releases) Distribution Card */}
      <form
        onSubmit={(e) => void handleSaveApkDistribution(e)}
        className="rounded-2xl border border-[#e3d4b5] dark:border-[#4b3e24] bg-[#fbf6ea] dark:bg-[#241f14] p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0f5c46] dark:bg-[#d8b268] text-white dark:text-[#0b0f0d] flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-display font-semibold text-[#101613] dark:text-[#f1f4f2]">
                Application Android (APK GitHub)
              </h2>
              <p className="text-xs sm:text-sm text-[#5b665f] dark:text-[#a9b5ae] mt-0.5">
                Collez votre dépôt GitHub (après synchronisation) ou le lien direct du fichier{' '}
                <span className="font-mono-num">cahier-du-tailleur.apk</span> : tous les boutons « Télécharger l’application » et l’écran après création de compte installent instantanément le vrai APK.
              </p>
            </div>
          </div>
          {activeApkUrl && (
            <div className="flex items-center gap-2">
              {apkAvailable === false ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#e3d4b5] dark:border-[#6e5019] bg-[#fbf6ea] dark:bg-[#262116] text-xs font-semibold text-[#9e6e1d] dark:text-[#dfb55b]">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>En attente sur GitHub (dépôt privé / non compilé)</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#cce3d8] dark:border-[#1f4f3c] bg-[#ebf4f0] dark:bg-[#10241c] text-xs font-semibold text-[#0f5c46] dark:text-[#36c18b]">
                  <Check className="w-3.5 h-3.5" />
                  <span>{apkSource === 'local' ? 'APK hébergé actif' : 'APK prêt au téléchargement'}</span>
                </span>
              )}
              <button
                type="button"
                disabled={checkingApk}
                onClick={() => void loadAppDistribution(true)}
                aria-label="Vérifier la disponibilité de l’APK"
                className="min-h-[30px] px-2.5 py-1 rounded-lg border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-xs font-medium text-[#4e5953] dark:text-[#a9b5ae] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] inline-flex items-center gap-1 disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${checkingApk ? 'animate-spin' : ''}`} />
                <span>Vérifier</span>
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
              Dépôt GitHub (compilation automatique APK)
            </span>
            <input
              type="text"
              value={githubRepoInput}
              onChange={(e) => {
                const nextRepo = e.target.value;
                setGithubRepoInput(nextRepo);
                const resolved = resolveApkDistributionInput({ githubRepo: nextRepo });
                if (resolved.apkUrl) {
                  setApkUrlInput(resolved.apkUrl);
                }
              }}
              placeholder="Ex. moncompte/cahier-du-tailleur"
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-sm font-mono-num text-[#101613] dark:text-[#f1f4f2]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
              Lien direct du fichier APK (.apk)
            </span>
            <input
              type="text"
              value={apkUrlInput}
              onChange={(e) => setApkUrlInput(e.target.value)}
              placeholder="https://github.com/.../releases/latest/download/cahier-du-tailleur.apk"
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-sm font-mono-num text-[#101613] dark:text-[#f1f4f2]"
            />
          </label>
        </div>

        {resolvedApkPreview.apkUrl && (
          <p className="text-xs text-[#4e5953] dark:text-[#a9b5ae] break-all">
            Lien APK qui sera appliqué :{' '}
            <strong className="font-mono-num text-[#101613] dark:text-[#f1f4f2]">
              {resolvedApkPreview.apkUrl}
            </strong>
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            {activeApkUrl && (
              <>
                <ApkDownloadLink
                  apkUrl={activeApkUrl}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-xs font-semibold text-[#101613] dark:text-[#f1f4f2] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] inline-flex items-center gap-1.5 transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-[#8c641c] dark:text-[#d8b268]" />
                  <span>Tester l’APK</span>
                </ApkDownloadLink>
                <button
                  type="button"
                  onClick={() => void handleCopyApkUrl()}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-xs font-semibold text-[#101613] dark:text-[#f1f4f2] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] inline-flex items-center gap-1.5 transition-colors"
                >
                  {copiedApkLink ? (
                    <Check className="w-3.5 h-3.5 text-[#0f5c46] dark:text-[#36c18b]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedApkLink ? 'Copié' : 'Copier le lien APK'}</span>
                </button>
              </>
            )}
          </div>

          <button
            type="submit"
            disabled={savingApk}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold flex items-center gap-2 disabled:opacity-50 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>{savingApk ? 'Application...' : 'Activer ce lien APK'}</span>
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
        {/* Left: Publish update into all user apps */}
        <form
          onSubmit={(e) => void handlePublish(e)}
          className="rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#f7f1e3] dark:bg-[#262116] border border-[#e3d4b5] dark:border-[#4b3e24] flex items-center justify-center text-[#8c641c] dark:text-[#d8b268] shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-display font-semibold text-[#101613] dark:text-[#f1f4f2]">
                Publier une mise à jour dans l’application
              </h2>
              <p className="text-xs sm:text-sm text-[#5b665f] dark:text-[#a9b5ae] mt-0.5">
                Dès la publication, une notification s’affiche automatiquement chez tous les tailleurs.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                Version
              </span>
              <input
                type="text"
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                placeholder="v2.5"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm font-mono-num text-[#101613] dark:text-[#f1f4f2]"
              />
            </label>
            <label className="block space-y-1 sm:col-span-2">
              <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                Titre de la nouveauté *
              </span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex. Mesures pro & Relances WhatsApp clients"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
              Nouvelles fonctionnalités (une par ligne) *
            </span>
            <textarea
              rows={4}
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder={`Prise de mesures pro avec virgule et demi-cm\nEnvoi de vos nouveaux modèles et vœux sur WhatsApp\nSynchronisation plus rapide`}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
            />
          </label>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={publishing}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold flex items-center gap-2 disabled:opacity-50 transition-colors"
            >
              <Megaphone className="w-4 h-4" />
              <span>{publishing ? 'Publication...' : 'Publier la mise à jour'}</span>
            </button>
          </div>
        </form>

        {/* Right: WhatsApp Broadcast to New Users */}
        <div className="rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#ebf4f0] dark:bg-[#10241c] border border-[#b9decb] dark:border-[#1f4f3c] flex items-center justify-center text-[#0f5c46] dark:text-[#36c18b] shrink-0">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-display font-semibold text-[#101613] dark:text-[#f1f4f2]">
                Envoyer la mise à jour sur WhatsApp
              </h2>
              <p className="text-xs sm:text-sm text-[#5b665f] dark:text-[#a9b5ae] mt-0.5">
                Prévenez les nouveaux utilisateurs (ou tous vos ateliers) avec un message prêt à l’envoi.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {(
              [
                ['new_7d', 'Nouveaux (7 j)'],
                ['new_30d', 'Nouveaux (30 j)'],
                ['active', 'Actifs & essai'],
                ['all', 'Tous (WhatsApp)'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setAudience(id);
                  setSentIds(new Set());
                }}
                className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                  audience === id
                    ? 'border-[#0f5c46] bg-[#0f5c46] text-white'
                    : 'border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-[#101613] dark:text-[#f1f4f2] hover:bg-[#ebefec] dark:hover:bg-[#1e2722]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="rounded-xl border border-[#e8ede9] dark:border-[#1e2722] bg-[#f4f6f4] dark:bg-[#0d1310] p-3.5 space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6c7770] dark:text-[#89988f]">
              Aperçu du message WhatsApp ({targetWorkshops.length} destinataire
              {targetWorkshops.length > 1 ? 's' : ''})
            </p>
            <pre className="text-xs text-[#101613] dark:text-[#f1f4f2] whitespace-pre-wrap font-sans leading-relaxed max-h-48 overflow-y-auto">
              {previewText}
            </pre>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {nextUnsent ? (
                <a
                  href={buildWhatsAppLink(
                    nextUnsent.atelierPhone,
                    buildUpdateWhatsAppMessage({
                      version: activeAnnouncement?.version || version || 'v2.5',
                      title:
                        activeAnnouncement?.title ||
                        title ||
                        'Nouvelles fonctionnalités disponibles',
                      summary:
                        activeAnnouncement?.summary ||
                        summary ||
                        'Découvrez les nouveautés de Cahier du tailleur.',
                      atelierName: nextUnsent.atelierName,
                      appUrl,
                    }),
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => markSent(nextUnsent.id)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] text-white text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Send className="w-4 h-4" />
                  <span>
                    Envoyer à {nextUnsent.atelierName || nextUnsent.email} ({sentIds.size + 1}/
                    {targetWorkshops.length})
                  </span>
                </a>
              ) : targetWorkshops.length > 0 ? (
                <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#0f5c46] dark:text-[#36c18b]">
                  <Check className="w-4 h-4" />
                  <span>Diffusé aux {targetWorkshops.length} utilisateurs !</span>
                </span>
              ) : (
                <span className="text-xs text-[#5b665f] dark:text-[#a9b5ae]">
                  Aucun atelier avec numéro WhatsApp dans ce filtre.
                </span>
              )}

              <button
                type="button"
                onClick={() => void handleCopyBroadcast()}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] text-xs font-semibold text-[#101613] dark:text-[#f1f4f2] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] flex items-center gap-1.5 transition-colors"
              >
                {copiedMsg ? <Check className="w-4 h-4 text-[#0f5c46]" /> : <Copy className="w-4 h-4" />}
                <span>{copiedMsg ? 'Copié' : 'Copier'}</span>
              </button>
            </div>

            {sentIds.size > 0 && (
              <button
                type="button"
                onClick={() => setSentIds(new Set())}
                className="min-h-[36px] px-3 py-1 rounded-lg border border-[#dfe5e0] dark:border-[#2a3630] text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae] flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Réinitialiser</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Published Updates History & Recipient Queue */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
        <div className="rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#e8ede9] dark:border-[#1e2722]">
            <h3 className="text-sm font-display font-semibold text-[#101613] dark:text-[#f1f4f2]">
              Historique des mises à jour publiées ({announcements.length})
            </h3>
          </div>
          {loading ? (
            <p className="p-5 text-xs text-[#5b665f] dark:text-[#a9b5ae]">Chargement...</p>
          ) : announcements.length === 0 ? (
            <p className="p-5 text-xs text-[#5b665f] dark:text-[#a9b5ae]">
              Aucune mise à jour publiée pour le moment. Publiez-en une ci-dessus pour alerter tous les ateliers.
            </p>
          ) : (
            <div className="divide-y divide-[#e8ede9] dark:divide-[#1e2722]">
              {announcements.map((a) => {
                const selected = activeAnnouncement?.id === a.id;
                return (
                  <div
                    key={a.id}
                    className={`p-4 flex items-start justify-between gap-3 ${
                      selected ? 'bg-[#f4f6f4] dark:bg-[#19211d]' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAnnouncementId(a.id);
                        setSentIds(new Set());
                      }}
                      className="text-start min-w-0 flex-1 space-y-1"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold font-mono-num text-[#8c641c] dark:text-[#d8b268]">
                          {a.version}
                        </span>
                        <span className="text-sm font-semibold text-[#101613] dark:text-[#f1f4f2]">
                          {a.title}
                        </span>
                      </div>
                      <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] whitespace-pre-line">
                        {a.summary}
                      </p>
                      <p className="text-[11px] text-[#6c7770] dark:text-[#89988f]">
                        Publiée le {new Date(a.createdAt).toLocaleDateString('fr-FR')}
                      </p>
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === a.id}
                      onClick={() => void handleDelete(a.id)}
                      aria-label="Supprimer cette mise à jour"
                      className="p-2 rounded-lg text-[#6c7770] hover:text-[#b92b27] hover:bg-[#fdf2f2] dark:hover:bg-[#2d1616] transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Target Users with WhatsApp */}
        <div className="rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#e8ede9] dark:border-[#1e2722]">
            <h3 className="text-sm font-display font-semibold text-[#101613] dark:text-[#f1f4f2]">
              Utilisateurs destinataires ({targetWorkshops.length})
            </h3>
          </div>
          {targetWorkshops.length === 0 ? (
            <p className="p-5 text-xs text-[#5b665f] dark:text-[#a9b5ae]">
              Aucun atelier avec numéro WhatsApp pour ce filtre.
            </p>
          ) : (
            <div className="divide-y divide-[#e8ede9] dark:divide-[#1e2722] max-h-[380px] overflow-y-auto">
              {targetWorkshops.map((w) => {
                const sent = sentIds.has(w.id);
                return (
                  <div
                    key={w.id}
                    className="px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#101613] dark:text-[#f1f4f2] truncate">
                        {w.atelierName || w.email}
                      </p>
                      <p className="text-xs font-mono-num text-[#5b665f] dark:text-[#a9b5ae]">
                        {w.atelierPhone}
                        {sent ? ' · Envoyé' : ''}
                      </p>
                    </div>
                    <a
                      href={buildWhatsAppLink(
                        w.atelierPhone,
                        buildUpdateWhatsAppMessage({
                          version: activeAnnouncement?.version || version || 'v2.5',
                          title:
                            activeAnnouncement?.title ||
                            title ||
                            'Nouvelles fonctionnalités disponibles',
                          summary:
                            activeAnnouncement?.summary ||
                            summary ||
                            'Découvrez les nouveautés de Cahier du tailleur.',
                          atelierName: w.atelierName,
                          appUrl,
                        }),
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => markSent(w.id)}
                      className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors ${
                        sent
                          ? 'border border-[#b9decb] dark:border-[#1f4f3c] bg-[#ebf4f0] dark:bg-[#10241c] text-[#0f5c46] dark:text-[#36c18b]'
                          : 'bg-[#0f5c46] hover:bg-[#0b4a38] text-white'
                      }`}
                    >
                      {sent ? <Check className="w-3.5 h-3.5" /> : <MessageCircle className="w-3.5 h-3.5" />}
                      <span>{sent ? 'Renvoyer' : 'WhatsApp'}</span>
                    </a>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
