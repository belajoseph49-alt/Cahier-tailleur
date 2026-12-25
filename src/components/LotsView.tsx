import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Layers,
  MessageCircle,
  Pencil,
  Plus,
  Ruler,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import {
  LOT_EVENT_LABELS,
  buildLotWhatsAppMessage,
  buildWhatsAppUrl,
  computeLotProgress,
  createDefaultPieceNames,
  formatDateDisplay,
  formatDateISO,
  formatMeasurementsText,
  formatMoney,
  t,
  validateLotInput,
  validatePaymentAmount,
  type AtelierProfile,
  type GarmentPiece,
  type Lang,
  type LotEventType,
  type LotMember,
  type LotOrder,
} from '../utils/tailor';
import { PiecesMeasurementsEditor } from './PiecesMeasurementsEditor';
import { ts, tsf } from '../utils/i18nScreens';
import atelierLotsEmpty from '../assets/images/atelier_lots_empty_1798102850815.jpg';

interface LotsViewProps {
  lots: LotOrder[];
  lang: Lang;
  atelierProfile: AtelierProfile;
  isEmployee: boolean;
  isAuthenticated: boolean;
  onRequireAuth: () => void;
  onLotsChange: (next: LotOrder[]) => void;
  onFeedback: (message: string, isError?: boolean) => void;
  ensureAccessOrPrompt: () => boolean;
}

const EVENT_TYPES: LotEventType[] = ['mariage', 'fete', 'equipe', 'uniforme', 'autre'];

function makeDefaultMemberPieces(lang: Lang): GarmentPiece[] {
  const names = createDefaultPieceNames(1, lang);
  return [{ id: `mp-${Date.now().toString(36)}`, name: names[0], qty: 1, m: {} }];
}

export function LotsView({
  lots,
  lang,
  atelierProfile,
  isEmployee,
  isAuthenticated,
  onRequireAuth,
  onLotsChange,
  onFeedback,
  ensureAccessOrPrompt,
}: LotsViewProps) {
  const [openLotIds, setOpenLotIds] = useState<Set<string>>(() =>
    lots.length > 0 ? new Set([lots[0].id]) : new Set(),
  );
  const [payInputs, setPayInputs] = useState<Record<string, string>>({});
  const [busyLotId, setBusyLotId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Lot create/edit modal state
  const [lotModalOpen, setLotModalOpen] = useState(false);
  const [editingLot, setEditingLot] = useState<LotOrder | null>(null);
  const [title, setTitle] = useState('');
  const [eventType, setEventType] = useState<LotEventType>('mariage');
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [totalPieces, setTotalPieces] = useState('50');
  const [totalPrice, setTotalPrice] = useState('');
  const [paidAmount, setPaidAmount] = useState('0');
  const [dueDate, setDueDate] = useState(() => formatDateISO(new Date()));
  const [notes, setNotes] = useState('');
  const [lotError, setLotError] = useState<string | null>(null);
  const [savingLot, setSavingLot] = useState(false);

  // Member create/edit modal state
  const [memberModalLot, setMemberModalLot] = useState<LotOrder | null>(null);
  const [editingMember, setEditingMember] = useState<LotMember | null>(null);
  const [memberNom, setMemberNom] = useState('');
  const [memberTel, setMemberTel] = useState('');
  const [memberRole, setMemberRole] = useState('');
  const [memberNote, setMemberNote] = useState('');
  const [memberPieces, setMemberPieces] = useState<GarmentPiece[]>(() => makeDefaultMemberPieces(lang));
  const [memberError, setMemberError] = useState<string | null>(null);
  const [savingMember, setSavingMember] = useState(false);

  const totals = useMemo(() => {
    let totalNegotiated = 0;
    let totalPaid = 0;
    let totalPiecesCount = 0;
    for (const l of lots) {
      totalNegotiated += l.totalPrice;
      totalPaid += l.paidAmount;
      totalPiecesCount += l.totalPieces;
    }
    return {
      totalNegotiated,
      totalPaid,
      totalBalance: Math.max(0, totalNegotiated - totalPaid),
      totalPiecesCount,
    };
  }, [lots]);

  const toggleLotOpen = (id: string) => {
    setOpenLotIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const openCreateLot = () => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (!ensureAccessOrPrompt()) return;
    setEditingLot(null);
    setTitle('');
    setEventType('mariage');
    setClientName('');
    setClientPhone('');
    setTotalPieces('50');
    setTotalPrice('');
    setPaidAmount('0');
    setDueDate(formatDateISO(new Date()));
    setNotes('');
    setLotError(null);
    setLotModalOpen(true);
  };

  const openEditLot = (lot: LotOrder) => {
    if (!ensureAccessOrPrompt()) return;
    setEditingLot(lot);
    setTitle(lot.title);
    setEventType(lot.eventType);
    setClientName(lot.clientName);
    setClientPhone(lot.clientPhone);
    setTotalPieces(String(lot.totalPieces));
    setTotalPrice(String(lot.totalPrice));
    setPaidAmount(String(lot.paidAmount));
    setDueDate(lot.dueDate);
    setNotes(lot.notes);
    setLotError(null);
    setLotModalOpen(true);
  };

  const handleSaveLot = async (e: React.FormEvent) => {
    e.preventDefault();
    setLotError(null);
    const payload = {
      title: title.trim(),
      eventType,
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim(),
      totalPieces: Number(totalPieces),
      totalPrice: Number(totalPrice),
      paidAmount: paidAmount === '' ? 0 : Number(paidAmount),
      dueDate,
      notes: notes.trim(),
    };
    const err = validateLotInput(payload);
    if (err) {
      setLotError(err);
      return;
    }
    setSavingLot(true);
    try {
      const res = await authFetch(editingLot ? `/api/lots/${editingLot.id}` : '/api/lots', {
        method: editingLot ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setLotError(json.error || ts(lang, 'lotSaveErr'));
        return;
      }
      const saved = json.lot as LotOrder;
      const nextLots = editingLot
        ? lots.map((l) => (l.id === saved.id ? saved : l))
        : [saved, ...lots];
      onLotsChange(nextLots);
      setOpenLotIds((prev) => new Set(prev).add(saved.id));
      setLotModalOpen(false);
      onFeedback(editingLot ? ts(lang, 'lotUpdatedToast') : ts(lang, 'lotCreatedToast'));
    } catch {
      setLotError(ts(lang, 'lotNeedNetErr'));
    } finally {
      setSavingLot(false);
    }
  };

  const handlePayLot = async (lot: LotOrder) => {
    if (!ensureAccessOrPrompt()) return;
    const balance = Math.max(0, lot.totalPrice - lot.paidAmount);
    const val = Number(payInputs[lot.id]);
    if (!validatePaymentAmount(val, balance)) {
      onFeedback(`${t(lang, 'Vérifiez le montant')} (max ${formatMoney(balance)})`, true);
      return;
    }
    setBusyLotId(lot.id);
    try {
      const res = await authFetch(`/api/lots/${lot.id}/payments`, {
        method: 'POST',
        body: JSON.stringify({ amount: Math.round(val) }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onFeedback(json.error || ts(lang, 'lotSaveErr'), true);
        return;
      }
      const updated = json.lot as LotOrder;
      onLotsChange(lots.map((l) => (l.id === updated.id ? updated : l)));
      setPayInputs((prev) => ({ ...prev, [lot.id]: '' }));
      onFeedback(t(lang, 'Paiement enregistré.'));
    } catch {
      onFeedback(ts(lang, 'networkError'), true);
    } finally {
      setBusyLotId(null);
    }
  };

  const handleDeleteLot = async (lot: LotOrder) => {
    if (!ensureAccessOrPrompt()) return;
    if (confirmDeleteId !== lot.id) {
      setConfirmDeleteId(lot.id);
      return;
    }
    setBusyLotId(lot.id);
    try {
      const res = await authFetch(`/api/lots/${lot.id}`, { method: 'DELETE' });
      if (!res.ok) {
        onFeedback(ts(lang, 'lotSaveErr'), true);
        return;
      }
      onLotsChange(lots.filter((l) => l.id !== lot.id));
      onFeedback(ts(lang, 'lotDeletedToast'));
    } catch {
      onFeedback(ts(lang, 'networkError'), true);
    } finally {
      setBusyLotId(null);
      setConfirmDeleteId(null);
    }
  };

  const openAddMember = (lot: LotOrder) => {
    if (!ensureAccessOrPrompt()) return;
    setMemberModalLot(lot);
    setEditingMember(null);
    setMemberNom('');
    setMemberTel('');
    setMemberRole('');
    setMemberNote('');
    setMemberPieces(makeDefaultMemberPieces(lang));
    setMemberError(null);
  };

  const openEditMember = (lot: LotOrder, member: LotMember) => {
    if (!ensureAccessOrPrompt()) return;
    setMemberModalLot(lot);
    setEditingMember(member);
    setMemberNom(member.nom);
    setMemberTel(member.tel ?? '');
    setMemberRole(member.role ?? '');
    setMemberNote(member.note ?? '');
    setMemberPieces(
      member.pieces && member.pieces.length > 0
        ? member.pieces.map((p) => ({ ...p, m: { ...p.m } }))
        : makeDefaultMemberPieces(lang),
    );
    setMemberError(null);
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberModalLot) return;
    if (!memberNom.trim()) {
      setMemberError(ts(lang, 'lotMemberNameReq'));
      return;
    }
    setSavingMember(true);
    setMemberError(null);
    const cleanedPieces: GarmentPiece[] = memberPieces.map((p, idx) => ({
      ...p,
      id: p.id || `mp-${idx + 1}`,
      name: p.name.trim() || tsf(lang, 'pieceNumber', { n: idx + 1 }),
      qty: Math.max(1, Math.round(p.qty || 1)),
      m: Object.fromEntries(
        Object.entries(p.m).filter(([, v]) => String(v ?? '').trim() !== ''),
      ),
    }));
    const newMember: LotMember = {
      id: editingMember ? editingMember.id : `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      nom: memberNom.trim(),
      tel: memberTel.trim(),
      role: memberRole.trim(),
      note: memberNote.trim(),
      pieces: cleanedPieces,
      ready: editingMember?.ready ?? false,
      livre: editingMember?.livre ?? false,
      measuredByName: editingMember?.measuredByName ?? '',
    };
    const nextMembers = editingMember
      ? memberModalLot.members.map((m) => (m.id === editingMember.id ? newMember : m))
      : [...memberModalLot.members, newMember];
    try {
      const res = await authFetch(`/api/lots/${memberModalLot.id}`, {
        method: 'PUT',
        body: JSON.stringify({ members: nextMembers }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMemberError(json.error || ts(lang, 'lotSaveErr'));
        return;
      }
      const updated = json.lot as LotOrder;
      onLotsChange(lots.map((l) => (l.id === updated.id ? updated : l)));
      setMemberModalLot(null);
      setEditingMember(null);
      onFeedback(editingMember ? ts(lang, 'lotMemberUpdatedToast') : ts(lang, 'lotMemberAddedToast'));
    } catch {
      setMemberError(ts(lang, 'networkError'));
    } finally {
      setSavingMember(false);
    }
  };

  const handleToggleMemberStatus = async (
    lot: LotOrder,
    member: LotMember,
    field: 'ready' | 'livre',
  ) => {
    if (!ensureAccessOrPrompt()) return;
    const nextMembers = lot.members.map((m) => {
      if (m.id !== member.id) return m;
      if (field === 'livre') {
        const nextLivre = !m.livre;
        return { ...m, livre: nextLivre, ready: nextLivre ? true : m.ready };
      }
      return { ...m, ready: !m.ready };
    });
    setBusyLotId(lot.id);
    try {
      const res = await authFetch(`/api/lots/${lot.id}`, {
        method: 'PUT',
        body: JSON.stringify({ members: nextMembers }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.lot) {
        const updated = json.lot as LotOrder;
        onLotsChange(lots.map((l) => (l.id === updated.id ? updated : l)));
      }
    } finally {
      setBusyLotId(null);
    }
  };

  const handleRemoveMember = async (lot: LotOrder, memberId: string) => {
    if (!ensureAccessOrPrompt()) return;
    const nextMembers = lot.members.filter((m) => m.id !== memberId);
    setBusyLotId(lot.id);
    try {
      const res = await authFetch(`/api/lots/${lot.id}`, {
        method: 'PUT',
        body: JSON.stringify({ members: nextMembers }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.lot) {
        const updated = json.lot as LotOrder;
        onLotsChange(lots.map((l) => (l.id === updated.id ? updated : l)));
        onFeedback(ts(lang, 'lotMemberRemovedToast'));
      }
    } finally {
      setBusyLotId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#dfe5e0] dark:border-[#232d28]">
        <div className="min-w-0">
          <h2 className="lg:hidden text-xl sm:text-2xl font-semibold font-display text-[#101613] dark:text-[#f1f4f2] tracking-tight">
            {ts(lang, 'lotsTitle')}
          </h2>
          <p className="text-sm text-[#5b665f] dark:text-[#a9b5ae] mt-1 lg:mt-0">
            {ts(lang, 'lotsSub')}
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateLot}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 shadow-xs"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>{ts(lang, 'createLotBtn')}</span>
        </button>
      </div>

      {/* Unified KPI Strip */}
      {lots.length > 0 && (
        <section className="rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#e8ede9] dark:divide-[#1e2722] overflow-hidden shadow-xs">
          <div className="p-5 sm:p-6">
            <span className="block text-xs font-semibold uppercase tracking-[0.06em] text-[#6c7770] dark:text-[#89988f]">
              {ts(lang, 'lotsKpiTotal')}
            </span>
            <span className="block mt-1.5 text-xl sm:text-2xl font-bold font-mono-num text-[#101613] dark:text-[#f1f4f2] ltr-num">
              {formatMoney(totals.totalNegotiated)}
            </span>
          </div>
          <div className="p-5 sm:p-6">
            <span className="block text-xs font-semibold uppercase tracking-[0.06em] text-[#6c7770] dark:text-[#89988f]">
              {ts(lang, 'lotsKpiPaid')}
            </span>
            <span className="block mt-1.5 text-xl sm:text-2xl font-bold font-mono-num text-[#0f5c46] dark:text-[#36c18b] ltr-num">
              {formatMoney(totals.totalPaid)}
            </span>
          </div>
          <div className="p-5 sm:p-6">
            <span className="block text-xs font-semibold uppercase tracking-[0.06em] text-[#6c7770] dark:text-[#89988f]">
              {ts(lang, 'lotsKpiBalance')}
            </span>
            <span className="block mt-1.5 text-xl sm:text-2xl font-bold font-mono-num text-[#a87e34] dark:text-[#d8b268] ltr-num">
              {formatMoney(totals.totalBalance)}
            </span>
          </div>
        </section>
      )}

      {/* Lots List */}
      {lots.length === 0 ? (
        <div className="rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] overflow-hidden shadow-xs">
          <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
            <div className="md:col-span-5 relative min-h-[220px] md:min-h-[300px] bg-[#ebefec] dark:bg-[#0f1512]">
              <img
                src={atelierLotsEmpty}
                alt={ts(lang, 'lotsTitle')}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0f1512]/35 via-transparent to-transparent md:bg-gradient-to-r md:from-transparent md:to-[#0f1512]/10" />
            </div>

            <div className="md:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center items-start gap-4">
              <div className="w-11 h-11 rounded-2xl bg-[#ebf4f0] dark:bg-[#10241c] border border-[#cce3d8] dark:border-[#1f4f3c] flex items-center justify-center text-[#0f5c46] dark:text-[#36c18b]">
                <Layers className="w-5 h-5" />
              </div>
              <div className="space-y-2 max-w-lg">
                <h3 className="text-xl sm:text-2xl font-display font-semibold text-[#101613] dark:text-[#f1f4f2] leading-snug">
                  {isEmployee
                    ? ts(lang, 'lotsEmptyEmployee')
                    : ts(lang, 'lotsEmptyOwner')}
                </h3>
                <p className="text-sm text-[#5b665f] dark:text-[#a9b5ae] leading-relaxed">
                  {ts(lang, 'lotsEmptyDesc')}
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateLot}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold inline-flex items-center gap-2 transition-colors shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>{isAuthenticated ? ts(lang, 'createFirstLotBtn') : ts(lang, 'signInToCreateLot')}</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {lots.map((lot) => {
            const prog = computeLotProgress(lot);
            const isOpen = openLotIds.has(lot.id);
            const waUrl = buildWhatsAppUrl(
              lot.clientPhone,
              buildLotWhatsAppMessage(lot, atelierProfile, lang),
            );
            const latestPayment =
              lot.payments.length > 0 ? lot.payments[lot.payments.length - 1] : null;
            const measuredPercent = Math.min(
              100,
              Math.round((prog.membersCount / Math.max(1, lot.totalPieces)) * 100),
            );

            return (
              <article
                key={lot.id}
                className="rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] overflow-hidden shadow-xs"
              >
                <div className="p-5 sm:p-6 space-y-4">
                  {/* Top Row */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold text-[#a87e34] dark:text-[#d8b268]">
                        <span className="uppercase tracking-[0.06em]">
                          {LOT_EVENT_LABELS[lot.eventType]?.[lang] ?? lot.eventType}
                        </span>
                        <span aria-hidden="true" className="text-[#c1cbc4] dark:text-[#3d4d45]">·</span>
                        <span className="font-mono-num ltr-num text-[#5b665f] dark:text-[#a9b5ae]">
                          {formatDateDisplay(lot.dueDate)}
                        </span>
                        {lot.createdByName && (
                          <>
                            <span aria-hidden="true" className="text-[#c1cbc4] dark:text-[#3d4d45]">·</span>
                            <span className="text-[#5b665f] dark:text-[#a9b5ae]">
                              {tsf(lang, 'lotAcceptedBy', { name: lot.createdByName })}
                            </span>
                          </>
                        )}
                      </div>
                      <h2 className="text-lg sm:text-xl font-display font-semibold text-[#101613] dark:text-[#f1f4f2] leading-snug">
                        {lot.title}
                      </h2>
                      <p className="text-sm text-[#5b665f] dark:text-[#a9b5ae]">
                        {lot.clientName}
                        {lot.clientPhone && (
                          <>
                            {' · '}
                            <span className="font-mono-num ltr-num">{lot.clientPhone}</span>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="text-end shrink-0">
                      {prog.balance > 0 ? (
                        <>
                          <span className="block text-lg sm:text-2xl font-bold font-mono-num text-[#101613] dark:text-[#f1f4f2] ltr-num">
                            {formatMoney(prog.balance)}
                          </span>
                          <span className="block text-xs text-[#6c7770] dark:text-[#89988f]">
                            {t(lang, 'Reste à payer')}
                          </span>
                        </>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-base font-bold text-[#0f5c46] dark:text-[#36c18b]">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>{t(lang, 'Payé')}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Progress bars: Money + Measurements */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs font-mono-num text-[#5b665f] dark:text-[#a9b5ae]">
                        <span>{t(lang, 'Payé')} : {formatMoney(lot.paidAmount)}</span>
                        <span className="ltr-num">{formatMoney(lot.totalPrice)}</span>
                      </div>
                      <div className="h-2 rounded-full bg-[#e6ece7] dark:bg-[#1e2722] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            prog.balance === 0
                              ? 'bg-[#0f5c46] dark:bg-[#36c18b]'
                              : 'bg-gradient-to-r from-[#0f5c46] to-[#a87e34] dark:from-[#2fae7c] dark:to-[#d8b268]'
                          }`}
                          style={{ width: `${prog.paidPercent}%` }}
                        />
                      </div>
                      {latestPayment?.collectedByName && (
                        <p className="text-[11px] text-[#6c7770] dark:text-[#89988f]">
                          {ts(lang, 'lotLastCollectedBy')} <span className="font-semibold text-[#101613] dark:text-[#f1f4f2]">{latestPayment.collectedByName}</span> ({latestPayment.paidOn})
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs font-mono-num text-[#5b665f] dark:text-[#a9b5ae]">
                        <span>{tsf(lang, 'lotMeasuredProgress', { count: prog.membersCount, total: lot.totalPieces })}</span>
                        <span>{tsf(lang, 'lotDeliveredCount', { count: prog.deliveredMembers })}</span>
                      </div>
                      <div className="h-2 rounded-full bg-[#e6ece7] dark:bg-[#1e2722] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#0f5c46] dark:bg-[#36c18b]"
                          style={{ width: `${measuredPercent}%` }}
                        />
                      </div>
                      {prog.measuredPieces > 0 && (
                        <p className="text-[11px] text-[#6c7770] dark:text-[#89988f] font-mono-num">
                          {tsf(lang, 'lotDetailedPieces', { count: prog.measuredPieces })}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Quick Payment */}
                  {prog.balance > 0 && (
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        inputMode="numeric"
                        min="1"
                        max={prog.balance}
                        value={payInputs[lot.id] ?? ''}
                        onChange={(e) => setPayInputs((prev) => ({ ...prev, [lot.id]: e.target.value }))}
                        placeholder={ts(lang, 'lotPayAmountPh')}
                        className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-sm font-mono-num text-[#101613] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#0f5c46] dark:focus:ring-[#36c18b]"
                      />
                      <button
                        type="button"
                        onClick={() => setPayInputs((prev) => ({ ...prev, [lot.id]: String(prog.balance) }))}
                        className="min-h-[44px] px-3.5 rounded-xl border border-[#e3d4b5] dark:border-[#4b3e24] bg-[#fbf6ea] dark:bg-[#241f14] text-xs font-semibold text-[#8c641c] dark:text-[#d8b268] hover:bg-[#f4e9cf] dark:hover:bg-[#312919] whitespace-nowrap"
                      >
                        {t(lang, 'Tout')}
                      </button>
                      <button
                        type="button"
                        disabled={busyLotId === lot.id}
                        onClick={() => void handlePayLot(lot)}
                        className="min-h-[44px] px-5 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold whitespace-nowrap disabled:opacity-60"
                      >
                        {t(lang, 'Payer')}
                      </button>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="pt-3 border-t border-[#e8ede9] dark:border-[#1e2722] flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openAddMember(lot)}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-[#ebf4f0] dark:bg-[#10241c] border border-[#b9decb] dark:border-[#1f4f3c] text-sm font-semibold text-[#0f5c46] dark:text-[#36c18b] hover:bg-[#dceee5] dark:hover:bg-[#163126] flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <UserPlus className="w-4 h-4 shrink-0" />
                      <span>{ts(lang, 'lotAddPerson')}</span>
                    </button>

                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#b9decb] dark:border-[#1f4f3c] bg-white dark:bg-[#19211d] text-sm font-semibold text-[#0f5c46] dark:text-[#36c18b] hover:bg-[#ebf4f0] dark:hover:bg-[#163126] flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <MessageCircle className="w-4 h-4 shrink-0" />
                        <span>{ts(lang, 'lotWaPoint')}</span>
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => openEditLot(lot)}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] text-sm font-medium text-[#101613] dark:text-[#f1f4f2] hover:bg-[#eff3f0] dark:hover:bg-[#1e2722] flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Pencil className="w-4 h-4 shrink-0" />
                      <span>{t(lang, 'Modifier')}</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyLotId === lot.id}
                      onClick={() => void handleDeleteLot(lot)}
                      onBlur={() => {
                        if (confirmDeleteId === lot.id) {
                          window.setTimeout(() => setConfirmDeleteId(null), 200);
                        }
                      }}
                      className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-sm font-medium flex items-center gap-1.5 whitespace-nowrap ${
                        confirmDeleteId === lot.id
                          ? 'border-[#b92b27] bg-[#b92b27] text-white'
                          : 'border-[#dfe5e0] dark:border-[#2a3630] text-[#b92b27] dark:text-[#f27c75] hover:bg-[#fdf2f2] dark:hover:bg-[#2d1616]'
                      }`}
                    >
                      <Trash2 className="w-4 h-4 shrink-0" />
                      <span>{confirmDeleteId === lot.id ? ts(lang, 'confirm') : t(lang, 'Supprimer')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleLotOpen(lot.id)}
                      aria-expanded={isOpen}
                      className="min-h-[44px] px-3 py-2 rounded-xl text-sm font-semibold text-[#5b665f] dark:text-[#a9b5ae] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] flex items-center gap-1 ms-auto whitespace-nowrap"
                    >
                      <span>{isOpen ? ts(lang, 'hide') : tsf(lang, 'lotPeopleBtn', { count: lot.members.length })}</span>
                      {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Expandable Members & Payment History */}
                {isOpen && (
                  <div className="border-t border-[#e8ede9] dark:border-[#1e2722] bg-[#f4f6f4] dark:bg-[#0d1310] p-5 space-y-5">
                    {lot.notes && (
                      <p className="text-sm text-[#4e5953] dark:text-[#b2beb7] bg-white dark:bg-[#131916] border border-[#dfe5e0] dark:border-[#232d28] rounded-xl px-4 py-3">
                        {lot.notes}
                      </p>
                    )}

                    {/* Members list */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-display font-semibold text-[#101613] dark:text-[#f1f4f2]">
                          {tsf(lang, 'lotPeopleHeading', { count: lot.members.length })}
                        </h3>
                      </div>

                      {lot.members.length === 0 ? (
                        <p className="text-sm text-[#5b665f] dark:text-[#a9b5ae]">
                          {ts(lang, 'lotNoMembersYet')}
                        </p>
                      ) : (
                        <div className="divide-y divide-[#e8ede9] dark:divide-[#1e2722] rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916]">
                          {lot.members.map((member) => {
                            const piecesCount = member.pieces.length || 1;
                            return (
                              <div key={member.id} className="p-4 space-y-2.5">
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="text-sm sm:text-base font-semibold text-[#101613] dark:text-[#f1f4f2]">
                                      {member.nom}
                                      {member.role && (
                                        <span className="ms-2 text-xs font-medium text-[#5b665f] dark:text-[#a9b5ae]">
                                          ({member.role})
                                        </span>
                                      )}
                                    </p>
                                    <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] flex flex-wrap gap-x-2">
                                      {member.tel && <span className="font-mono-num ltr-num">{member.tel}</span>}
                                      <span>{piecesCount} {piecesCount > 1 ? ts(lang, 'piecePlural') : ts(lang, 'pieceSingular')}</span>
                                      {member.measuredByName && (
                                        <span>{tsf(lang, 'lotMeasuredBy', { name: member.measuredByName })}</span>
                                      )}
                                    </p>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={busyLotId === lot.id}
                                      onClick={() => void handleToggleMemberStatus(lot, member, 'ready')}
                                      className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-semibold ${
                                        member.ready
                                          ? 'border-[#a87e34] dark:border-[#d8b268] bg-[#f7f1e3] dark:bg-[#262116] text-[#8c641c] dark:text-[#d8b268]'
                                          : 'border-[#dfe5e0] dark:border-[#2a3630] text-[#5b665f] dark:text-[#a9b5ae]'
                                      }`}
                                    >
                                      {ts(lang, 'readyStatus')}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busyLotId === lot.id}
                                      onClick={() => void handleToggleMemberStatus(lot, member, 'livre')}
                                      className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-semibold ${
                                        member.livre
                                          ? 'border-[#0f5c46] dark:border-[#36c18b] bg-[#ebf4f0] dark:bg-[#10241c] text-[#0f5c46] dark:text-[#36c18b]'
                                          : 'border-[#dfe5e0] dark:border-[#2a3630] text-[#5b665f] dark:text-[#a9b5ae]'
                                      }`}
                                    >
                                      {ts(lang, 'deliveredStatus')}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openEditMember(lot, member)}
                                      className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#dfe5e0] dark:border-[#2a3630] text-xs font-semibold text-[#101613] dark:text-[#f1f4f2] hover:bg-[#eff3f0] dark:hover:bg-[#1e2722]"
                                    >
                                      <Ruler className="w-3.5 h-3.5 inline me-1" />
                                      {t(lang, 'Mesures')}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleRemoveMember(lot, member.id)}
                                      aria-label={`${ts(lang, 'remove')} ${member.nom}`}
                                      className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#b92b27] dark:text-[#f27c75] hover:bg-[#fdf2f2] dark:hover:bg-[#2d1616]"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>

                                {member.pieces.length > 0 && (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    {member.pieces.map((p) => {
                                      const text = formatMeasurementsText(lang, p.m, p.note ?? '');
                                      if (!text) return null;
                                      return (
                                        <div
                                          key={p.id}
                                          className="rounded-xl border border-[#e8ede9] dark:border-[#1e2722] bg-[#f4f6f4] dark:bg-[#0d1310] px-3 py-2"
                                        >
                                          <p className="text-xs font-bold text-[#101613] dark:text-[#f1f4f2]">
                                            {p.qty > 1 ? `${p.qty}x ` : ''}{p.name}
                                          </p>
                                          <p className="text-xs font-mono-num text-[#4e5953] dark:text-[#b2beb7] whitespace-pre-line mt-0.5 leading-relaxed">
                                            {text}
                                          </p>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Lot payment history */}
                    {lot.payments.length > 0 && (
                      <div className="space-y-2">
                        <h3 className="text-sm font-display font-semibold text-[#101613] dark:text-[#f1f4f2]">
                          {ts(lang, 'lotPaymentsHistory')}
                        </h3>
                        <div className="divide-y divide-[#e8ede9] dark:divide-[#1e2722] rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916]">
                          {lot.payments.map((pay) => (
                            <div
                              key={pay.id}
                              className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm"
                            >
                              <div className="text-[#5b665f] dark:text-[#a9b5ae]">
                                <span className="font-mono-num ltr-num">{pay.paidOn}</span>
                                {' · '}
                                <span>
                                  {ts(lang, 'lotCollectedBy')}{' '}
                                  <strong className="text-[#101613] dark:text-[#f1f4f2]">
                                    {pay.collectedByName || ts(lang, 'mainAtelier')}
                                  </strong>
                                </span>
                              </div>
                              <span className="font-mono-num font-bold text-[#0f5c46] dark:text-[#36c18b] ltr-num">
                                {formatMoney(pay.amount)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Lot Create/Edit Modal */}
      {lotModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#080b0a]/65 backdrop-blur-xs p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLotModalOpen(false);
          }}
        >
          <div className="w-full max-w-xl max-h-[92dvh] flex flex-col bg-white dark:bg-[#131916] text-[#101613] dark:text-[#f1f4f2] rounded-t-3xl sm:rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#e8ede9] dark:border-[#1e2722] bg-[#f4f6f4] dark:bg-[#0d1310]">
              <h2 className="text-lg font-display font-semibold">
                {editingLot ? ts(lang, 'lotModalEditTitle') : ts(lang, 'lotModalNewTitle')}
              </h2>
              <button
                type="button"
                onClick={() => setLotModalOpen(false)}
                aria-label={t(lang, 'Fermer')}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#5b665f] dark:text-[#a9b5ae] hover:bg-[#e7ece8] dark:hover:bg-[#1e2722]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form id="lot-form" onSubmit={(e) => void handleSaveLot(e)} className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
              {lotError && (
                <div className="rounded-xl border border-[#f2c4c2] bg-[#fdf2f2] dark:bg-[#2d1616] px-4 py-3 text-sm font-medium text-[#b92b27] dark:text-[#f27c75]">
                  {lotError}
                </div>
              )}

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold">{ts(lang, 'lotNameLabel')}</span>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={ts(lang, 'lotNamePh')}
                  required
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] focus:outline-none focus:ring-2 focus:ring-[#0f5c46] dark:focus:ring-[#36c18b]"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold">{ts(lang, 'lotEventTypeLabel')}</span>
                  <select
                    value={eventType}
                    onChange={(e) => setEventType(e.target.value as LotEventType)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] focus:outline-none focus:ring-2 focus:ring-[#0f5c46] dark:focus:ring-[#36c18b]"
                  >
                    {EVENT_TYPES.map((ev) => (
                      <option key={ev} value={ev}>
                        {LOT_EVENT_LABELS[ev][lang]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold">{ts(lang, 'lotPlannedPiecesLabel')}</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    value={totalPieces}
                    onChange={(e) => setTotalPieces(e.target.value)}
                    required
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] font-mono-num focus:outline-none focus:ring-2 focus:ring-[#0f5c46] dark:focus:ring-[#36c18b]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold">{ts(lang, 'lotLeaderLabel')}</span>
                  <input
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    required
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] focus:outline-none focus:ring-2 focus:ring-[#0f5c46] dark:focus:ring-[#36c18b]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold">{ts(lang, 'lotWaPhoneLabel')}</span>
                  <input
                    value={clientPhone}
                    inputMode="tel"
                    onChange={(e) => setClientPhone(e.target.value)}
                    placeholder="6XX XX XX XX"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] font-mono-num focus:outline-none focus:ring-2 focus:ring-[#0f5c46] dark:focus:ring-[#36c18b]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold">{ts(lang, 'lotNegotiatedPriceLabel')}</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    placeholder="1000000"
                    value={totalPrice}
                    onChange={(e) => setTotalPrice(e.target.value)}
                    required
                    className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] font-mono-num text-base focus:outline-none focus:ring-2 focus:ring-[#0f5c46] dark:focus:ring-[#36c18b]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold">{ts(lang, 'lotAdvancePaidLabel')}</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(e.target.value)}
                    className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] font-mono-num text-base focus:outline-none focus:ring-2 focus:ring-[#0f5c46] dark:focus:ring-[#36c18b]"
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold">{ts(lang, 'lotDueDateLabel')}</span>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] font-mono-num focus:outline-none focus:ring-2 focus:ring-[#0f5c46] dark:focus:ring-[#36c18b]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold">{ts(lang, 'lotDetailsLabel')}</span>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] focus:outline-none focus:ring-2 focus:ring-[#0f5c46] dark:focus:ring-[#36c18b]"
                />
              </label>
            </form>

            <div className="flex justify-end gap-3 px-5 py-3.5 border-t border-[#e8ede9] dark:border-[#1e2722] bg-[#f4f6f4] dark:bg-[#0d1310]">
              <button
                type="button"
                onClick={() => setLotModalOpen(false)}
                className="min-h-[46px] px-5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] text-sm font-semibold"
              >
                {t(lang, 'Annuler')}
              </button>
              <button
                type="submit"
                form="lot-form"
                disabled={savingLot}
                className="min-h-[46px] px-6 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold disabled:opacity-60"
              >
                {t(lang, 'Enregistrer')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Member Measurement Modal */}
      {memberModalLot && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#080b0a]/65 backdrop-blur-xs p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMemberModalLot(null);
          }}
        >
          <div className="w-full max-w-2xl max-h-[92dvh] flex flex-col bg-white dark:bg-[#131916] text-[#101613] dark:text-[#f1f4f2] rounded-t-3xl sm:rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#e8ede9] dark:border-[#1e2722] bg-[#f4f6f4] dark:bg-[#0d1310]">
              <div className="min-w-0">
                <h2 className="text-lg font-display font-semibold truncate">
                  {editingMember ? editingMember.nom : ts(lang, 'lotMemberAddTitle')}
                </h2>
                <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae] truncate">
                  {memberModalLot.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMemberModalLot(null)}
                aria-label={t(lang, 'Fermer')}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#5b665f] dark:text-[#a9b5ae] hover:bg-[#e7ece8] dark:hover:bg-[#1e2722]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              id="lot-member-form"
              onSubmit={(e) => void handleSaveMember(e)}
              className="flex-1 overflow-y-auto px-5 py-5 space-y-5"
            >
              {memberError && (
                <div className="rounded-xl border border-[#f2c4c2] bg-[#fdf2f2] dark:bg-[#2d1616] px-4 py-3 text-sm font-medium text-[#b92b27] dark:text-[#f27c75]">
                  {memberError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1.5 sm:col-span-2">
                  <span className="text-sm font-semibold">{ts(lang, 'fullNameReq')}</span>
                  <input
                    value={memberNom}
                    onChange={(e) => setMemberNom(e.target.value)}
                    required
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] focus:outline-none focus:ring-2 focus:ring-[#0f5c46] dark:focus:ring-[#36c18b]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold">{ts(lang, 'roleLabel')}</span>
                  <input
                    value={memberRole}
                    onChange={(e) => setMemberRole(e.target.value)}
                    placeholder={ts(lang, 'rolePh')}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] focus:outline-none focus:ring-2 focus:ring-[#0f5c46] dark:focus:ring-[#36c18b]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold">{ts(lang, 'phoneLabel')}</span>
                  <input
                    value={memberTel}
                    inputMode="tel"
                    onChange={(e) => setMemberTel(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] font-mono-num focus:outline-none focus:ring-2 focus:ring-[#0f5c46] dark:focus:ring-[#36c18b]"
                  />
                </label>

                <label className="block space-y-1.5 sm:col-span-2">
                  <span className="text-sm font-semibold">{t(lang, 'Notes')}</span>
                  <input
                    value={memberNote}
                    onChange={(e) => setMemberNote(e.target.value)}
                    placeholder={ts(lang, 'memberNotePh')}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] focus:outline-none focus:ring-2 focus:ring-[#0f5c46] dark:focus:ring-[#36c18b]"
                  />
                </label>
              </div>

              <div className="border-t border-[#e8ede9] dark:border-[#1e2722] pt-4">
                <PiecesMeasurementsEditor
                  lang={lang}
                  pieces={memberPieces}
                  onChange={setMemberPieces}
                  defaultExpanded
                />
              </div>
            </form>

            <div className="flex justify-end gap-3 px-5 py-3.5 border-t border-[#e8ede9] dark:border-[#1e2722] bg-[#f4f6f4] dark:bg-[#0d1310]">
              <button
                type="button"
                onClick={() => setMemberModalLot(null)}
                className="min-h-[46px] px-5 py-2 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] text-sm font-semibold"
              >
                {t(lang, 'Annuler')}
              </button>
              <button
                type="submit"
                form="lot-member-form"
                disabled={savingMember}
                className="min-h-[46px] px-6 py-2 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] dark:hover:bg-[#e5c27b] text-white dark:text-[#0b0f0d] text-sm font-semibold disabled:opacity-60"
              >
                {t(lang, 'Enregistrer')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
