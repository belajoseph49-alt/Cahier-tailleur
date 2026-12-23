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
        setLotError(json.error || 'Impossible d’enregistrer le lot.');
        return;
      }
      const saved = json.lot as LotOrder;
      const nextLots = editingLot
        ? lots.map((l) => (l.id === saved.id ? saved : l))
        : [saved, ...lots];
      onLotsChange(nextLots);
      setOpenLotIds((prev) => new Set(prev).add(saved.id));
      setLotModalOpen(false);
      onFeedback(editingLot ? 'Lot mis à jour.' : 'Lot créé avec succès.');
    } catch {
      setLotError('Connexion requise pour enregistrer un lot.');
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
        onFeedback(json.error || 'Paiement impossible.', true);
        return;
      }
      const updated = json.lot as LotOrder;
      onLotsChange(lots.map((l) => (l.id === updated.id ? updated : l)));
      setPayInputs((prev) => ({ ...prev, [lot.id]: '' }));
      onFeedback(t(lang, 'Paiement enregistré.'));
    } catch {
      onFeedback('Erreur réseau.', true);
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
        onFeedback('Impossible de supprimer le lot.', true);
        return;
      }
      onLotsChange(lots.filter((l) => l.id !== lot.id));
      onFeedback('Lot supprimé.');
    } catch {
      onFeedback('Erreur réseau.', true);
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
      setMemberError('Le nom de la personne est requis.');
      return;
    }
    setSavingMember(true);
    setMemberError(null);
    const cleanedPieces: GarmentPiece[] = memberPieces.map((p, idx) => ({
      ...p,
      id: p.id || `mp-${idx + 1}`,
      name: p.name.trim() || `Pièce ${idx + 1}`,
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
        setMemberError(json.error || 'Impossible d’enregistrer cette personne.');
        return;
      }
      const updated = json.lot as LotOrder;
      onLotsChange(lots.map((l) => (l.id === updated.id ? updated : l)));
      setMemberModalLot(null);
      setEditingMember(null);
      onFeedback(editingMember ? 'Mesures mises à jour.' : 'Personne ajoutée au lot.');
    } catch {
      setMemberError('Erreur réseau.');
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
        onFeedback('Personne retirée du lot.');
      }
    } finally {
      setBusyLotId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold font-display text-[#0f2d42] dark:text-[#e6f4fc] tracking-tight">
            {lang === 'en' ? 'Lots & Events' : lang === 'ar' ? 'الدفعات والمناسبات' : 'Lots & Événements'}
          </h1>
          <p className="text-sm text-[#4b677d] dark:text-[#9dbdd2] mt-0.5">
            {lang === 'en'
              ? 'Weddings, ceremonies, teams & uniforms with negotiated batch pricing.'
              : lang === 'ar'
                ? 'الأفراح والحفلات والفرق والزي الموحد بسعر إجمالي متفق عليه.'
                : 'Mariages, fêtes, équipes et uniformes : un prix négocié global et des mesures par personne.'}
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateLot}
          className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>{lang === 'en' ? 'Create batch' : lang === 'ar' ? 'إنشاء دفعة' : 'Créer un lot'}</span>
        </button>
      </div>

      {/* KPI Strip */}
      {lots.length > 0 && (
        <section className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-4 sm:p-5">
            <span className="block text-xs sm:text-sm font-medium text-[#4b677d] dark:text-[#9dbdd2]">
              {lang === 'en' ? 'Negotiated total' : lang === 'ar' ? 'الإجمالي المتفق عليه' : 'Total négocié'}
            </span>
            <span className="block mt-1 text-xl sm:text-2xl font-bold font-mono-num text-[#0f2d42] dark:text-[#e6f4fc] ltr-num">
              {formatMoney(totals.totalNegotiated)}
            </span>
          </div>
          <div className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-4 sm:p-5">
            <span className="block text-xs sm:text-sm font-medium text-[#4b677d] dark:text-[#9dbdd2]">
              {lang === 'en' ? 'Advance received' : lang === 'ar' ? 'المبالغ المدفوعة' : 'Avances reçues'}
            </span>
            <span className="block mt-1 text-xl sm:text-2xl font-bold font-mono-num text-[#067647] dark:text-[#6ce9a6] ltr-num">
              {formatMoney(totals.totalPaid)}
            </span>
          </div>
          <div className="col-span-2 lg:col-span-1 rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] p-4 sm:p-5">
            <span className="block text-xs sm:text-sm font-medium text-[#4b677d] dark:text-[#9dbdd2]">
              {lang === 'en' ? 'Remaining balance' : lang === 'ar' ? 'المتبقي' : 'Reste sur les lots'}
            </span>
            <span className="block mt-1 text-xl sm:text-2xl font-bold font-mono-num text-[#b54708] dark:text-[#fdb022] ltr-num">
              {formatMoney(totals.totalBalance)}
            </span>
          </div>
        </section>
      )}

      {/* Lots List */}
      {lots.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] p-10 text-center space-y-3">
          <Layers className="w-10 h-10 mx-auto text-[#0b6fa8] dark:text-[#7cc9f2]" />
          <p className="text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
            {isEmployee
              ? 'Aucun lot enregistré sur votre compte.'
              : 'Aucun lot de groupe pour le moment.'}
          </p>
          <p className="text-sm text-[#4b677d] dark:text-[#9dbdd2] max-w-md mx-auto">
            Idéal pour un mariage, une fête ou une équipe : fixez le prix global (ex. 10 000 000 F pour 50 pièces), puis ajoutez chaque personne au fur et à mesure qu’elle vient prendre ses mesures.
          </p>
          <button
            type="button"
            onClick={openCreateLot}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-sm font-semibold inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>{isAuthenticated ? 'Créer mon premier lot' : 'Se connecter pour créer un lot'}</span>
          </button>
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
                className="rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b] overflow-hidden"
              >
                <div className="p-4 sm:p-5 space-y-4">
                  {/* Top Row */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold text-[#0b6fa8] dark:text-[#7cc9f2]">
                        <span>{LOT_EVENT_LABELS[lot.eventType]?.[lang] ?? lot.eventType}</span>
                        <span aria-hidden="true" className="text-[#9bb2c4]">·</span>
                        <span className="font-mono-num ltr-num text-[#4b677d] dark:text-[#9dbdd2]">
                          {formatDateDisplay(lot.dueDate)}
                        </span>
                        {lot.createdByName && (
                          <>
                            <span aria-hidden="true" className="text-[#9bb2c4]">·</span>
                            <span className="text-[#4b677d] dark:text-[#9dbdd2]">
                              Accepté par : {lot.createdByName}
                            </span>
                          </>
                        )}
                      </div>
                      <h2 className="text-lg sm:text-xl font-bold text-[#0f2d42] dark:text-[#e6f4fc] leading-snug">
                        {lot.title}
                      </h2>
                      <p className="text-sm text-[#4b677d] dark:text-[#9dbdd2]">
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
                          <span className="block text-lg sm:text-2xl font-bold font-mono-num text-[#0f2d42] dark:text-[#e6f4fc] ltr-num">
                            {formatMoney(prog.balance)}
                          </span>
                          <span className="block text-xs text-[#4b677d] dark:text-[#9dbdd2]">
                            {t(lang, 'Reste à payer')}
                          </span>
                        </>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-base font-bold text-[#067647] dark:text-[#6ce9a6]">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>{t(lang, 'Payé')}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Two simple progress bars: Money + Measurements */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs font-mono-num text-[#4b677d] dark:text-[#9dbdd2]">
                        <span>{t(lang, 'Payé')} : {formatMoney(lot.paidAmount)}</span>
                        <span className="ltr-num">{formatMoney(lot.totalPrice)}</span>
                      </div>
                      <div className="h-2 rounded-full bg-[#e3edf5] dark:bg-[#1e3a4e] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            prog.balance === 0 ? 'bg-[#067647] dark:bg-[#6ce9a6]' : 'bg-[#0b6fa8] dark:bg-[#7cc9f2]'
                          }`}
                          style={{ width: `${prog.paidPercent}%` }}
                        />
                      </div>
                      {latestPayment?.collectedByName && (
                        <p className="text-[11px] text-[#4b677d] dark:text-[#9dbdd2]">
                          Dernier encaissement par : <span className="font-semibold">{latestPayment.collectedByName}</span> ({latestPayment.paidOn})
                        </p>
                      )}
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-xs font-mono-num text-[#4b677d] dark:text-[#9dbdd2]">
                        <span>{prog.membersCount} / {lot.totalPieces} mesurés</span>
                        <span>{prog.deliveredMembers} livrés</span>
                      </div>
                      <div className="h-2 rounded-full bg-[#e3edf5] dark:bg-[#1e3a4e] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#067647] dark:bg-[#6ce9a6]"
                          style={{ width: `${measuredPercent}%` }}
                        />
                      </div>
                      {prog.measuredPieces > 0 && (
                        <p className="text-[11px] text-[#4b677d] dark:text-[#9dbdd2] font-mono-num">
                          Total pièces détaillées : {prog.measuredPieces}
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
                        placeholder="Montant encaissé (F)"
                        className="flex-1 min-w-0 min-h-[46px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] text-sm font-mono-num text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
                      />
                      <button
                        type="button"
                        onClick={() => setPayInputs((prev) => ({ ...prev, [lot.id]: String(prog.balance) }))}
                        className="min-h-[46px] px-3 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] text-xs font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#eef7fd] dark:hover:bg-[#1b3a4e] whitespace-nowrap"
                      >
                        {t(lang, 'Tout')}
                      </button>
                      <button
                        type="button"
                        disabled={busyLotId === lot.id}
                        onClick={() => void handlePayLot(lot)}
                        className="min-h-[46px] px-4 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-sm font-bold whitespace-nowrap disabled:opacity-60"
                      >
                        {t(lang, 'Payer')}
                      </button>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="pt-3 border-t border-[#e5eff6] dark:border-[#1f3c50] flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openAddMember(lot)}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-[#eef7fd] dark:bg-[#173548] border border-[#b9d9ea] dark:border-[#2f5b77] text-sm font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#dff0fa] dark:hover:bg-[#1e435b] flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <UserPlus className="w-4 h-4 shrink-0" />
                      <span>Ajouter une personne</span>
                    </button>

                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#b7e4c7] dark:border-[#245940] bg-[#f2fbf5] dark:bg-[#132f23] text-sm font-semibold text-[#067647] dark:text-[#6ce9a6] flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <MessageCircle className="w-4 h-4 shrink-0" />
                        <span>Point WhatsApp</span>
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => openEditLot(lot)}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#d9e6f0] dark:border-[#2a4a60] text-sm font-medium text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1b3a4e] flex items-center gap-1.5 whitespace-nowrap"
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
                          ? 'border-[#b42318] bg-[#b42318] text-white'
                          : 'border-[#d9e6f0] dark:border-[#2a4a60] text-[#b42318] dark:text-[#ff9d9d] hover:bg-[#fef3f2] dark:hover:bg-[#3a1a1a]'
                      }`}
                    >
                      <Trash2 className="w-4 h-4 shrink-0" />
                      <span>{confirmDeleteId === lot.id ? 'Confirmer' : t(lang, 'Supprimer')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleLotOpen(lot.id)}
                      aria-expanded={isOpen}
                      className="min-h-[44px] px-3 py-2 rounded-xl text-sm font-semibold text-[#4b677d] dark:text-[#9dbdd2] hover:bg-[#eef5fa] dark:hover:bg-[#1b3a4e] flex items-center gap-1 ms-auto whitespace-nowrap"
                    >
                      <span>{isOpen ? 'Masquer' : `Personnes (${lot.members.length})`}</span>
                      {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Expandable Members & Payment History */}
                {isOpen && (
                  <div className="border-t border-[#e5eff6] dark:border-[#1f3c50] bg-[#f8fbfd] dark:bg-[#0e2230] p-4 sm:p-5 space-y-5">
                    {lot.notes && (
                      <p className="text-sm text-[#355269] dark:text-[#b6d0e2] bg-white dark:bg-[#132b3b] border border-[#dce8f1] dark:border-[#24445a] rounded-xl px-3.5 py-2.5">
                        {lot.notes}
                      </p>
                    )}

                    {/* Members list */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
                          Personnes du lot ({lot.members.length})
                        </h3>
                      </div>

                      {lot.members.length === 0 ? (
                        <p className="text-sm text-[#4b677d] dark:text-[#9dbdd2]">
                          Aucune personne mesurée pour l’instant. Cliquez sur « Ajouter une personne » dès qu’un membre du groupe se présente.
                        </p>
                      ) : (
                        <div className="divide-y divide-[#e5eff6] dark:divide-[#1f3c50] rounded-xl border border-[#dce8f1] dark:border-[#24445a] bg-white dark:bg-[#132b3b]">
                          {lot.members.map((member) => {
                            const piecesCount = member.pieces.length || 1;
                            return (
                              <div key={member.id} className="p-3.5 sm:p-4 space-y-2.5">
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="text-sm sm:text-base font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
                                      {member.nom}
                                      {member.role && (
                                        <span className="ms-2 text-xs font-medium text-[#4b677d] dark:text-[#9dbdd2]">
                                          ({member.role})
                                        </span>
                                      )}
                                    </p>
                                    <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] flex flex-wrap gap-x-2">
                                      {member.tel && <span className="font-mono-num ltr-num">{member.tel}</span>}
                                      <span>{piecesCount} {piecesCount > 1 ? 'pièces' : 'pièce'}</span>
                                      {member.measuredByName && (
                                        <span>Mesuré par : {member.measuredByName}</span>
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
                                          ? 'border-[#0b6fa8] bg-[#eef7fd] dark:bg-[#173548] text-[#0b6fa8] dark:text-[#7cc9f2]'
                                          : 'border-[#d9e6f0] dark:border-[#2a4a60] text-[#4b677d] dark:text-[#9dbdd2]'
                                      }`}
                                    >
                                      Prêt
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busyLotId === lot.id}
                                      onClick={() => void handleToggleMemberStatus(lot, member, 'livre')}
                                      className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-semibold ${
                                        member.livre
                                          ? 'border-[#067647] bg-[#f2fbf5] dark:bg-[#132f23] text-[#067647] dark:text-[#6ce9a6]'
                                          : 'border-[#d9e6f0] dark:border-[#2a4a60] text-[#4b677d] dark:text-[#9dbdd2]'
                                      }`}
                                    >
                                      Livré
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openEditMember(lot, member)}
                                      className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#d9e6f0] dark:border-[#2a4a60] text-xs font-semibold text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1b3a4e]"
                                    >
                                      <Ruler className="w-3.5 h-3.5 inline me-1" />
                                      Mesures
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleRemoveMember(lot, member.id)}
                                      aria-label={`Retirer ${member.nom}`}
                                      className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#b42318] dark:text-[#ff9d9d] hover:bg-[#fef3f2] dark:hover:bg-[#3a1a1a]"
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
                                          className="rounded-lg border border-[#e5eff6] dark:border-[#1f3c50] bg-[#f9fcfe] dark:bg-[#0e2230] px-3 py-2"
                                        >
                                          <p className="text-xs font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
                                            {p.qty > 1 ? `${p.qty}x ` : ''}{p.name}
                                          </p>
                                          <p className="text-xs font-mono-num text-[#355269] dark:text-[#b6d0e2] whitespace-pre-line mt-0.5 leading-relaxed">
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
                        <h3 className="text-sm font-bold text-[#0f2d42] dark:text-[#e6f4fc]">
                          Historique des paiements du lot
                        </h3>
                        <div className="divide-y divide-[#e5eff6] dark:divide-[#1f3c50] rounded-xl border border-[#dce8f1] dark:border-[#24445a] bg-white dark:bg-[#132b3b]">
                          {lot.payments.map((pay) => (
                            <div
                              key={pay.id}
                              className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm"
                            >
                              <div className="text-[#4b677d] dark:text-[#9dbdd2]">
                                <span className="font-mono-num ltr-num">{pay.paidOn}</span>
                                {' · '}
                                <span>
                                  Encaissé par :{' '}
                                  <strong className="text-[#0f2d42] dark:text-[#e6f4fc]">
                                    {pay.collectedByName || 'Atelier principal'}
                                  </strong>
                                </span>
                              </div>
                              <span className="font-mono-num font-bold text-[#067647] dark:text-[#6ce9a6] ltr-num">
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
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0c1d29]/55 backdrop-blur-xs p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLotModalOpen(false);
          }}
        >
          <div className="w-full max-w-xl max-h-[92dvh] flex flex-col bg-white dark:bg-[#132b3b] text-[#0f2d42] dark:text-[#e6f4fc] rounded-t-2xl sm:rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#d9e6f0] dark:border-[#24445a]">
              <h2 className="text-lg font-bold">
                {editingLot ? 'Modifier le lot' : 'Nouveau lot de groupe'}
              </h2>
              <button
                type="button"
                onClick={() => setLotModalOpen(false)}
                aria-label={t(lang, 'Fermer')}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#4b677d] dark:text-[#9dbdd2] hover:bg-[#eef5fa] dark:hover:bg-[#1c394d]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form id="lot-form" onSubmit={(e) => void handleSaveLot(e)} className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
              {lotError && (
                <div className="rounded-xl border border-[#f5c2c0] bg-[#fef3f2] dark:bg-[#3a1a1a] px-4 py-3 text-sm font-medium text-[#b42318] dark:text-[#ffb4ab]">
                  {lotError}
                </div>
              )}

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold">Nom du lot *</span>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex. Mariage Amina & Paul"
                  required
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230]"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold">Type d’événement</span>
                  <select
                    value={eventType}
                    onChange={(e) => setEventType(e.target.value as LotEventType)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230]"
                  >
                    {EVENT_TYPES.map((ev) => (
                      <option key={ev} value={ev}>
                        {LOT_EVENT_LABELS[ev][lang]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold">Nombre de pièces prévues *</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    value={totalPieces}
                    onChange={(e) => setTotalPieces(e.target.value)}
                    required
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] font-mono-num"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold">Responsable / Client *</span>
                  <input
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    required
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold">Téléphone WhatsApp</span>
                  <input
                    value={clientPhone}
                    inputMode="tel"
                    onChange={(e) => setClientPhone(e.target.value)}
                    placeholder="6XX XX XX XX"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] font-mono-num"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold">Prix négocié total (F) *</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    placeholder="Ex. 10000000"
                    value={totalPrice}
                    onChange={(e) => setTotalPrice(e.target.value)}
                    required
                    className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] font-mono-num text-base"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold">Avance versée (F)</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(e.target.value)}
                    className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] font-mono-num text-base"
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold">Date de livraison *</span>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] font-mono-num"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold">Détails / tissu / conditions</span>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230]"
                />
              </label>
            </form>

            <div className="flex justify-end gap-3 px-5 py-3.5 border-t border-[#d9e6f0] dark:border-[#24445a]">
              <button
                type="button"
                onClick={() => setLotModalOpen(false)}
                className="min-h-[46px] px-5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] text-sm font-semibold"
              >
                {t(lang, 'Annuler')}
              </button>
              <button
                type="submit"
                form="lot-form"
                disabled={savingLot}
                className="min-h-[46px] px-6 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-sm font-bold disabled:opacity-60"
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
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0c1d29]/55 backdrop-blur-xs p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMemberModalLot(null);
          }}
        >
          <div className="w-full max-w-2xl max-h-[92dvh] flex flex-col bg-white dark:bg-[#132b3b] text-[#0f2d42] dark:text-[#e6f4fc] rounded-t-2xl sm:rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#d9e6f0] dark:border-[#24445a]">
              <div className="min-w-0">
                <h2 className="text-lg font-bold truncate">
                  {editingMember ? editingMember.nom : 'Ajouter une personne au lot'}
                </h2>
                <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2] truncate">
                  {memberModalLot.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMemberModalLot(null)}
                aria-label={t(lang, 'Fermer')}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#4b677d] dark:text-[#9dbdd2] hover:bg-[#eef5fa] dark:hover:bg-[#1c394d]"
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
                <div className="rounded-xl border border-[#f5c2c0] bg-[#fef3f2] dark:bg-[#3a1a1a] px-4 py-3 text-sm font-medium text-[#b42318] dark:text-[#ffb4ab]">
                  {memberError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1.5 sm:col-span-2">
                  <span className="text-sm font-semibold">Nom complet *</span>
                  <input
                    value={memberNom}
                    onChange={(e) => setMemberNom(e.target.value)}
                    required
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold">Rôle</span>
                  <input
                    value={memberRole}
                    onChange={(e) => setMemberRole(e.target.value)}
                    placeholder="Ex. Témoin, Mariée"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold">Téléphone</span>
                  <input
                    value={memberTel}
                    inputMode="tel"
                    onChange={(e) => setMemberTel(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] font-mono-num"
                  />
                </label>

                <label className="block space-y-1.5 sm:col-span-2">
                  <span className="text-sm font-semibold">Note</span>
                  <input
                    value={memberNote}
                    onChange={(e) => setMemberNote(e.target.value)}
                    placeholder="Ex. Modèle spécial, coupe ample…"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230]"
                  />
                </label>
              </div>

              <div className="border-t border-[#d9e6f0] dark:border-[#24445a] pt-4">
                <PiecesMeasurementsEditor
                  lang={lang}
                  pieces={memberPieces}
                  onChange={setMemberPieces}
                  defaultExpanded
                />
              </div>
            </form>

            <div className="flex justify-end gap-3 px-5 py-3.5 border-t border-[#d9e6f0] dark:border-[#24445a]">
              <button
                type="button"
                onClick={() => setMemberModalLot(null)}
                className="min-h-[46px] px-5 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] text-sm font-semibold"
              >
                {t(lang, 'Annuler')}
              </button>
              <button
                type="submit"
                form="lot-member-form"
                disabled={savingMember}
                className="min-h-[46px] px-6 py-2 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:text-[#08202f] text-white text-sm font-bold disabled:opacity-60"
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
