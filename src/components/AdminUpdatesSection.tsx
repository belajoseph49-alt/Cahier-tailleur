import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Megaphone,
  MessageCircle,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import type { AppAnnouncementRecord } from '../utils/tailor';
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
  }, [loadAnnouncements]);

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
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
        {/* Left: Publish update into all user apps */}
        <form
          onSubmit={(e) => void handlePublish(e)}
          className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#eef6fc] dark:bg-[#0e2433] border border-[#d5e7f3] dark:border-[#24445a] flex items-center justify-center text-[#0b6fa8] dark:text-[#7cc9f2] shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
                Publier une mise à jour dans l’application
              </h2>
              <p className="text-xs sm:text-sm text-[#4b677d] dark:text-[#9dbdd2] mt-0.5">
                Dès la publication, une notification professionnelle s’affiche automatiquement chez tous les tailleurs.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
                Version
              </span>
              <input
                type="text"
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                placeholder="v2.5"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0e2230] text-sm font-mono-num text-[#0f2d42] dark:text-[#e6f4fc]"
              />
            </label>
            <label className="block space-y-1 sm:col-span-2">
              <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
                Titre de la nouveauté *
              </span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex. Mesures pro & Relances WhatsApp clients"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0e2230] text-sm text-[#0f2d42] dark:text-[#e6f4fc]"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
              Nouvelles fonctionnalités (une par ligne) *
            </span>
            <textarea
              rows={4}
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder={`Prise de mesures pro avec virgule et demi-cm\nEnvoi de vos nouveaux modèles et vœux sur WhatsApp\nSynchronisation plus rapide`}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0e2230] text-sm text-[#0f2d42] dark:text-[#e6f4fc]"
            />
          </label>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={publishing}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-50"
            >
              <Megaphone className="w-4 h-4" />
              <span>{publishing ? 'Publication...' : 'Publier la mise à jour'}</span>
            </button>
          </div>
        </form>

        {/* Right: Professional WhatsApp Broadcast to New Users */}
        <div className="rounded-2xl border border-[#b7e4c7] dark:border-[#245940] bg-white dark:bg-[#132b3b] p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#ecfdf3] dark:bg-[#132f23] border border-[#b7e4c7] dark:border-[#245940] flex items-center justify-center text-[#067647] dark:text-[#6ce9a6] shrink-0">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
                Envoyer la mise à jour sur WhatsApp
              </h2>
              <p className="text-xs sm:text-sm text-[#4b677d] dark:text-[#9dbdd2] mt-0.5">
                Prévenez les nouveaux utilisateurs (ou tous vos ateliers) avec un message professionnel prêt à l’envoi.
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
                    ? 'border-[#067647] bg-[#067647] text-white'
                    : 'border-[#d9e6f0] dark:border-[#2a4a60] bg-[#f8fbfd] dark:bg-[#0e2230] text-[#0f2d42] dark:text-[#e6f4fc]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="rounded-xl border border-[#dce8f1] dark:border-[#24445a] bg-[#f7fafd] dark:bg-[#0c1d29] p-3.5 space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#4b677d] dark:text-[#9dbdd2]">
              Aperçu du message WhatsApp ({targetWorkshops.length} destinataire
              {targetWorkshops.length > 1 ? 's' : ''})
            </p>
            <pre className="text-xs text-[#0f2d42] dark:text-[#e6f4fc] whitespace-pre-wrap font-sans leading-relaxed max-h-48 overflow-y-auto">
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
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#067647] hover:bg-[#05603a] text-white text-xs sm:text-sm font-bold flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Send className="w-4 h-4" />
                  <span>
                    Envoyer à {nextUnsent.atelierName || nextUnsent.email} ({sentIds.size + 1}/
                    {targetWorkshops.length})
                  </span>
                </a>
              ) : targetWorkshops.length > 0 ? (
                <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#067647] dark:text-[#6ce9a6]">
                  <Check className="w-4 h-4" />
                  <span>Diffusé aux {targetWorkshops.length} utilisateurs !</span>
                </span>
              ) : (
                <span className="text-xs text-[#4b677d] dark:text-[#9dbdd2]">
                  Aucun atelier avec numéro WhatsApp dans ce filtre.
                </span>
              )}

              <button
                type="button"
                onClick={() => void handleCopyBroadcast()}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] text-xs font-semibold text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1b3a4e] flex items-center gap-1.5"
              >
                {copiedMsg ? <Check className="w-4 h-4 text-[#067647]" /> : <Copy className="w-4 h-4" />}
                <span>{copiedMsg ? 'Copié' : 'Copier'}</span>
              </button>
            </div>

            {sentIds.size > 0 && (
              <button
                type="button"
                onClick={() => setSentIds(new Set())}
                className="min-h-[36px] px-3 py-1 rounded-lg border border-[#d9e6f0] dark:border-[#2a4a60] text-xs font-semibold text-[#4b677d] dark:text-[#9dbdd2] flex items-center gap-1"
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
        <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#e5eff6] dark:border-[#1f3c50]">
            <h3 className="text-sm font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
              Historique des mises à jour publiées ({announcements.length})
            </h3>
          </div>
          {loading ? (
            <p className="p-5 text-xs text-[#4b677d] dark:text-[#9dbdd2]">Chargement...</p>
          ) : announcements.length === 0 ? (
            <p className="p-5 text-xs text-[#4b677d] dark:text-[#9dbdd2]">
              Aucune mise à jour publiée pour le moment. Publiez-en une ci-dessus pour alerter tous les ateliers.
            </p>
          ) : (
            <div className="divide-y divide-[#e8f0f6] dark:divide-[#1f3c50]">
              {announcements.map((a) => {
                const selected = activeAnnouncement?.id === a.id;
                return (
                  <div
                    key={a.id}
                    className={`p-4 flex items-start justify-between gap-3 ${
                      selected ? 'bg-[#f4f9fd] dark:bg-[#10293a]' : ''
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
                        <span className="text-xs font-bold font-mono-num text-[#0b6fa8] dark:text-[#7cc9f2]">
                          {a.version}
                        </span>
                        <span className="text-sm font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
                          {a.title}
                        </span>
                      </div>
                      <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] whitespace-pre-line">
                        {a.summary}
                      </p>
                      <p className="text-[11px] text-[#698397] dark:text-[#86a8be]">
                        Publiée le {new Date(a.createdAt).toLocaleDateString('fr-FR')}
                      </p>
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === a.id}
                      onClick={() => void handleDelete(a.id)}
                      aria-label="Supprimer cette mise à jour"
                      className="p-2 rounded-lg text-[#698397] hover:text-[#b42318] hover:bg-[#fef3f2] dark:hover:bg-[#3a1a1a]"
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
        <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#e5eff6] dark:border-[#1f3c50]">
            <h3 className="text-sm font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
              Utilisateurs destinataires ({targetWorkshops.length})
            </h3>
          </div>
          {targetWorkshops.length === 0 ? (
            <p className="p-5 text-xs text-[#4b677d] dark:text-[#9dbdd2]">
              Aucun atelier avec numéro WhatsApp pour ce filtre.
            </p>
          ) : (
            <div className="divide-y divide-[#e8f0f6] dark:divide-[#1f3c50] max-h-[380px] overflow-y-auto">
              {targetWorkshops.map((w) => {
                const sent = sentIds.has(w.id);
                return (
                  <div
                    key={w.id}
                    className="px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0f2d42] dark:text-[#e6f4fc] truncate">
                        {w.atelierName || w.email}
                      </p>
                      <p className="text-xs font-mono-num text-[#4b677d] dark:text-[#9dbdd2]">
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
                      className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 shrink-0 ${
                        sent
                          ? 'border border-[#b7e4c7] bg-[#ecfdf3] text-[#067647]'
                          : 'bg-[#067647] hover:bg-[#05603a] text-white'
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
