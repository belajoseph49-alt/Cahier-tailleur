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
import { ts, tsf, type ScreenKey } from '../utils/i18nScreens';
import { TryOnModal } from './TryOnModal';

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
  const [tryOnClient, setTryOnClient] = useState<string | null>(null);
  // Liste simple ; toucher un nom ouvre la fiche du client.
  const [openedKey, setOpenedKey] = useState<string | null>(null);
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
      onFeedback(ts(lang, 'campaignCopiedToast'));
      window.setTimeout(() => setCopiedMsg(false), 2000);
    } catch {
      onFeedback(ts(lang, 'copyFailed'), true);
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
    <section className="space-y-6">
      {/* Header row */}
      <div className="space-y-4 pb-5 border-b border-[#e9e3d7] dark:border-[#232d28]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="lg:hidden text-xl sm:text-2xl font-display font-semibold tracking-tight text-[#17221e] dark:text-[#f1f4f2]">
              {t(lang, 'Clients')}{' '}
              <span className="text-base font-medium font-mono-num text-[#6c7770] dark:text-[#89988f]">
                ({visible.length})
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-[#5b665f] dark:text-[#a9b5ae] mt-1 lg:mt-0">
              <span className="hidden lg:inline font-mono-num font-semibold text-[#17221e] dark:text-[#f1f4f2]">
                {visible.length} {visible.length > 1 ? t(lang, 'clients') : ts(lang, 'clientSingular')} ·{' '}
              </span>
              {ts(lang, 'clientsSafeSub')}
            </p>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowCampaignStudio((v) => !v)}
              className={`flex-1 sm:flex-initial min-h-[42px] px-4 py-2 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                showCampaignStudio
                  ? 'bg-[#14382c] text-white shadow-xs'
                  : 'border border-[#b9decb] dark:border-[#1f4f3c] bg-[#ebf4f0] dark:bg-[#10241c] text-[#14382c] dark:text-[#36c18b] hover:bg-[#dceee5] dark:hover:bg-[#163126]'
              }`}
            >
              <Megaphone className="w-4 h-4 shrink-0" />
              <span className="sm:hidden">{ts(lang, 'waRelancesShort')}</span>
              <span className="hidden sm:inline">{ts(lang, 'waRelancesFull')}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAddClient((v) => !v)}
              className="flex-1 sm:flex-initial min-h-[42px] px-4 py-2 rounded-xl bg-[#14382c] hover:bg-[#0e2a21] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shadow-xs"
            >
              <UserPlus className="w-4 h-4 shrink-0" />
              <span>{ts(lang, 'addClientBtn')}</span>
            </button>
          </div>
        </div>

        <div className="relative w-full sm:max-w-sm">
          <Search
            className="w-4 h-4 text-[#6c7770] dark:text-[#89988f] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t(lang, 'Chercher un client')}
            aria-label={t(lang, 'Chercher un client')}
            className="w-full min-h-[44px] ps-10 pe-3.5 py-2 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-sm text-[#17221e] dark:text-[#f1f4f2] placeholder:text-[#7b8780] focus:outline-none focus:ring-2 focus:ring-[#14382c] dark:focus:ring-[#36c18b]"
          />
        </div>
      </div>

      {/* Add permanent client inline card */}
      {showAddClient && (
        <form
          onSubmit={(e) => void handleSaveNewClient(e)}
          className="rounded-3xl border border-[#e9e3d7] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 sm:p-6 space-y-4 shadow-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-display font-semibold text-[#17221e] dark:text-[#f1f4f2] flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#a87e34] dark:text-[#d8b268]" />
              <span>{ts(lang, 'addClientFormTitle')}</span>
            </h3>
            <button
              type="button"
              onClick={() => setShowAddClient(false)}
              aria-label={ts(lang, 'close')}
              className="p-1.5 rounded-lg text-[#5b665f] dark:text-[#a9b5ae] hover:bg-[#f2eee6] dark:hover:bg-[#1e2722]"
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
              placeholder={ts(lang, 'clientFullNamePh')}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-[#faf7f2] dark:bg-[#0d1310] text-sm text-[#17221e] dark:text-[#f1f4f2] placeholder:text-[#7b8780] focus:outline-none focus:ring-2 focus:ring-[#14382c] dark:focus:ring-[#36c18b]"
            />
            <input
              type="tel"
              inputMode="tel"
              value={newClientPhone}
              onChange={(e) => setNewClientPhone(e.target.value)}
              placeholder={ts(lang, 'clientWhatsappPh')}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-[#faf7f2] dark:bg-[#0d1310] text-sm font-mono-num text-[#17221e] dark:text-[#f1f4f2] placeholder:text-[#7b8780] focus:outline-none focus:ring-2 focus:ring-[#14382c] dark:focus:ring-[#36c18b]"
            />
            <input
              type="text"
              value={newClientNote}
              onChange={(e) => setNewClientNote(e.target.value)}
              placeholder={ts(lang, 'clientNotePh')}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-[#faf7f2] dark:bg-[#0d1310] text-sm text-[#17221e] dark:text-[#f1f4f2] placeholder:text-[#7b8780] focus:outline-none focus:ring-2 focus:ring-[#14382c] dark:focus:ring-[#36c18b]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddClient(false)}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae] hover:bg-[#f2eee6] dark:hover:bg-[#1e2722]"
            >
              {ts(lang, 'cancel')}
            </button>
            <button
              type="submit"
              disabled={savingClient || !newClientName.trim()}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#14382c] hover:bg-[#0e2a21] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-xs font-semibold disabled:opacity-50"
            >
              {savingClient ? ts(lang, 'saving') : ts(lang, 'saveClientBtn')}
            </button>
          </div>
        </form>
      )}

      {/* WhatsApp Campaigns & Relances Studio */}
      {showCampaignStudio && (
        <div className="rounded-3xl border border-[#e9e3d7] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 sm:p-6 space-y-5 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#f7f1e3] dark:bg-[#262116] border border-[#e3d4b5] dark:border-[#4b3e24] flex items-center justify-center text-[#a87e34] dark:text-[#d8b268] shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-display font-semibold text-[#17221e] dark:text-[#f1f4f2]">
                  {ts(lang, 'campaignStudioTitle')}
                </h3>
                <p className="text-xs sm:text-sm text-[#5b665f] dark:text-[#a9b5ae] mt-0.5">
                  {tsf(lang, 'campaignStudioSub', { count: whatsappClients.length })}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowCampaignStudio(false)}
              aria-label={ts(lang, 'close')}
              className="p-1.5 rounded-lg text-[#5b665f] dark:text-[#a9b5ae] hover:bg-[#f2eee6] dark:hover:bg-[#1e2722]"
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
                      ? 'border-[#0f1512] bg-[#0f1512] text-white dark:border-[#d8b268] dark:bg-[#d8b268] dark:text-[#0b0f0d]'
                      : 'border-[#e9e3d7] dark:border-[#2a3630] bg-[#faf7f2] dark:bg-[#0d1310] text-[#17221e] dark:text-[#f1f4f2] hover:bg-[#e7ece8] dark:hover:bg-[#1b241f]'
                  }`}
                >
                  {ts(lang, `camp_${tpl.id}` as ScreenKey)}
                </button>
              );
            })}
          </div>

          {template === 'nouveaux_modeles' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                  {ts(lang, 'campaignModelLabel')}
                </span>
                <input
                  type="text"
                  value={modelTitle}
                  onChange={(e) => setModelTitle(e.target.value)}
                  placeholder={ts(lang, 'campaignModelPh')}
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-[#faf7f2] dark:bg-[#0d1310] text-sm text-[#17221e] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#14382c] dark:focus:ring-[#36c18b]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                  {ts(lang, 'campaignPriceLabel')}
                </span>
                <input
                  type="text"
                  value={modelPrice}
                  onChange={(e) => setModelPrice(e.target.value)}
                  placeholder="15 000 FCFA"
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-[#faf7f2] dark:bg-[#0d1310] text-sm font-mono-num text-[#17221e] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#14382c] dark:focus:ring-[#36c18b]"
                />
              </label>
            </div>
          )}

          {template === 'perso' && (
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]">
                {ts(lang, 'campaignCustomLabel')}
              </span>
              <textarea
                rows={3}
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                placeholder={ts(lang, 'campaignCustomPh')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-[#faf7f2] dark:bg-[#0d1310] text-sm text-[#17221e] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#14382c] dark:focus:ring-[#36c18b]"
              />
            </label>
          )}

          {/* Message Preview */}
          <div className="rounded-2xl border border-[#e9e3d7] dark:border-[#232d28] bg-[#faf7f2] dark:bg-[#0d1310] p-4 space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#a87e34] dark:text-[#d8b268]">
              {tsf(lang, 'campaignPreviewLabel', { name: previewClientName })}
            </p>
            <pre className="text-xs sm:text-sm text-[#17221e] dark:text-[#f1f4f2] whitespace-pre-wrap font-sans leading-relaxed">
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
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#14382c] hover:bg-[#0e2a21] text-white text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Send className="w-4 h-4 shrink-0" />
                  <span>
                    {tsf(lang, 'campaignSendTo', {
                      name: nextUnsentClient.nom,
                      done: sentKeys.size + 1,
                      total: whatsappClients.length,
                    })}
                  </span>
                </a>
              ) : whatsappClients.length > 0 ? (
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#14382c] dark:text-[#36c18b]">
                  <Check className="w-4 h-4" />
                  <span>{tsf(lang, 'campaignAllSent', { count: whatsappClients.length })}</span>
                </span>
              ) : (
                <span className="text-xs text-[#5b665f] dark:text-[#a9b5ae]">
                  {ts(lang, 'campaignNeedWhatsapp')}
                </span>
              )}

              <button
                type="button"
                onClick={() => void handleCopyCampaign()}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-white dark:bg-[#19211d] text-xs sm:text-sm font-semibold text-[#17221e] dark:text-[#f1f4f2] hover:bg-[#eff3f0] dark:hover:bg-[#222d27] flex items-center gap-1.5 whitespace-nowrap"
              >
                {copiedMsg ? (
                  <Check className="w-4 h-4 text-[#14382c] dark:text-[#36c18b]" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                <span>{copiedMsg ? ts(lang, 'copied') : ts(lang, 'campaignCopyBroadcast')}</span>
              </button>
            </div>

            {sentKeys.size > 0 && (
              <button
                type="button"
                onClick={() => setSentKeys(new Set())}
                className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#e9e3d7] dark:border-[#2a3630] text-xs font-semibold text-[#5b665f] dark:text-[#a9b5ae] hover:bg-[#f2eee6] dark:hover:bg-[#1e2722] flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{tsf(lang, 'campaignReset', { done: sentKeys.size, total: whatsappClients.length })}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Client Cards */}
      {visible.length === 0 ? (
        <div className="rounded-3xl border border-[#e9e3d7] dark:border-[#232d28] bg-white dark:bg-[#131916] p-10 text-center text-sm text-[#5b665f] dark:text-[#a9b5ae]">
          {ts(lang, 'clientsEmpty')}
        </div>
      ) : !visible.some((c) => c.clientKey === openedKey) ? (
        <div className="max-w-xl mx-auto w-full space-y-2">
          {visible.map((client) => (
            <button
              key={client.clientKey}
              type="button"
              onClick={() => setOpenedKey(client.clientKey)}
              className="w-full min-h-[64px] rounded-2xl border border-[#e9e3d7] dark:border-[#232d28] bg-white dark:bg-[#131916] px-3 py-2 flex items-center gap-3 text-start cursor-pointer"
            >
              <span aria-hidden="true" className="w-10 h-10 rounded-full bg-[#f2eee6] dark:bg-[#241f14] flex items-center justify-center text-xs font-bold shrink-0">
                {client.nom.trim().slice(0, 2).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold truncate">{client.nom}</span>
                <span className="block text-xs text-[#6c7770] dark:text-[#89988f] ltr-num">{client.tel}</span>
              </span>
              {client.totalBalance > 0 && (
                <span className="text-xs font-semibold rounded-full px-2.5 py-1 bg-[#fbf0d9] text-[#6b4a0c] whitespace-nowrap ltr-num">
                  {formatMoney(client.totalBalance)}
                </span>
              )}
              <span aria-hidden="true" className="text-xl text-[#a5aca8] rtl:rotate-180">›</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="max-w-xl mx-auto w-full space-y-3">
          <button
            type="button"
            onClick={() => setOpenedKey(null)}
            className="min-h-[44px] px-4 rounded-full border border-[#e9e3d7] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-sm font-semibold cursor-pointer"
          >
            ‹ {t(lang, 'Mes Clients')}
          </button>
          {visible.filter((c) => c.clientKey === openedKey).map((client) => {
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
            const isMeasuresOpen = !openMeasures.has(client.clientKey);
            const isSent = sentKeys.has(client.clientKey);
            const isConfirmingDel = confirmDeleteKey === client.clientKey;

            return (
              <div
                key={client.clientKey}
                className="h-full rounded-3xl border border-[#e9e3d7] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 flex flex-col gap-4 transition-all hover:border-[#c2cdc5] dark:hover:border-[#324039]"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      aria-hidden="true"
                      className={`w-12 h-12 rounded-2xl shrink-0 flex items-center justify-center font-display text-lg font-semibold uppercase border ${
                        fallbackGroup.hasLate
                          ? 'bg-[#fdf2f2] dark:bg-[#2d1616] border-[#f2c4c2] dark:border-[#6e3030] text-[#b92b27] dark:text-[#f27c75]'
                          : 'bg-[#ebf4f0] dark:bg-[#10241c] border-[#cce3d8] dark:border-[#1f4f3c] text-[#14382c] dark:text-[#36c18b]'
                      }`}
                    >
                      {client.nom.trim().charAt(0) || '?'}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-base sm:text-lg font-display font-semibold text-[#17221e] dark:text-[#f1f4f2] truncate">
                        {client.nom}
                      </h3>
                      <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] mt-0.5 flex flex-wrap items-center gap-x-1.5">
                        {client.tel && (
                          <span className="font-mono-num ltr-num">{client.tel}</span>
                        )}
                        {client.tel && <span aria-hidden="true">·</span>}
                        <span>
                          {client.ordersCount}{' '}
                          {client.ordersCount > 1 ? t(lang, 'commandes') : t(lang, 'commande')}
                        </span>
                        {isSent && (
                          <span className="text-[#14382c] dark:text-[#36c18b] font-semibold">
                            · {ts(lang, 'messageSentBadge')}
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
                            ? 'text-[#17221e] dark:text-[#f1f4f2]'
                            : 'text-[#14382c] dark:text-[#36c18b]'
                        }`}
                      >
                        {client.totalBalance > 0 ? (
                          <span className="ltr-num">{formatMoney(client.totalBalance)}</span>
                        ) : (
                          t(lang, 'Payé')
                        )}
                      </p>
                      {client.totalBalance > 0 && (
                        <p className="text-xs text-[#6c7770] dark:text-[#89988f]">
                          {t(lang, 'Reste')}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {measurements && (
                  <div className="border-t border-[#efeae0] dark:border-[#1e2722] pt-2.5">
                    <button
                      type="button"
                      onClick={() => toggleMeasures(client.clientKey)}
                      aria-expanded={isMeasuresOpen}
                      className="w-full min-h-[38px] flex items-center justify-between text-xs font-semibold text-[#a87e34] dark:text-[#d8b268]"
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
                      <p className="mt-1.5 text-sm text-[#4e5953] dark:text-[#b2beb7] whitespace-pre-line font-mono-num leading-relaxed bg-[#faf7f2] dark:bg-[#0d1310] rounded-xl px-3.5 py-2.5 border border-[#e9e3d7] dark:border-[#232d28]">
                        {measurements}
                      </p>
                    )}
                  </div>
                )}

                {isConfirmingDel ? (
                  <div className="mt-auto rounded-xl border border-[#f2c4c2] dark:border-[#6e3030] bg-[#fdf2f2] dark:bg-[#2d1616] p-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#b92b27] dark:text-[#f27c75]">
                      {tsf(lang, 'removeClientConfirm', { name: client.nom })}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={deletingKey === client.clientKey}
                        onClick={() => void handleConfirmDelete(client.clientKey)}
                        className="min-h-[34px] px-3 py-1 rounded-lg bg-[#b92b27] text-white text-xs font-semibold disabled:opacity-50"
                      >
                        {ts(lang, 'delete')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteKey(null)}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#e9e3d7] dark:border-[#2a3630] bg-white dark:bg-[#19211d] text-xs font-medium text-[#4e5953] dark:text-[#a9b5ae]"
                      >
                        {ts(lang, 'cancel')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-auto flex flex-wrap items-center gap-2 pt-3 border-t border-[#efeae0] dark:border-[#1e2722]">
                    {client.tel && (
                      <a
                        href={`tel:${client.tel.replace(/[^+0-9]/g, '')}`}
                        className="flex-1 min-w-[116px] min-h-[44px] px-3.5 py-2 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] text-sm font-semibold flex items-center justify-center whitespace-nowrap"
                      >
                        {t(lang, 'Appeler')}
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onNewOrderForClient(fallbackGroup)}
                      className="flex-1 min-w-[116px] min-h-[44px] px-3.5 py-2 rounded-xl bg-[#14382c] hover:bg-[#0e2a21] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{t(lang, 'Nouveau')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTryOnClient(client.nom)}
                      className="flex-1 sm:flex-initial min-w-[108px] min-h-[44px] px-3.5 py-2 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] text-sm font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>{t(lang, 'Essayage')}</span>
                    </button>
                    {client.ordersCount > 0 && (
                      <button
                        type="button"
                        onClick={() => onOpenClientOrders(client.nom)}
                        className="flex-1 sm:flex-initial min-w-[108px] min-h-[44px] px-3.5 py-2 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] text-sm font-semibold text-[#17221e] dark:text-[#f1f4f2] hover:bg-[#eff3f0] dark:hover:bg-[#1e2722] flex items-center justify-center transition-colors whitespace-nowrap"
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
                        className="flex-1 sm:flex-initial min-w-[116px] min-h-[44px] px-3.5 py-2 rounded-xl border border-[#b9decb] dark:border-[#1f4f3c] bg-[#ebf4f0] dark:bg-[#10241c] text-sm font-semibold text-[#14382c] dark:text-[#36c18b] hover:bg-[#dceee5] dark:hover:bg-[#163126] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>{showCampaignStudio ? ts(lang, 'send') : 'WhatsApp'}</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteKey(client.clientKey)}
                      aria-label={`${ts(lang, 'delete')} ${client.nom}`}
                      title={ts(lang, 'deleteClientTitle')}
                      className="min-h-[44px] w-11 rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] text-[#6c7770] dark:text-[#89988f] hover:text-[#b92b27] hover:border-[#f2c4c2] hover:bg-[#fdf2f2] dark:hover:bg-[#2d1616] flex items-center justify-center transition-colors shrink-0"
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
      {tryOnClient && (
        <TryOnModal clientName={tryOnClient} lang={lang} onClose={() => setTryOnClient(null)} />
      )}
    </section>
  );
}
