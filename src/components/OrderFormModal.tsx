import React, { lazy, Suspense, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CalendarPlus,
  Camera,
  Clock,
  Coins,
  Download,
  FileText,
  ImagePlus,
  MessageCircle,
  RotateCcw,
  Save,
  Share2,
  Shirt,
  Sparkles,
  Trash2,
  User,
  Wallet,
} from 'lucide-react';
import {
  addDaysISO,
  ALL_MEASUREMENTS,
  createDefaultPieceNames,
  diffDaysISO,
  formatDateISO,
  formatLeadTimeLabel,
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
import { GarmentDirectoryPicker } from './GarmentDirectoryPicker';
import { getCurrencySymbol } from '../utils/atelierPro';
const ModelCatalogModal = lazy(() =>
  import('./ModelCatalogModal').then((m) => ({ default: m.ModelCatalogModal })),
);
import {
  addGarmentToDirectoryList,
  readSavedGarmentDirectory,
  removeGarmentFromDirectoryList,
  writeSavedGarmentDirectory,
  type GarmentCatalogEntry,
} from '../utils/garmentCatalog';
import {
  compressImageFileToDataUrl,
  deleteModelFromBank,
  inferModelCategoryFromHabit,
  listSavedModels,
  saveModelToBank,
  shareModelImage,
  type ModelCategoryId,
  type SavedModelItem,
} from '../utils/modelBank';
import { tf } from '../utils/i18nFeatures';
import { pushMeasurementSnapshot } from '../utils/atelierPro';

function getFormDateLocale(lang: Lang): string {
  if (lang === 'en' || lang === 'pcm') return 'en-US';
  if (lang === 'ar') return 'ar';
  if (lang === 'es') return 'es-ES';
  if (lang === 'de') return 'de-DE';
  if (lang === 'zh') return 'zh-CN';
  return 'fr-FR';
}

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
  garmentSuggestions?: string[];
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
  garmentSuggestions = [],
  onClose,
  onSave,
}: OrderFormModalProps) {
  const [nom, setNom] = useState('');
  const [tel, setTel] = useState('');
  const [habit, setHabit] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [prix, setPrix] = useState('');
  const [paye, setPaye] = useState('0');
  const [dateReception, setDateReception] = useState(() => formatDateISO(new Date()));
  const [date, setDate] = useState(() => addDaysISO(formatDateISO(new Date()), 3));
  const [pieces, setPieces] = useState<GarmentPiece[]>(() => [
    { id: 'p-1', name: createDefaultPieceNames(1, lang)[0], qty: 1, m: emptyMeasurements() },
  ]);
  const [autres, setAutres] = useState('');
  const [photo, setPhoto] = useState('');
  const [modelPhoto, setModelPhoto] = useState('');
  const [modelBankOpen, setModelBankOpen] = useState(false);
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const [savedModels, setSavedModels] = useState<SavedModelItem[]>([]);
  const [garmentDirectory, setGarmentDirectory] = useState<GarmentCatalogEntry[]>(() =>
    readSavedGarmentDirectory(),
  );
  const [modelBankNote, setModelBankNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Nouvelle commande en 4 étapes ; la modification montre tout d’un coup.
  const [step, setStep] = useState(1);
  useEffect(() => {
    if (open) setStep(1);
  }, [open]);
  const [hint, setHint] = useState<string | null>(null);

  const clientNames = Array.from(
    new Set(orders.map((o) => o.nom.trim()).filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b, 'fr'));

  const resetToBlank = () => {
    setNom('');
    setTel('');
    setHabit('');
    setQuantity('1');
    setPrix('');
    const today = formatDateISO(new Date());
    setPaye('0');
    setDateReception(today);
    setDate(addDaysISO(today, 3));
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
    setModelPhoto('');
    setShareMenuOpen(false);
    setModelBankNote(null);
    setError(null);
    setHint(null);
  };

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
      setDateReception(editingOrder.dateReception ?? '');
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
      setModelPhoto(isSafeImageDataUrl(editingOrder.modelPhoto) ? editingOrder.modelPhoto : '');
    } else if (prefillClient) {
      setNom(prefillClient.nom);
      setTel(prefillClient.tel);
      setHabit('');
      setQuantity('1');
      const today = formatDateISO(new Date());
      setPrix('');
      setPaye('0');
      setDateReception(today);
      setDate(addDaysISO(today, 3));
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
      setModelPhoto('');
    } else {
      resetToBlank();
    }
    setShareMenuOpen(false);
    setModelBankNote(null);
    setGarmentDirectory(readSavedGarmentDirectory());
    void listSavedModels().then(setSavedModels);
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  const stepped = !editingOrder;
  const stepClass = (n: number) => (!stepped || step === n ? 'space-y-4' : 'hidden');
  const goNext = () => {
    if (step === 1 && !nom.trim()) {
      setError(t(lang, 'Écrivez le nom du client.'));
      return;
    }
    if (step === 2 && !habit.trim()) {
      setError(t(lang, 'Choisissez le vêtement.'));
      return;
    }
    setError(null);
    setStep((n) => Math.min(4, n + 1));
  };
  const stepTitles = [
    t(lang, 'Qui est le client ?'),
    t(lang, 'Quel vêtement ?'),
    t(lang, 'Les mesures'),
    t(lang, 'Prix et livraison'),
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (stepped && step < 4) {
      goNext();
      return;
    }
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
            name: p.name.trim() || tf(lang, 'pieceN', { n: idx + 1 }),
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
      dateReception: dateReception.trim(),
      quantity: isMulti
        ? cleanedPieces.reduce((sum, p) => sum + p.qty, 0)
        : cleanedQty,
      pieces: cleanedPieces,
      m: firstM,
      autres: autres.trim(),
      photo,
      modelPhoto,
    };
    const validationError = validateOrderInput(payload, lang);
    if (validationError) {
      setError(validationError);
      return;
    }
    // Automatically add any newly typed garment into the personal directory
    if (payload.habit.length >= 2) {
      const { entries, added } = addGarmentToDirectoryList(payload.habit, garmentDirectory);
      if (added) {
        setGarmentDirectory(entries);
        writeSavedGarmentDirectory(entries);
      }
    }
    const serverError = await onSave(payload, editingOrder ? editingOrder.id : null);
    if (serverError) {
      setError(serverError);
    } else if (Object.keys(payload.m).length > 0) {
      pushMeasurementSnapshot(
        `${payload.nom}|${payload.tel}`,
        payload.m,
        formatDateISO(new Date()),
        payload.habit,
      );
      window.dispatchEvent(new CustomEvent('ct:atelier-pro-dirty'));
    }
  };

  const handleAddDirectoryEntry = (label: string) => {
    const { entries, added } = addGarmentToDirectoryList(label, garmentDirectory);
    if (added) {
      setGarmentDirectory(entries);
      writeSavedGarmentDirectory(entries);
    }
  };

  const handleRemoveDirectoryEntry = (id: string) => {
    const next = removeGarmentFromDirectoryList(id, garmentDirectory);
    setGarmentDirectory(next);
    writeSavedGarmentDirectory(next);
  };

  const handleSaveCapturedModel = async (item: {
    label: string;
    categoryId: Exclude<ModelCategoryId, 'all'>;
    imageDataUrl: string;
  }) => {
    const saved = await saveModelToBank(item);
    setSavedModels((prev) => [saved, ...prev.filter((m) => m.id !== saved.id)]);
    return saved;
  };

  const handleDeleteSavedModel = async (id: string) => {
    await deleteModelFromBank(id);
    setSavedModels((prev) => prev.filter((m) => m.id !== id));
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const dataUrl = await compressImageFileToDataUrl(file, 480, 0.72);
    if (dataUrl && isSafeImageDataUrl(dataUrl)) {
      setPhoto(dataUrl);
    }
  };

  const handleModelPhotoChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    source: 'camera' | 'gallery',
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const dataUrl = await compressImageFileToDataUrl(file, 560, 0.72);
    if (!dataUrl || !isSafeImageDataUrl(dataUrl)) return;
    setModelPhoto(dataUrl);
    // Automatically save filmed/uploaded model photo directly into the tailor's Model Bank
    const modelLabel =
      habit.trim() ||
      `${tf(lang, 'modelDefaultLabel')} ${new Date().toLocaleDateString(getFormDateLocale(lang))}`;
    const cat = inferModelCategoryFromHabit(habit);
    await handleSaveCapturedModel({
      label: modelLabel,
      categoryId: cat,
      imageDataUrl: dataUrl,
    });
    setModelBankNote(
      source === 'camera'
        ? tf(lang, 'autoSavedBank')
        : tf(lang, 'addedToBank'),
    );
    window.setTimeout(() => setModelBankNote(null), 3200);
  };

  const remaining = Math.max(0, Number(prix) - (paye === '' ? 0 : Number(paye)));
  const leadTimeDays =
    dateReception && date ? diffDaysISO(dateReception, date) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#061710]/70 backdrop-blur-[3px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[94dvh] flex flex-col bg-white dark:bg-[#121916] text-[#17221e] dark:text-[#f1f4f2] rounded-t-3xl sm:rounded-3xl border border-[#e9e3d7] dark:border-[#232d28] shadow-2xl overflow-hidden">
        {/* Deep Forest-Emerald Header Bar (inspired by Screen 2) */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 h-16 bg-gradient-to-r from-[#093826] via-[#0d4a33] to-[#093826] text-white shrink-0">
          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'Fermer')}
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-white/90 hover:bg-white/12 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <h2
            id="order-modal-title"
            className="text-lg sm:text-xl font-bold font-display tracking-tight text-white truncate"
          >
            {editingOrder ? t(lang, 'Modifier la commande') : t(lang, 'Nouvelle commande')}
          </h2>

          {stepped && step < 4 ? (
            <span className="w-[42px]" />
          ) : (
          <button
            type="submit"
            form="order-form"
            disabled={saving}
            aria-label={t(lang, 'Enregistrer')}
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-white/12 hover:bg-white/20 text-[#f3cf65] transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-5 h-5" />
          </button>
          )}
        </div>

        <form
          id="order-form"
          onSubmit={handleSubmit}
          noValidate
          className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-4"
        >
          {error && (
            <div
              role="alert"
              className="rounded-2xl border border-[#f2c4c2] dark:border-[#6e3030] bg-[#fdf2f2] dark:bg-[#2d1616] px-4 py-3 text-sm font-medium text-[#b92b27] dark:text-[#f27c75]"
            >
              {error}
            </div>
          )}

          {hint && !error && (
            <div className="rounded-2xl border border-[#e3d4b5] dark:border-[#4b3e24] bg-[#fbf6ea] dark:bg-[#262116] px-4 py-2.5 text-sm text-[#8c641c] dark:text-[#d8b268] font-medium">
              {hint}
            </div>
          )}

          {stepped && (
            <div>
              <div className="flex gap-1.5" aria-hidden="true">
                {stepTitles.map((title, i) => (
                  <span key={title} className={`flex-1 h-1.5 rounded-full ${i < step ? 'bg-[#14382c] dark:bg-[#d8b268]' : 'bg-[#e9e3d7] dark:bg-[#2a3630]'}`} />
                ))}
              </div>
              <h3 className="font-display text-xl font-semibold mt-3">{step}. {stepTitles[step - 1]}</h3>
            </div>
          )}

          {/* Icon-Led Form Rows (inspired by Screen 2) */}
          <div className="space-y-4">
            <div className={stepClass(1)}>
            {/* Client */}
            <div className="flex items-start gap-3.5">
              <span
                aria-hidden="true"
                className="w-10 h-10 mt-6 rounded-full bg-[#e8f1fc] dark:bg-[#13263d] text-[#1d6ec8] dark:text-[#66aaf9] flex items-center justify-center shrink-0"
              >
                <User className="w-5 h-5" />
              </span>
              <label className="flex-1 min-w-0 block space-y-1.5">
                <span className="text-xs font-bold text-[#3b4741] dark:text-[#c7d2cb]">
                  {t(lang, 'Client')} <span className="text-[#b92b27]">*</span>
                </span>
                <input
                  name="nom"
                  list="tailor-clients-list"
                  autoComplete="off"
                  placeholder={t(lang, 'Client')}
                  value={nom}
                  onChange={(e) => handleClientLookup(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#e2dbcd] dark:border-[#2a3630] bg-[#fcfaf6] dark:bg-[#0d1310] text-sm font-medium text-[#17221e] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#14382c] dark:focus:ring-[#f0c954]"
                />
                <datalist id="tailor-clients-list">
                  {clientNames.map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
              </label>
            </div>

            {/* Numéro WhatsApp */}
            <div className="flex items-start gap-3.5">
              <span
                aria-hidden="true"
                className="w-10 h-10 mt-6 rounded-full bg-[#e7f7ec] dark:bg-[#10291b] text-[#16a34a] dark:text-[#4ade80] flex items-center justify-center shrink-0"
              >
                <MessageCircle className="w-5 h-5" />
              </span>
              <label className="flex-1 min-w-0 block space-y-1.5">
                <span className="text-xs font-bold text-[#3b4741] dark:text-[#c7d2cb]">
                  {t(lang, 'Numéro WhatsApp')}
                </span>
                <input
                  name="tel"
                  inputMode="tel"
                  placeholder="+237 6XX XX XX XX"
                  value={tel}
                  onChange={(e) => setTel(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#e2dbcd] dark:border-[#2a3630] bg-[#fcfaf6] dark:bg-[#0d1310] text-sm font-mono-num text-[#17221e] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#14382c] dark:focus:ring-[#f0c954]"
                />
              </label>
            </div>

            </div>
            <div className={stepClass(2)}>
            {/* Vêtement & Quantité */}
            <div className="flex items-start gap-3.5">
              <span
                aria-hidden="true"
                className="w-10 h-10 mt-6 rounded-full bg-[#e7eefc] dark:bg-[#16213b] text-[#2459b8] dark:text-[#7da6fa] flex items-center justify-center shrink-0"
              >
                <Shirt className="w-5 h-5" />
              </span>
              <div className="flex-1 min-w-0 grid grid-cols-3 gap-2.5 sm:gap-3">
                <div className={`block space-y-1.5 ${pieces.length <= 1 ? 'col-span-2' : 'col-span-3'}`}>
                  <span className="block text-xs font-bold text-[#3b4741] dark:text-[#c7d2cb]">
                    {t(lang, 'Vêtement')} <span className="text-[#b92b27]">*</span>
                  </span>
                  <GarmentDirectoryPicker
                    lang={lang}
                    value={habit}
                    placeholder={tf(lang, 'garmentPlaceholder')}
                    savedDirectory={garmentDirectory}
                    onChange={setHabit}
                    onAddDirectoryEntry={handleAddDirectoryEntry}
                    onRemoveDirectoryEntry={handleRemoveDirectoryEntry}
                    required
                  />
                  {garmentSuggestions.length > 0 && (
                    <span className="sr-only">
                      {tf(lang, 'categoriesCount', { count: garmentSuggestions.length })}
                    </span>
                  )}
                </div>

                {pieces.length <= 1 && (
                  <label className="block space-y-1.5 col-span-1">
                    <span className="text-xs font-bold text-[#3b4741] dark:text-[#c7d2cb]">
                      {t(lang, 'Qté')}
                    </span>
                    <input
                      name="quantity"
                      type="number"
                      inputMode="numeric"
                      min="1"
                      max="10000"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      className="w-full min-h-[44px] px-2.5 sm:px-3.5 py-2.5 rounded-xl border border-[#e2dbcd] dark:border-[#2a3630] bg-[#fcfaf6] dark:bg-[#0d1310] text-sm font-mono-num text-[#17221e] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#14382c] dark:focus:ring-[#f0c954]"
                    />
                  </label>
                )}
              </div>
            </div>

            {/* Dual Photos: Photo du tissu + Photo du modèle (compact & lightweight) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* 1. Photo du tissu */}
              <div className="rounded-2xl border border-[#e9e3d7] dark:border-[#232d28] bg-[#fcfaf6] dark:bg-[#0d1310] p-3 flex items-start gap-3">
                {photo ? (
                  <img
                    src={photo}
                    alt={tf(lang, 'fabricPhoto')}
                    className="w-16 h-16 rounded-xl object-cover border border-[#e2dbcd] dark:border-[#2a3630] shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-[#e7efe9] to-[#d6e4dc] dark:from-[#16261f] dark:to-[#0f1b16] border border-dashed border-[#b6c9be] dark:border-[#2f453b] flex items-center justify-center text-[#14382c] dark:text-[#4dd09a] shrink-0">
                    <ImagePlus className="w-5 h-5" />
                  </div>
                )}
                <div className="flex-1 min-w-0 space-y-2">
                  <span className="block text-xs font-bold text-[#17221e] dark:text-[#f1f4f2]">
                    {tf(lang, 'fabricPhoto')}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <label
                      data-sound="capture"
                      role="button"
                      className="group fx-btn min-h-[32px] px-2.5 py-1 rounded-lg border border-[#cfd8d2] dark:border-[#2d3b34] bg-white dark:bg-[#161e1a] text-[11px] font-semibold hover:bg-[#ebf4f0] dark:hover:bg-[#1b2923] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5 text-[#14382c] dark:text-[#f0c954] fx-ico-camera" />
                      <span>{tf(lang, 'photoBtn')}</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={(e) => void handlePhotoChange(e)}
                        className="sr-only"
                      />
                    </label>
                    <label
                      data-sound="pop"
                      role="button"
                      className="group fx-btn min-h-[32px] px-2.5 py-1 rounded-lg border border-[#cfd8d2] dark:border-[#2d3b34] bg-white dark:bg-[#161e1a] text-[11px] font-semibold hover:bg-[#ebf4f0] dark:hover:bg-[#1b2923] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ImagePlus className="w-3.5 h-3.5 text-[#14382c] dark:text-[#f0c954] fx-ico-doc" />
                      <span>{tf(lang, 'galleryBtn')}</span>
                      <input
                        id="photo-input"
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handlePhotoChange(e)}
                        className="sr-only"
                      />
                    </label>
                    {photo && (
                      <button
                        type="button"
                        data-sound="delete"
                        onClick={() => setPhoto('')}
                        aria-label={tf(lang, 'removeFabricPhotoAria')}
                        className="fx-btn min-h-[32px] w-7 rounded-lg border border-[#f2c4c2] dark:border-[#6e3030] text-[#b92b27] dark:text-[#f27c75] hover:bg-[#fdf2f2] dark:hover:bg-[#2d1616] inline-flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* 2. Photo du modèle + Catalogue léger + Auto-save banque + Partage */}
              <div className="relative rounded-2xl border border-[#e9e3d7] dark:border-[#232d28] bg-[#fcfaf6] dark:bg-[#0d1310] p-3 flex items-start gap-3">
                {modelPhoto ? (
                  <img
                    src={modelPhoto}
                    alt={tf(lang, 'modelPhoto')}
                    className="w-16 h-16 rounded-xl object-cover border border-[#e2dbcd] dark:border-[#2a3630] shrink-0"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setModelBankOpen(true)}
                    aria-label={tf(lang, 'openModelCatalogAria')}
                    className="w-16 h-16 rounded-xl bg-gradient-to-br from-[#f6efe0] to-[#e9dec2] dark:from-[#262116] dark:to-[#1a1710] border border-dashed border-[#cbb278] dark:border-[#5b4d2e] flex items-center justify-center text-[#8c641c] dark:text-[#f0c954] shrink-0 cursor-pointer"
                  >
                    <Sparkles className="w-5 h-5" />
                  </button>
                )}
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-[#17221e] dark:text-[#f1f4f2] truncate">
                      {tf(lang, 'modelPhoto')}
                    </span>
                    {savedModels.length > 0 && (
                      <span className="text-[10px] font-semibold text-[#14382c] dark:text-[#d8b268] font-mono-num shrink-0">
                        {tf(lang, 'bankCountShort', { count: savedModels.length })}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      data-sound="pop"
                      onClick={() => setModelBankOpen(true)}
                      className="group fx-sheen fx-btn min-h-[32px] px-2 py-1 rounded-lg bg-[#14382c] hover:bg-[#127055] dark:bg-[#d8b268] text-white dark:text-[#0b0f0d] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Sparkles className="relative z-10 w-3.5 h-3.5 fx-ico-coin" />
                      <span className="relative z-10">{tf(lang, 'modelsBtn')}</span>
                    </button>
                    <label
                      data-sound="capture"
                      role="button"
                      title={tf(lang, 'captureTitle')}
                      className="group fx-btn min-h-[32px] px-2 py-1 rounded-lg border border-[#cfd8d2] dark:border-[#2d3b34] bg-white dark:bg-[#161e1a] text-[11px] font-semibold hover:bg-[#ebf4f0] dark:hover:bg-[#1b2923] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5 text-[#14382c] dark:text-[#f0c954] fx-ico-camera" />
                      <span>{tf(lang, 'captureBtn')}</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={(e) => void handleModelPhotoChange(e, 'camera')}
                        className="sr-only"
                      />
                    </label>
                    <label
                      data-sound="pop"
                      role="button"
                      title={tf(lang, 'modelGalleryTitle')}
                      className="group fx-btn min-h-[32px] w-7 rounded-lg border border-[#cfd8d2] dark:border-[#2d3b34] bg-white dark:bg-[#161e1a] text-[11px] font-semibold hover:bg-[#ebf4f0] dark:hover:bg-[#1b2923] inline-flex items-center justify-center cursor-pointer"
                    >
                      <ImagePlus className="w-3.5 h-3.5 text-[#14382c] dark:text-[#f0c954]" />
                      <span className="sr-only">{tf(lang, 'modelGallerySr')}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handleModelPhotoChange(e, 'gallery')}
                        className="sr-only"
                      />
                    </label>
                    {modelPhoto && (
                      <>
                        <button
                          type="button"
                          onClick={() => setShareMenuOpen((prev) => !prev)}
                          aria-label={tf(lang, 'shareModelAria')}
                          title={tf(lang, 'shareModelTitle')}
                          className="min-h-[32px] w-7 rounded-lg border border-[#cfd8d2] dark:border-[#2d3b34] bg-white dark:bg-[#161e1a] text-[#14382c] dark:text-[#d8b268] inline-flex items-center justify-center cursor-pointer"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setModelPhoto('');
                            setShareMenuOpen(false);
                          }}
                          aria-label={tf(lang, 'removeModelPhotoAria')}
                          className="min-h-[32px] w-7 rounded-lg border border-[#f2c4c2] dark:border-[#6e3030] text-[#b92b27] dark:text-[#f27c75] hover:bg-[#fdf2f2] dark:hover:bg-[#2d1616] inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                  {modelBankNote && (
                    <p className="text-[10px] font-semibold text-[#14382c] dark:text-[#4dd09a]">
                      {modelBankNote}
                    </p>
                  )}
                </div>

                {shareMenuOpen && modelPhoto && (
                  <div className="absolute z-30 end-3 top-full mt-1.5 w-48 rounded-xl border border-[#d2ddd6] dark:border-[#2b3831] bg-white dark:bg-[#131a16] shadow-xl p-1.5 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setShareMenuOpen(false);
                        void shareModelImage(
                          modelPhoto,
                          habit.trim() || tf(lang, 'modelDefaultLabel'),
                          'whatsapp',
                        );
                      }}
                      className="w-full px-2.5 py-2 rounded-lg text-xs font-semibold text-start flex items-center gap-2 hover:bg-[#e7f7ec] dark:hover:bg-[#10291b] text-[#15803d] dark:text-[#4ade80] cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShareMenuOpen(false);
                        void shareModelImage(
                          modelPhoto,
                          habit.trim() || tf(lang, 'modelDefaultLabel'),
                          'facebook',
                        );
                      }}
                      className="w-full px-2.5 py-2 rounded-lg text-xs font-semibold text-start flex items-center gap-2 hover:bg-[#e8f1fc] dark:hover:bg-[#13263d] text-[#1d4ed8] dark:text-[#60a5fa] cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Facebook</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShareMenuOpen(false);
                        void shareModelImage(
                          modelPhoto,
                          habit.trim() || tf(lang, 'modelDefaultLabel'),
                          'native',
                        );
                      }}
                      className="w-full px-2.5 py-2 rounded-lg text-xs font-semibold text-start flex items-center gap-2 hover:bg-[#f4f7f5] dark:hover:bg-[#1b241f] cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5 text-[#14382c] dark:text-[#d8b268]" />
                      <span>{tf(lang, 'otherNetworks')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShareMenuOpen(false);
                        void shareModelImage(
                          modelPhoto,
                          habit.trim() || tf(lang, 'modelDefaultLabel'),
                          'download',
                        );
                      }}
                      className="w-full px-2.5 py-2 rounded-lg text-xs font-semibold text-start flex items-center gap-2 hover:bg-[#f4f7f5] dark:hover:bg-[#1b241f] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{tf(lang, 'downloadBtn')}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
            </div>
            <div className={stepClass(4)}>
            {/* Prix Total */}
            <div className="flex items-start gap-3.5">
              <span
                aria-hidden="true"
                className="w-10 h-10 mt-6 rounded-full bg-[#fef4d6] dark:bg-[#33270d] text-[#c7860a] dark:text-[#f3cf65] flex items-center justify-center shrink-0"
              >
                <Coins className="w-5 h-5" />
              </span>
              <label className="flex-1 min-w-0 block space-y-1.5">
                <span className="text-xs font-bold text-[#3b4741] dark:text-[#c7d2cb]">
                  {t(lang, 'Prix total (F)').replace(/\(\s*F\s*\)/, `(${getCurrencySymbol()})`)} <span className="text-[#b92b27]">*</span>
                </span>
                <input
                  name="prix"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  placeholder="75 000"
                  value={prix}
                  onChange={(e) => setPrix(e.target.value)}
                  required
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-[#e2dbcd] dark:border-[#2a3630] bg-[#fcfaf6] dark:bg-[#0d1310] text-base font-mono-num font-bold text-[#17221e] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#14382c] dark:focus:ring-[#f0c954]"
                />
              </label>
            </div>

            {/* Avance Reçue */}
            <div className="flex items-start gap-3.5">
              <span
                aria-hidden="true"
                className="w-10 h-10 mt-6 rounded-full bg-[#e5f5ec] dark:bg-[#10261b] text-[#0f6e3a] dark:text-[#4dd09a] flex items-center justify-center shrink-0"
              >
                <Wallet className="w-5 h-5" />
              </span>
              <label className="flex-1 min-w-0 block space-y-1.5">
                <span className="text-xs font-bold text-[#3b4741] dark:text-[#c7d2cb]">
                  {t(lang, 'Avance reçue (F)').replace(/\(\s*F\s*\)/, `(${getCurrencySymbol()})`)}
                </span>
                <input
                  name="paye"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={paye}
                  onChange={(e) => setPaye(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-[#e2dbcd] dark:border-[#2a3630] bg-[#fcfaf6] dark:bg-[#0d1310] text-base font-mono-num font-bold text-[#17221e] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#14382c] dark:focus:ring-[#f0c954]"
                />
              </label>
            </div>

            {/* Live Reste à payer bar */}
            {Number(prix) > 0 && (
              <div className="ms-[54px] flex items-center justify-between px-4 py-2.5 rounded-xl border border-[#e3d4b5] dark:border-[#4b3e24] bg-[#fbf6ea] dark:bg-[#262116] text-sm">
                <span className="font-semibold text-[#4e5953] dark:text-[#c5b99b]">
                  {t(lang, 'Reste à payer')}
                </span>
                <span
                  className={`font-bold font-mono-num ltr-num ${
                    remaining <= 0
                      ? 'text-[#14382c] dark:text-[#36c18b]'
                      : 'text-[#8c641c] dark:text-[#f3cf65]'
                  }`}
                >
                  {formatMoney(remaining)}
                </span>
              </div>
            )}

            {/* Dates : Réception vs Livraison (visuellement distinctes + écart en jours) */}
            <div className="space-y-2.5 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Date de réception */}
                <label className="block rounded-2xl border border-[#c7d9f2] dark:border-[#243c5c] bg-[#f2f7fd] dark:bg-[#0f1b2b] p-3 space-y-2 focus-within:ring-2 focus-within:ring-[#1d6ec8] dark:focus-within:ring-[#66aaf9] transition-shadow">
                  <div className="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="w-8 h-8 rounded-full bg-[#dcebfa] dark:bg-[#163050] text-[#155db0] dark:text-[#74b3fa] flex items-center justify-center shrink-0"
                    >
                      <CalendarPlus className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 leading-tight">
                      <span className="block text-xs font-bold text-[#144682] dark:text-[#8cc2fc]">
                        {t(lang, 'Date de réception')}
                      </span>
                      <span className="block text-[11px] text-[#4c6b92] dark:text-[#7d9ec4]">
                        {t(lang, 'Dépôt du tissu')}
                      </span>
                    </div>
                  </div>
                  <input
                    name="dateReception"
                    type="date"
                    value={dateReception}
                    onChange={(e) => {
                      const nextRec = e.target.value;
                      setDateReception(nextRec);
                      if (nextRec && date && diffDaysISO(nextRec, date) !== null && diffDaysISO(nextRec, date)! < 0) {
                        setError(null);
                      }
                    }}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#bdd3ee] dark:border-[#2c4a70] bg-white dark:bg-[#0b131e] text-sm font-mono-num font-semibold text-[#17221e] dark:text-[#f1f4f2] focus:outline-none"
                  />
                </label>

                {/* Date de livraison */}
                <label className="block rounded-2xl border border-[#f0d1aa] dark:border-[#593c18] bg-[#fef7ee] dark:bg-[#24190c] p-3 space-y-2 focus-within:ring-2 focus-within:ring-[#d97706] dark:focus-within:ring-[#f59e0b] transition-shadow">
                  <div className="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="w-8 h-8 rounded-full bg-[#fce7ca] dark:bg-[#3f2a10] text-[#b45309] dark:text-[#fbbf24] flex items-center justify-center shrink-0"
                    >
                      <CalendarClock className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 leading-tight">
                      <span className="block text-xs font-bold text-[#92400e] dark:text-[#fcd34d]">
                        {t(lang, 'Date de livraison')} <span className="text-[#b92b27]">*</span>
                      </span>
                      <span className="block text-[11px] text-[#9a6324] dark:text-[#c9a366]">
                        {t(lang, 'Date promise')}
                      </span>
                    </div>
                  </div>
                  <input
                    name="date"
                    type="date"
                    min={dateReception || undefined}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#ecc899] dark:border-[#69481f] bg-white dark:bg-[#161008] text-sm font-mono-num font-semibold text-[#17221e] dark:text-[#f1f4f2] focus:outline-none"
                  />
                </label>
              </div>

              {/* Live Difference / Lead Time Indicator */}
              {leadTimeDays !== null && (
                <div
                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm ${
                    leadTimeDays < 0
                      ? 'border-[#f2c4c2] dark:border-[#6e3030] bg-[#fdf2f2] dark:bg-[#2d1616] text-[#b92b27] dark:text-[#f27c75]'
                      : leadTimeDays === 0
                        ? 'border-[#f0d1aa] dark:border-[#593c18] bg-[#fef7ee] dark:bg-[#24190c] text-[#92400e] dark:text-[#fcd34d]'
                        : 'border-[#c5e2d5] dark:border-[#1f4f3c] bg-[#ebf4f0] dark:bg-[#10241c] text-[#14382c] dark:text-[#4dd09a]'
                  }`}
                >
                  <span className="flex items-center gap-2 font-medium min-w-0">
                    <Clock className="w-4 h-4 shrink-0" />
                    <span className="truncate">
                      {leadTimeDays < 0
                        ? t(lang, 'La date de livraison ne peut pas être antérieure à la date de réception.')
                        : t(lang, 'Délai')}
                    </span>
                  </span>
                  {leadTimeDays >= 0 && (
                    <span className="flex items-center gap-1.5 font-bold font-mono-num shrink-0 whitespace-nowrap">
                      <span className="hidden sm:inline font-normal opacity-75 ltr-num">
                        {dateReception.split('-').reverse().slice(0, 2).join('/')}
                      </span>
                      <ArrowRight className="hidden sm:inline w-3.5 h-3.5 opacity-70" />
                      <span className="hidden sm:inline font-normal opacity-75 ltr-num">
                        {date.split('-').reverse().slice(0, 2).join('/')}
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-white/80 dark:bg-[#0b1712]/70 ltr-num">
                        {formatLeadTimeLabel(leadTimeDays, lang)}
                      </span>
                    </span>
                  )}
                </div>
              )}
            </div>

            </div>
          </div>

          <div className={stepClass(3)}>
          <div className="border-t border-[#efeae0] dark:border-[#1e2722] pt-4">
            <PiecesMeasurementsEditor
              lang={lang}
              pieces={pieces}
              onChange={setPieces}
              defaultExpanded={Boolean(editingOrder || prefillClient)}
            />
          </div>

          {/* Autres mesures ou détails */}
          <div className="flex items-start gap-3.5">
            <span
              aria-hidden="true"
              className="w-10 h-10 mt-6 rounded-full bg-[#eaeeec] dark:bg-[#1e2622] text-[#3a4540] dark:text-[#b4c0b9] flex items-center justify-center shrink-0"
            >
              <FileText className="w-5 h-5" />
            </span>
            <label className="flex-1 min-w-0 block space-y-1.5">
              <span className="text-xs font-bold text-[#3b4741] dark:text-[#c7d2cb]">
                {t(lang, 'Autres mesures ou détails')}
              </span>
              <textarea
                name="autres"
                rows={2}
                placeholder={t(lang, 'Autres mesures ou détails')}
                value={autres}
                onChange={(e) => setAutres(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#e2dbcd] dark:border-[#2a3630] bg-[#fcfaf6] dark:bg-[#0d1310] text-sm text-[#17221e] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#14382c] dark:focus:ring-[#f0c954]"
              />
            </label>
          </div>
          </div>
        </form>

        {/* Bottom Action Bar: Save + Reset / Cancel (inspired by Screen 2) */}
        <div className="flex items-center gap-2.5 sm:gap-3 px-4 sm:px-6 py-3.5 border-t border-[#efeae0] dark:border-[#1e2722] bg-[#faf7f2] dark:bg-[#0d1310] shrink-0">
          {stepped && step < 4 ? (
            <>
              {step > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep((n) => n - 1);
                  }}
                  className="shrink-0 min-h-[52px] px-5 rounded-full border border-[#e9e3d7] dark:border-[#2a3630] bg-white dark:bg-[#161e1a] text-sm font-semibold cursor-pointer"
                >
                  {t(lang, 'Retour')}
                </button>
              )}
              <button
                key="next"
                type="button"
                onClick={goNext}
                className="flex-1 min-h-[52px] rounded-full bg-[#d8b268] text-[#17221e] text-base font-bold cursor-pointer"
              >
                {t(lang, 'Suivant')}
              </button>
            </>
          ) : (
            <>
          <button
            type="submit"
            form="order-form"
            data-sound="success"
            disabled={saving}
            className="group fx-sheen fx-btn flex-1 min-w-0 min-h-[48px] px-4 sm:px-5 py-2.5 rounded-2xl bg-gradient-to-r from-[#0e6b3a] to-[#0a4b29] hover:from-[#107841] hover:to-[#0c562f] dark:from-[#edd06b] dark:to-[#d3a136] text-white dark:text-[#0b1f16] text-sm sm:text-base font-bold flex items-center justify-center gap-2 transition-all disabled:opacity-60 shadow-sm cursor-pointer whitespace-nowrap"
          >
            <Save className="relative z-10 w-4 h-4 shrink-0 fx-ico-check" />
            <span className="relative z-10 truncate sm:hidden">
              {t(lang, 'Enregistrer')}
            </span>
            <span className="relative z-10 hidden sm:inline truncate">
              {editingOrder
                ? t(lang, 'Enregistrer')
                : t(lang, 'Enregistrer la commande')}
            </span>
          </button>

          {editingOrder ? (
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 min-h-[48px] px-4 sm:px-5 py-2.5 rounded-2xl border border-[#e2dbcd] dark:border-[#2a3630] bg-white dark:bg-[#161e1a] text-sm font-semibold text-[#17221e] dark:text-[#f1f4f2] hover:bg-[#f2eee6] dark:hover:bg-[#1f2924] transition-colors whitespace-nowrap cursor-pointer"
            >
              {t(lang, 'Annuler')}
            </button>
          ) : (
            <button
              type="button"
              onClick={resetToBlank}
              className="shrink-0 min-h-[48px] px-3.5 sm:px-5 py-2.5 rounded-2xl border border-[#e2dbcd] dark:border-[#2a3630] bg-white dark:bg-[#161e1a] text-sm font-semibold text-[#17221e] dark:text-[#f1f4f2] hover:bg-[#f2eee6] dark:hover:bg-[#1f2924] flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 shrink-0 text-[#5b665f] dark:text-[#a9b5ae]" />
              <span>{t(lang, 'Réinitialiser')}</span>
            </button>
          )}
            </>
          )}
        </div>
      </div>

      {modelBankOpen && (
        <Suspense fallback={null}>
          <ModelCatalogModal
            lang={lang}
            open={modelBankOpen}
            habitHint={habit}
            savedModels={savedModels}
            onClose={() => setModelBankOpen(false)}
            onSelectModel={(dataUrl, label) => {
              setModelPhoto(dataUrl);
              if (!habit.trim() && label) setHabit(label);
            }}
            onSaveCapturedModel={handleSaveCapturedModel}
            onDeleteSavedModel={handleDeleteSavedModel}
          />
        </Suspense>
      )}
    </div>
  );
}
