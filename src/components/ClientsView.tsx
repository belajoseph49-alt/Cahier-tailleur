import { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Megaphone,
  MessageCircle,
  Plus,
  RotateCcw,
  Ruler,
  Search,
  Send,
  Sparkles,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  buildWhatsAppUrl,
  formatMeasurementsText,
  formatMoney,
  t,
  type AtelierProfile,
  type ClientGroup,
  type Lang,
  type SavedClientRecord,
  type TailorOrder,
} from '../utils/tailor';
import {
  CLIENT_CAMPAIGN_TEMPLATES,
  buildClientCampaignMessage,
  buildClientCampaignWhatsAppUrl,
  mergePermanentClients,
  type ClientCampaignTemplateId,
} from '../utils/clientCampaigns';

interface ClientsViewProps {
  clients: ClientGroup[];
  orders: TailorOrder[];
  savedClients: SavedClientRecord[];
  atelierProfile: AtelierProfile;
  lang: Lang;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onNewOrderForClient: (client: ClientGroup) => void;
  onOpenClientOrders: (clientName: string) => void;
  onAddPermanentClient: (input: {
    nom: string;
    tel: string;
    autres?: string;
  }) => Promise<void>;
  onDeletePermanentClient: (clientKey: string) => Promise<void>;
  onFeedback: (msg: string, isError?: boolean) => void;
}

export function ClientsView({
  clients,
  orders,
  savedClients,
  atelierProfile,
  lang,
  searchQuery,
  onSearchChange,
  onNewOrderForClient,
  onOpenClientOrders,
  onAddPermanentClient,
  onDeletePermanentClient,
  onFeedback,
}: ClientsViewProps) {
  const [openMeasures, setOpenMeasures] = useState<Set<string>>(new Set());
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);

  // Add client form
  const [showAddClient, setShowAddClient] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');
  const [newClientNote, setNewClientNote] = useState('');
  const [savingClient, setSavingClient] = useState(false);

  // WhatsApp Campaigns & Relances studio
  const [showCampaignStudio, setShowCampaignStudio] = useState(false);
  const [template, setTemplate] = useState<ClientCampaignTemplateId>('nouveaux_modeles');
  const [modelTitle, setModelTitle] = useState('');
  const [modelPrice, setModelPrice] = useState('');
  const [customText, setCustomText] = useState('');
  const [sentKeys, setSentKeys] = useState<Set<string>>(new Set());
  const [copiedMsg, setCopiedMsg] = useState(false);

  const clientGroupByKey = useMemo(() => {
    const map = new Map<string, ClientGroup>();
    for (const c of clients) {
      map.set(c.key.trim().toLowerCase().replace(/\s+/g, ' '), c);
    }
    return map;
  }, [clients]);

  const permanentClients = useMemo(
    () => mergePermanentClients(orders, savedClients),
    [orders, savedClients],
  );

  const q = searchQuery.trim().toLowerCase();
  const visible = useMemo(() => {
    if (!q) return permanentClients;
    return permanentClients.filter(
      (c) =>
        c.nom.toLowerCase().includes(q) || c.tel.toLowerCase().includes(q),
    );
  }, [permanentClients, q]);

  const whatsappClients = useMemo(
    () => permanentClients.filter((c) => c.hasWhatsApp),
    [permanentClients],
  );

  const nextUnsentClient = useMemo(
    () => whatsappClients.find((c) => !sentKeys.has(c.clientKey)) ?? null,
    [whatsappClients, sentKeys],
  );

  const previewClientName = nextUnsentClient?.nom || permanentClients[0]?.nom || 'Aminata';
  const previewMessage = useMemo(
    () =>
      buildClientCampaignMessage({
        template,
        clientName: previewClientName,
        atelierName: atelierProfile.name,
        atelierPhone: atelierProfile.phone,
        atelierAddress: atelierProfile.address,
        modelTitle,
        modelPrice,
        customText,
      }),
    [
      template,
      previewClientName,
      atelierProfile.name,
      atelierProfile.phone,
      atelierProfile.address,
      modelTitle,
      modelPrice,
      customText,
    ],
  );

  const toggleMeasures = (key: string) => {
    setOpenMeasures((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleSaveNewClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClientName.trim()) return;
    setSavingClient(true);
    try {
      await onAddPermanentClient({
        nom: newClientName.trim(),
        tel: newClientPhone.trim(),
        autres: newClientNote.trim(),
      });
      setNewClientName('');
      setNewClientPhone('');
      setNewClientNote('');
      setShowAddClient(false);
    } finally {
      setSavingClient(false);
    }
  };

  const handleConfirmDelete = async (clientKey: string) => {
    setDeletingKey(clientKey);
    try {
      await onDeletePermanentClient(clientKey);
      setConfirmDeleteKey(null);
    } finally {
      setDeletingKey(null);
    }
  };

  const handleCopyCampaign = async () => {
    try {
      await navigator.clipboard.writeText(previewMessage);
      setCopiedMsg(true);
      onFeedback('Message copié pour WhatsApp.');
      window.setTimeout(() => setCopiedMsg(false), 2000);
    } catch {
      onFeedback('Impossible de copier le message.', true);
    }
  };

  const markSent = (key: string) => {
    setSentKeys((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  };

  return (
    <section className="space-y-5">
      {/* Header row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#0f2d42] dark:text-[#e6f4fc]">
            {t(lang, 'Clients')}{' '}
            <span className="text-base font-medium font-mono-num text-[#4b677d] dark:text-[#9dbdd2]">
              ({visible.length})
            </span>
          </h2>
          <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] mt-0.5">
            Vos clients restent enregistrés à vie dans votre base (avec leurs mesures), sauf suppression manuelle.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:flex-initial sm:w-64">
            <Search
              className="w-4 h-4 text-[#698397] dark:text-[#86a8be] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t(lang, 'Chercher un client')}
              aria-label={t(lang, 'Chercher un client')}
              className="w-full min-h-[42px] ps-10 pe-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-sm text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowCampaignStudio((v) => !v)}
            className={`min-h-[42px] px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap ${
              showCampaignStudio
                ? 'bg-[#067647] text-white'
                : 'border border-[#b7e4c7] dark:border-[#245940] bg-[#f2fbf5] dark:bg-[#132f23] text-[#067647] dark:text-[#6ce9a6] hover:bg-[#e5f6eb] dark:hover:bg-[#194030]'
            }`}
          >
            <Megaphone className="w-4 h-4 shrink-0" />
            <span>Relances &amp; modèles WhatsApp</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddClient((v) => !v)}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:hover:bg-[#5eb9ec] text-white dark:text-[#08202f] text-sm font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4 shrink-0" />
            <span>Ajouter un client</span>
          </button>
        </div>
      </div>

      {/* Add permanent client inline card */}
      {showAddClient && (
        <form
          onSubmit={(e) => void handleSaveNewClient(e)}
          className="rounded-2xl border border-[#b9d9ea] dark:border-[#2f5b77] bg-white dark:bg-[#132b3b] p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#0f2d42] dark:text-[#e6f4fc] flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#0b6fa8] dark:text-[#7cc9f2]" />
              <span>Enregistrer un client dans votre base</span>
            </h3>
            <button
              type="button"
              onClick={() => setShowAddClient(false)}
              aria-label="Fermer"
              className="p-1.5 rounded-lg text-[#4b677d] hover:bg-[#eef5fa] dark:hover:bg-[#1b3a4e]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={newClientName}
              onChange={(e) => setNewClientName(e.target.value)}
              placeholder="Nom complet du client *"
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0e2230] text-sm text-[#0f2d42] dark:text-[#e6f4fc]"
            />
            <input
              type="tel"
              inputMode="tel"
              value={newClientPhone}
              onChange={(e) => setNewClientPhone(e.target.value)}
              placeholder="Numéro WhatsApp (ex. 677 XX XX XX)"
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0e2230] text-sm font-mono-num text-[#0f2d42] dark:text-[#e6f4fc]"
            />
            <input
              type="text"
              value={newClientNote}
              onChange={(e) => setNewClientNote(e.target.value)}
              placeholder="Préférences / note (optionnel)"
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0e2230] text-sm text-[#0f2d42] dark:text-[#e6f4fc]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddClient(false)}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] text-xs font-semibold text-[#4b677d] dark:text-[#9dbdd2]"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={savingClient || !newClientName.trim()}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-xs font-semibold disabled:opacity-50"
            >
              {savingClient ? 'Enregistrement...' : 'Enregistrer le client'}
            </button>
          </div>
        </form>
      )}

      {/* WhatsApp Campaigns & Relances Studio */}
      {showCampaignStudio && (
        <div className="rounded-2xl border border-[#b7e4c7] dark:border-[#245940] bg-white dark:bg-[#132b3b] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#ecfdf3] dark:bg-[#132f23] border border-[#b7e4c7] dark:border-[#245940] flex items-center justify-center text-[#067647] dark:text-[#6ce9a6] shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
                  Relances clients &amp; Nouveaux modèles sur WhatsApp
                </h3>
                <p className="text-xs sm:text-sm text-[#4b677d] dark:text-[#9dbdd2] mt-0.5">
                  Souhaitez Joyeux Noël, proposez vos nouveaux modèles ou relancez tous vos clients en un clic ({whatsappClients.length} client{whatsappClients.length > 1 ? 's' : ''} avec WhatsApp).
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowCampaignStudio(false)}
              aria-label="Fermer le panneau de campagne"
              className="p-1.5 rounded-lg text-[#4b677d] hover:bg-[#eef5fa] dark:hover:bg-[#1b3a4e]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Template selector */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {CLIENT_CAMPAIGN_TEMPLATES.map((tpl) => {
              const active = template === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    setTemplate(tpl.id);
                    setSentKeys(new Set());
                  }}
                  className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold text-start transition-colors ${
                    active
                      ? 'border-[#067647] bg-[#067647] text-white'
                      : 'border-[#d9e6f0] dark:border-[#2a4a60] bg-[#f8fbfd] dark:bg-[#0e2230] text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1b3a4e]'
                  }`}
                >
                  {tpl.label}
                </button>
              );
            })}
          </div>

          {template === 'nouveaux_modeles' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
                  Nom du nouveau modèle / collection
                </span>
                <input
                  type="text"
                  value={modelTitle}
                  onChange={(e) => setModelTitle(e.target.value)}
                  placeholder="Ex. Collection Bazin brodé & robes de soirée"
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0e2230] text-sm text-[#0f2d42] dark:text-[#e6f4fc]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
                  Tarif indicatif (optionnel)
                </span>
                <input
                  type="text"
                  value={modelPrice}
                  onChange={(e) => setModelPrice(e.target.value)}
                  placeholder="Ex. 15 000 FCFA"
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0e2230] text-sm font-mono-num text-[#0f2d42] dark:text-[#e6f4fc]"
                />
              </label>
            </div>
          )}

          {template === 'perso' && (
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#355269] dark:text-[#b6d0e2]">
                Votre message personnalisé
              </span>
              <textarea
                rows={3}
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                placeholder="Écrivez votre annonce, promotion ou message de relance..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-[#f8fbfd] dark:bg-[#0e2230] text-sm text-[#0f2d42] dark:text-[#e6f4fc]"
              />
            </label>
          )}

          {/* Message Preview */}
          <div className="rounded-xl border border-[#dce8f1] dark:border-[#24445a] bg-[#f7fafd] dark:bg-[#0c1d29] p-3.5 space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#4b677d] dark:text-[#9dbdd2]">
              Aperçu du message ({previewClientName})
            </p>
            <pre className="text-xs sm:text-sm text-[#0f2d42] dark:text-[#e6f4fc] whitespace-pre-wrap font-sans leading-relaxed">
              {previewMessage}
            </pre>
          </div>

          {/* Primary Send Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              {nextUnsentClient ? (
                <a
                  href={buildClientCampaignWhatsAppUrl(nextUnsentClient.tel, {
                    template,
                    clientName: nextUnsentClient.nom,
                    atelierName: atelierProfile.name,
                    atelierPhone: atelierProfile.phone,
                    atelierAddress: atelierProfile.address,
                    modelTitle,
                    modelPrice,
                    customText,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => markSent(nextUnsentClient.clientKey)}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#067647] hover:bg-[#05603a] text-white text-sm font-bold flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Send className="w-4 h-4 shrink-0" />
                  <span>
                    Envoyer à {nextUnsentClient.nom} ({sentKeys.size + 1}/{whatsappClients.length})
                  </span>
                </a>
              ) : whatsappClients.length > 0 ? (
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#067647] dark:text-[#6ce9a6]">
                  <Check className="w-4 h-4" />
                  <span>Tous vos {whatsappClients.length} clients ont été contactés !</span>
                </span>
              ) : (
                <span className="text-xs text-[#4b677d] dark:text-[#9dbdd2]">
                  Ajoutez le numéro WhatsApp de vos clients pour lancer l’envoi.
                </span>
              )}

              <button
                type="button"
                onClick={() => void handleCopyCampaign()}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] text-xs sm:text-sm font-semibold text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1c394d] flex items-center gap-1.5 whitespace-nowrap"
              >
                {copiedMsg ? (
                  <Check className="w-4 h-4 text-[#067647]" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                <span>{copiedMsg ? 'Copié' : 'Copier pour liste de diffusion'}</span>
              </button>
            </div>

            {sentKeys.size > 0 && (
              <button
                type="button"
                onClick={() => setSentKeys(new Set())}
                className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#d9e6f0] dark:border-[#2a4a60] text-xs font-semibold text-[#4b677d] dark:text-[#9dbdd2] hover:bg-[#eef5fa] dark:hover:bg-[#1b3a4e] flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Réinitialiser ({sentKeys.size}/{whatsappClients.length})</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Client Cards */}
      {visible.length === 0 ? (
        <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-8 text-center text-sm text-[#4b677d] dark:text-[#9dbdd2]">
          Aucun client enregistré pour le moment. Chaque commande ou ajout enregistre automatiquement votre client à vie.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visible.map((client) => {
            const group = clientGroupByKey.get(client.clientKey);
            const fallbackGroup: ClientGroup = group ?? {
              key: client.clientKey,
              name: client.nom,
              phone: client.tel,
              orders: [],
              totalBilled: 0,
              totalDue: client.totalBalance,
              hasLate: false,
              latestMeasurements: client.savedM,
              latestAutres: client.savedAutres,
            };
            const waUrl = showCampaignStudio && client.hasWhatsApp
              ? buildClientCampaignWhatsAppUrl(client.tel, {
                  template,
                  clientName: client.nom,
                  atelierName: atelierProfile.name,
                  atelierPhone: atelierProfile.phone,
                  atelierAddress: atelierProfile.address,
                  modelTitle,
                  modelPrice,
                  customText,
                })
              : buildWhatsAppUrl(
                  client.tel,
                  `${t(lang, 'Bonjour')} ${client.nom}`,
                );
            const measurements = formatMeasurementsText(
              lang,
              fallbackGroup.latestMeasurements,
              fallbackGroup.latestAutres,
            );
            const isMeasuresOpen = openMeasures.has(client.clientKey);
            const isSent = sentKeys.has(client.clientKey);
            const isConfirmingDel = confirmDeleteKey === client.clientKey;

            return (
              <div
                key={client.clientKey}
                className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-4 sm:p-5 flex flex-col gap-3.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      aria-hidden="true"
                      className={`w-11 h-11 rounded-full shrink-0 flex items-center justify-center text-base font-bold uppercase ${
                        fallbackGroup.hasLate
                          ? 'bg-[#fee4e2] dark:bg-[#4a2020] text-[#b42318] dark:text-[#ffb4ab]'
                          : 'bg-[#e6f2fa] dark:bg-[#1c3d54] text-[#0b6fa8] dark:text-[#7cc9f2]'
                      }`}
                    >
                      {client.nom.trim().charAt(0) || '?'}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-base sm:text-lg font-bold text-[#0f2d42] dark:text-[#e6f4fc] truncate">
                        {client.nom}
                      </h3>
                      <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] mt-0.5 flex flex-wrap items-center gap-x-1.5">
                        {client.tel && (
                          <span className="font-mono-num ltr-num">{client.tel}</span>
                        )}
                        {client.tel && <span aria-hidden="true">·</span>}
                        <span>
                          {client.ordersCount}{' '}
                          {client.ordersCount > 1 ? t(lang, 'commandes') : t(lang, 'commande')}
                        </span>
                        {isSent && (
                          <span className="text-[#067647] dark:text-[#6ce9a6] font-semibold">
                            · Message envoyé
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-end">
                      <p
                        className={`text-sm sm:text-base font-bold font-mono-num whitespace-nowrap ${
                          client.totalBalance > 0
                            ? 'text-[#0f2d42] dark:text-[#e6f4fc]'
                            : 'text-[#067647] dark:text-[#6ce9a6]'
                        }`}
                      >
                        {client.totalBalance > 0 ? (
                          <span className="ltr-num">{formatMoney(client.totalBalance)}</span>
                        ) : (
                          t(lang, 'Payé')
                        )}
                      </p>
                      {client.totalBalance > 0 && (
                        <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2]">
                          {t(lang, 'Reste')}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {measurements && (
                  <div className="border-t border-[#e5eff6] dark:border-[#1f3c50] pt-2">
                    <button
                      type="button"
                      onClick={() => toggleMeasures(client.clientKey)}
                      aria-expanded={isMeasuresOpen}
                      className="w-full min-h-[38px] flex items-center justify-between text-xs font-semibold text-[#0b6fa8] dark:text-[#7cc9f2]"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Ruler className="w-3.5 h-3.5" />
                        <span>{t(lang, 'Mesures')}</span>
                      </span>
                      {isMeasuresOpen ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                    {isMeasuresOpen && (
                      <p className="mt-1.5 text-sm text-[#355269] dark:text-[#b6d0e2] whitespace-pre-line font-mono-num leading-relaxed">
                        {measurements}
                      </p>
                    )}
                  </div>
                )}

                {isConfirmingDel ? (
                  <div className="rounded-xl border border-[#f5c2c0] dark:border-[#7a2a2a] bg-[#fef3f2] dark:bg-[#3a1a1a] p-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#b42318] dark:text-[#ffb4ab]">
                      Retirer {client.nom} de votre base clients ?
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={deletingKey === client.clientKey}
                        onClick={() => void handleConfirmDelete(client.clientKey)}
                        className="min-h-[34px] px-3 py-1 rounded-lg bg-[#b42318] text-white text-xs font-semibold disabled:opacity-50"
                      >
                        Supprimer
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteKey(null)}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#d9e6f0] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-xs font-medium text-[#4b677d] dark:text-[#9dbdd2]"
                      >
                        Annuler
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#e5eff6] dark:border-[#1f3c50]">
                    <button
                      type="button"
                      onClick={() => onNewOrderForClient(fallbackGroup)}
                      className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:hover:bg-[#5eb9ec] text-white dark:text-[#08202f] text-sm font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{t(lang, 'Nouveau')}</span>
                    </button>
                    {client.ordersCount > 0 && (
                      <button
                        type="button"
                        onClick={() => onOpenClientOrders(client.nom)}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#d9e6f0] dark:border-[#2a4a60] text-sm font-semibold text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1b3a4e] flex items-center justify-center transition-colors whitespace-nowrap"
                      >
                        {t(lang, 'Commandes')}
                      </button>
                    )}
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          if (showCampaignStudio) markSent(client.clientKey);
                        }}
                        aria-label={`WhatsApp — ${client.nom}`}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#b7e4c7] dark:border-[#245940] bg-[#f2fbf5] dark:bg-[#132f23] text-sm font-semibold text-[#067647] dark:text-[#6ce9a6] hover:bg-[#e5f6eb] dark:hover:bg-[#194030] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>{showCampaignStudio ? 'Envoyer' : 'WhatsApp'}</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteKey(client.clientKey)}
                      aria-label={`Supprimer ${client.nom}`}
                      title="Supprimer ce client de la base"
                      className="min-h-[44px] w-11 rounded-xl border border-[#e5eff6] dark:border-[#2a4a60] text-[#698397] hover:text-[#b42318] hover:border-[#f5c2c0] hover:bg-[#fef3f2] dark:hover:bg-[#3a1a1a] flex items-center justify-center transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
