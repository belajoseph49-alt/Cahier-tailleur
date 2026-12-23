import React, { useEffect, useState } from 'react';
import { X, ImagePlus, Trash2 } from 'lucide-react';
import {
  ALL_MEASUREMENTS,
  createDefaultPieceNames,
  formatDateISO,
  formatMoney,
  isSafeImageDataUrl,
  t,
  validateOrderInput,
  type GarmentPiece,
  type Lang,
  type OrderInput,
  type TailorOrder,
} from '../utils/tailor';
import { PiecesMeasurementsEditor } from './PiecesMeasurementsEditor';

interface OrderFormModalProps {
  open: boolean;
  lang: Lang;
  orders: TailorOrder[];
  editingOrder: TailorOrder | null;
  prefillClient?: {
    nom: string;
    tel: string;
    m: Record<string, string>;
    autres: string;
  } | null;
  saving: boolean;
  onClose: () => void;
  onSave: (input: OrderInput, existingId: string | null) => Promise<string | null>;
}

const emptyMeasurements = (): Record<string, string> => {
  const obj: Record<string, string> = {};
  for (const key of ALL_MEASUREMENTS) obj[key] = '';
  return obj;
};

export function OrderFormModal({
  open,
  lang,
  orders,
  editingOrder,
  prefillClient,
  saving,
  onClose,
  onSave,
}: OrderFormModalProps) {
  const [nom, setNom] = useState('');
  const [tel, setTel] = useState('');
  const [habit, setHabit] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [prix, setPrix] = useState('');
  const [paye, setPaye] = useState('0');
  const [date, setDate] = useState(() => formatDateISO(new Date()));
  const [pieces, setPieces] = useState<GarmentPiece[]>(() => [
    { id: 'p-1', name: 'Pièce unique', qty: 1, m: emptyMeasurements() },
  ]);
  const [autres, setAutres] = useState('');
  const [photo, setPhoto] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);

  const clientNames = Array.from(
    new Set(orders.map((o) => o.nom.trim()).filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b, 'fr'));

  useEffect(() => {
    if (!open) return;
    setError(null);
    setHint(null);
    if (editingOrder) {
      setNom(editingOrder.nom);
      setTel(editingOrder.tel);
      setHabit(editingOrder.habit);
      setQuantity(String(Math.max(1, editingOrder.quantity ?? 1)));
      setPrix(String(editingOrder.prix));
      setPaye(String(editingOrder.paye));
      setDate(editingOrder.date);
      if (Array.isArray(editingOrder.pieces) && editingOrder.pieces.length > 0) {
        setPieces(
          editingOrder.pieces.map((p, idx) => ({
            ...p,
            id: p.id || `p-${idx + 1}`,
            m: { ...emptyMeasurements(), ...(p.m ?? {}) },
          })),
        );
      } else {
        setPieces([
          {
            id: 'p-1',
            name: createDefaultPieceNames(1, lang)[0],
            qty: Math.max(1, editingOrder.quantity ?? 1),
            m: { ...emptyMeasurements(), ...(editingOrder.m ?? {}) },
          },
        ]);
      }
      setAutres(editingOrder.autres ?? '');
      setPhoto(isSafeImageDataUrl(editingOrder.photo) ? editingOrder.photo : '');
    } else if (prefillClient) {
      setNom(prefillClient.nom);
      setTel(prefillClient.tel);
      setHabit('');
      setQuantity('1');
      setPrix('');
      setPaye('0');
      setDate(formatDateISO(new Date()));
      setPieces([
        {
          id: 'p-1',
          name: createDefaultPieceNames(1, lang)[0],
          qty: 1,
          m: { ...emptyMeasurements(), ...(prefillClient.m ?? {}) },
        },
      ]);
      setAutres(prefillClient.autres ?? '');
      setPhoto('');
    } else {
      setNom('');
      setTel('');
      setHabit('');
      setQuantity('1');
      setPrix('');
      setPaye('0');
      setDate(formatDateISO(new Date()));
      setPieces([
        {
          id: 'p-1',
          name: createDefaultPieceNames(1, lang)[0],
          qty: 1,
          m: emptyMeasurements(),
        },
      ]);
      setAutres('');
      setPhoto('');
    }
  }, [open, editingOrder, prefillClient, lang]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleClientLookup = (value: string) => {
    setNom(value);
    if (editingOrder) return;
    const normalized = value.trim().toLowerCase();
    if (!normalized) return;
    const prev = [...orders]
      .reverse()
      .find((o) => o.nom.trim().toLowerCase() === normalized);
    if (!prev) return;
    let filled = false;
    if (!tel.trim() && prev.tel) {
      setTel(prev.tel);
      filled = true;
    }
    if (prev.m && Object.keys(prev.m).length > 0) {
      setPieces((curr) => {
        if (curr.length === 0) return curr;
        const first = { ...curr[0], m: { ...curr[0].m } };
        for (const [key, val] of Object.entries(prev.m)) {
          if (!first.m[key] && String(val ?? '').trim()) {
            first.m[key] = String(val).trim();
            filled = true;
          }
        }
        return [first, ...curr.slice(1)];
      });
    }
    if (!autres.trim() && prev.autres) {
      setAutres(prev.autres);
      filled = true;
    }
    if (filled) {
      setHint(t(lang, 'Mesures reprises du dernier dossier.'));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanedQty = Math.max(1, Math.min(10000, Math.round(Number(quantity) || 1)));
    const isMulti = pieces.length > 1;
    const cleanedPieces: GarmentPiece[] = isMulti
      ? pieces.map((p, idx) => {
          const cleanM: Record<string, string> = {};
          for (const [k, v] of Object.entries(p.m)) {
            if (String(v ?? '').trim()) cleanM[k] = String(v).trim();
          }
          return {
            id: p.id || `p-${idx + 1}`,
            name: p.name.trim() || `Pièce ${idx + 1}`,
            qty: Math.max(1, Math.min(10000, Math.round(p.qty || 1))),
            m: cleanM,
            ...(p.note?.trim() ? { note: p.note.trim() } : {}),
          };
        })
      : [];

    const firstM: Record<string, string> = {};
    for (const [k, v] of Object.entries(pieces[0]?.m ?? {})) {
      if (String(v ?? '').trim()) firstM[k] = String(v).trim();
    }

    const payload: OrderInput = {
      nom: nom.trim(),
      tel: tel.trim(),
      habit: habit.trim(),
      prix: Number(prix),
      paye: paye === '' ? 0 : Number(paye),
      date,
      quantity: isMulti
        ? cleanedPieces.reduce((sum, p) => sum + p.qty, 0)
        : cleanedQty,
      pieces: cleanedPieces,
      m: firstM,
      autres: autres.trim(),
      photo,
    };
    const validationError = validateOrderInput(payload, lang);
    if (validationError) {
      setError(validationError);
      return;
    }
    const serverError = await onSave(payload, editingOrder ? editingOrder.id : null);
    if (serverError) {
      setError(serverError);
    }
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 480 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        if (isSafeImageDataUrl(dataUrl)) {
          setPhoto(dataUrl);
        }
      }
      bitmap.close?.();
    } catch {
      // ignore invalid image
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0c1d29]/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[92dvh] flex flex-col bg-white dark:bg-[#132b3b] text-[#0f2d42] dark:text-[#e6f4fc] rounded-t-2xl sm:rounded-2xl border border-[#d9e6f0] dark:border-[#24445a] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-[#d9e6f0] dark:border-[#24445a]">
          <h2 id="order-modal-title" className="text-lg font-bold tracking-tight">
            {editingOrder ? t(lang, 'Modifier la commande') : t(lang, 'Nouvelle commande')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'Fermer')}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#4b677d] dark:text-[#9dbdd2] hover:bg-[#eef5fa] dark:hover:bg-[#1c394d] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          id="order-form"
          onSubmit={handleSubmit}
          noValidate
          className="flex-1 overflow-y-auto px-5 py-5 space-y-5"
        >
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[#f5c2c0] dark:border-[#7a2a2a] bg-[#fef3f2] dark:bg-[#3a1a1a] px-4 py-3 text-sm font-medium text-[#b42318] dark:text-[#ffb4ab]"
            >
              {error}
            </div>
          )}

          {hint && !error && (
            <div className="rounded-xl border border-[#cde4f2] dark:border-[#2a5470] bg-[#eef7fd] dark:bg-[#173548] px-4 py-2.5 text-sm text-[#0b6fa8] dark:text-[#7cc9f2]">
              {hint}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-[#0f2d42] dark:text-[#e6f4fc]">
                {t(lang, 'Client')} *
              </span>
              <input
                name="nom"
                list="tailor-clients-list"
                autoComplete="off"
                value={nom}
                onChange={(e) => handleClientLookup(e.target.value)}
                required
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
              />
              <datalist id="tailor-clients-list">
                {clientNames.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </label>

            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-[#0f2d42] dark:text-[#e6f4fc]">
                {t(lang, 'Numéro WhatsApp')}
              </span>
              <input
                name="tel"
                inputMode="tel"
                placeholder="6XX XX XX XX"
                value={tel}
                onChange={(e) => setTel(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] text-[#0f2d42] dark:text-[#e6f4fc] font-mono-num focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
              />
            </label>

            <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <label className={`block space-y-1.5 ${pieces.length <= 1 ? 'sm:col-span-2' : 'sm:col-span-3'}`}>
                <span className="text-sm font-medium text-[#0f2d42] dark:text-[#e6f4fc]">
                  {t(lang, 'Vêtement')} *
                </span>
                <input
                  name="habit"
                  placeholder={t(lang, 'Ex. robe en pagne')}
                  value={habit}
                  onChange={(e) => setHabit(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
                />
              </label>

              {pieces.length <= 1 && (
                <label className="block space-y-1.5">
                  <span className="text-sm font-medium text-[#0f2d42] dark:text-[#e6f4fc]">
                    {lang === 'en' ? 'Quantity' : lang === 'ar' ? 'الكمية' : 'Quantité (pcs)'}
                  </span>
                  <input
                    name="quantity"
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max="10000"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] text-[#0f2d42] dark:text-[#e6f4fc] font-mono-num focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
                  />
                </label>
              )}
            </div>

            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-[#0f2d42] dark:text-[#e6f4fc]">
                {t(lang, 'Prix total (F)')} *
              </span>
              <input
                name="prix"
                type="number"
                inputMode="numeric"
                min="0"
                step="100"
                value={prix}
                onChange={(e) => setPrix(e.target.value)}
                required
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] text-base text-[#0f2d42] dark:text-[#e6f4fc] font-mono-num focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-[#0f2d42] dark:text-[#e6f4fc]">
                {t(lang, 'Avance reçue (F)')}
              </span>
              <input
                name="paye"
                type="number"
                inputMode="numeric"
                min="0"
                step="100"
                value={paye}
                onChange={(e) => setPaye(e.target.value)}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] text-base text-[#0f2d42] dark:text-[#e6f4fc] font-mono-num focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
              />
            </label>

            {Number(prix) > 0 && (
              <div className="sm:col-span-2 flex items-center justify-between px-4 py-2.5 rounded-xl bg-[#f1f7fb] dark:bg-[#0e2230] text-sm">
                <span className="font-medium text-[#4b677d] dark:text-[#9dbdd2]">
                  {t(lang, 'Reste à payer')}
                </span>
                <span
                  className={`font-bold font-mono-num ltr-num ${
                    Number(prix) - (paye === '' ? 0 : Number(paye)) <= 0
                      ? 'text-[#067647] dark:text-[#6ce9a6]'
                      : 'text-[#0f2d42] dark:text-[#e6f4fc]'
                  }`}
                >
                  {formatMoney(Math.max(0, Number(prix) - (paye === '' ? 0 : Number(paye))))}
                </span>
              </div>
            )}

            <label className="block space-y-1.5 sm:col-span-2">
              <span className="text-sm font-medium text-[#0f2d42] dark:text-[#e6f4fc]">
                {t(lang, 'Date de livraison')} *
              </span>
              <input
                name="date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] text-[#0f2d42] dark:text-[#e6f4fc] font-mono-num focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
              />
            </label>

            <div className="sm:col-span-2 space-y-2">
              <span className="block text-sm font-medium text-[#0f2d42] dark:text-[#e6f4fc]">
                {t(lang, 'Photo du tissu ou du modèle')}
              </span>
              <div className="flex flex-wrap items-center gap-3">
                <label className="min-h-[44px] px-4 py-2 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] text-sm font-medium text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#eef7fd] dark:hover:bg-[#1c394d] flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap">
                  <ImagePlus className="w-4 h-4" />
                  <span>{t(lang, 'Photo du tissu ou du modèle')}</span>
                  <input
                    id="photo-input"
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handlePhotoChange(e)}
                    className="sr-only"
                  />
                </label>
                {photo && (
                  <div className="flex items-center gap-2">
                    <img
                      src={photo}
                      alt={t(lang, 'Photo du tissu ou du modèle')}
                      className="w-16 h-16 rounded-xl object-cover border border-[#c9dceb] dark:border-[#2e526b]"
                    />
                    <button
                      type="button"
                      onClick={() => setPhoto('')}
                      aria-label={t(lang, 'Retirer la photo')}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#d9e6f0] dark:border-[#2a4a60] text-xs font-medium text-[#b42318] dark:text-[#ff9d9d] hover:bg-[#fef3f2] dark:hover:bg-[#3a1a1a] flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t(lang, 'Retirer la photo')}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="border-t border-[#d9e6f0] dark:border-[#24445a] pt-4">
            <PiecesMeasurementsEditor
              lang={lang}
              pieces={pieces}
              onChange={setPieces}
              defaultExpanded={Boolean(editingOrder || prefillClient)}
            />
          </div>

          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-[#0f2d42] dark:text-[#e6f4fc]">
              {t(lang, 'Autres mesures ou détails')}
            </span>
            <textarea
              name="autres"
              rows={2}
              value={autres}
              onChange={(e) => setAutres(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
            />
          </label>

        </form>

        <div className="flex items-center justify-end gap-3 px-5 py-3.5 border-t border-[#d9e6f0] dark:border-[#24445a] bg-white dark:bg-[#132b3b]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] px-5 py-2.5 rounded-xl border border-[#c9dceb] dark:border-[#2e526b] text-sm font-semibold text-[#0f2d42] dark:text-[#e6f4fc] hover:bg-[#eef5fa] dark:hover:bg-[#1c394d] transition-colors whitespace-nowrap"
          >
            {t(lang, 'Annuler')}
          </button>
          <button
            type="submit"
            form="order-form"
            disabled={saving}
            className="flex-1 sm:flex-initial min-h-[48px] px-6 py-2.5 rounded-xl bg-[#0b6fa8] hover:bg-[#095a89] dark:bg-[#7cc9f2] dark:hover:bg-[#5eb9ec] text-white dark:text-[#08202f] text-sm font-bold transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            {t(lang, 'Enregistrer')}
          </button>
        </div>
      </div>
    </div>
  );
}
