import { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy, Plus, Ruler, Trash2 } from 'lucide-react';
import {
  ALL_MEASUREMENTS,
  MEASUREMENT_GROUPS,
  createDefaultPieceNames,
  formatMeasurementsText,
  t,
  type GarmentPiece,
  type Lang,
} from '../utils/tailor';
import {
  GARMENT_MEASUREMENT_PRESETS,
  MEASUREMENT_UNIT_KEY,
  countRealMeasurements,
  getCustomMeasurementEntries,
  getMeasurementUnit,
  normalizeMeasurementValue,
  sanitizeMeasurementTyping,
  toggleHalfMeasurement,
  type MeasurementPresetId,
  type MeasurementUnit,
} from '../utils/measurements';

interface PiecesMeasurementsEditorProps {
  lang: Lang;
  pieces: GarmentPiece[];
  onChange: (next: GarmentPiece[]) => void;
  defaultExpanded?: boolean;
  /** Optional label prefix for the piece preset section */
  heading?: string;
}

const STANDARD_KEY_SET = new Set(ALL_MEASUREMENTS);

function makePieceId(index: number): string {
  return `p-${Date.now().toString(36)}-${index}-${Math.random().toString(36).slice(2, 5)}`;
}

export function PiecesMeasurementsEditor({
  lang,
  pieces,
  onChange,
  defaultExpanded = true,
  heading,
}: PiecesMeasurementsEditorProps) {
  const safePieces =
    pieces.length > 0 ? pieces : [{ id: 'p-1', name: 'Pièce unique', qty: 1, m: {} }];
  const [openIds, setOpenIds] = useState<Set<string>>(() =>
    defaultExpanded ? new Set(safePieces.map((p) => p.id)) : new Set(),
  );
  const [presetByPiece, setPresetByPiece] = useState<Record<string, MeasurementPresetId>>({});
  const [customDraftByPiece, setCustomDraftByPiece] = useState<
    Record<string, { label: string; value: string }>
  >({});
  const [copiedPieceId, setCopiedPieceId] = useState<string | null>(null);

  const toggleOpen = (id: string) => {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const applyPresetCount = (count: number) => {
    const names = createDefaultPieceNames(count, lang);
    const next: GarmentPiece[] = names.map((name, idx) => {
      const existing = safePieces[idx];
      if (existing) {
        return {
          ...existing,
          name:
            idx === 0 && count === 1
              ? names[0]
              : safePieces.length === 1 && count > 1
                ? name
                : existing.name || name,
        };
      }
      return {
        id: makePieceId(idx),
        name,
        qty: 1,
        m: {},
      };
    });
    onChange(next);
    setOpenIds(new Set(next.map((p) => p.id)));
  };

  const handleAddPiece = () => {
    const newId = makePieceId(safePieces.length);
    const next: GarmentPiece[] = [
      ...safePieces,
      {
        id: newId,
        name:
          lang === 'en'
            ? `Piece ${safePieces.length + 1}`
            : lang === 'ar'
              ? `قطعة ${safePieces.length + 1}`
              : `Pièce ${safePieces.length + 1}`,
        qty: 1,
        m: {},
      },
    ];
    onChange(next);
    setOpenIds((prev) => new Set(prev).add(newId));
  };

  const handleRemovePiece = (id: string) => {
    if (safePieces.length <= 1) return;
    onChange(safePieces.filter((p) => p.id !== id));
  };

  const updatePiece = (id: string, patch: Partial<GarmentPiece>) => {
    onChange(safePieces.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const updateMeasurement = (id: string, key: string, rawValue: string) => {
    const cleaned = sanitizeMeasurementTyping(rawValue);
    onChange(
      safePieces.map((p) =>
        p.id === id ? { ...p, m: { ...p.m, [key]: cleaned } } : p,
      ),
    );
  };

  const normalizeMeasurementField = (id: string, key: string) => {
    onChange(
      safePieces.map((p) => {
        if (p.id !== id) return p;
        const normalized = normalizeMeasurementValue(p.m[key] ?? '');
        return { ...p, m: { ...p.m, [key]: normalized } };
      }),
    );
  };

  const handleToggleHalf = (id: string, key: string) => {
    onChange(
      safePieces.map((p) => {
        if (p.id !== id) return p;
        return {
          ...p,
          m: { ...p.m, [key]: toggleHalfMeasurement(p.m[key] ?? '') },
        };
      }),
    );
  };

  const setPieceUnit = (id: string, unit: MeasurementUnit) => {
    onChange(
      safePieces.map((p) =>
        p.id === id ? { ...p, m: { ...p.m, [MEASUREMENT_UNIT_KEY]: unit } } : p,
      ),
    );
  };

  const handleAddCustomMeasurement = (pieceId: string) => {
    const draft = customDraftByPiece[pieceId] ?? { label: '', value: '' };
    const cleanLabel = draft.label.trim().slice(0, 40);
    const cleanValue = normalizeMeasurementValue(draft.value);
    if (!cleanLabel || !cleanValue || cleanLabel.startsWith('_')) return;
    onChange(
      safePieces.map((p) =>
        p.id === pieceId ? { ...p, m: { ...p.m, [cleanLabel]: cleanValue } } : p,
      ),
    );
    setCustomDraftByPiece((prev) => ({
      ...prev,
      [pieceId]: { label: '', value: '' },
    }));
  };

  const handleRemoveCustomMeasurement = (pieceId: string, key: string) => {
    onChange(
      safePieces.map((p) => {
        if (p.id !== pieceId) return p;
        const nextM = { ...p.m };
        delete nextM[key];
        return { ...p, m: nextM };
      }),
    );
  };

  const handleCopyPieceMeasurements = async (piece: GarmentPiece) => {
    const text = formatMeasurementsText(lang, piece.m, piece.note ?? '');
    if (!text) return;
    const header = safePieces.length > 1 ? `${piece.name}\n` : '';
    try {
      await navigator.clipboard.writeText(`${header}${text}`);
      setCopiedPieceId(piece.id);
      window.setTimeout(() => setCopiedPieceId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const presetLabel = (n: number) => {
    if (lang === 'en') return n === 1 ? '1 piece' : `${n} pieces`;
    if (lang === 'ar') return n === 1 ? 'قطعة واحدة' : `${n} قطع`;
    return n === 1 ? '1 pièce' : `${n} pièces`;
  };

  const isMultiPiece = safePieces.length > 1;
  const presetKeyMap = useMemo(() => {
    const map: Record<MeasurementPresetId, Set<string> | null> = {
      all: null,
      haut: null,
      robe: null,
      bas: null,
    };
    for (const p of GARMENT_MEASUREMENT_PRESETS) {
      map[p.id] = p.keys ? new Set(p.keys) : null;
    }
    return map;
  }, []);

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold text-[#0f2d42] dark:text-[#e6f4fc] flex items-center gap-1.5">
            <Ruler className="w-4 h-4 text-[#0b6fa8] dark:text-[#7cc9f2]" />
            <span>
              {heading ||
                (lang === 'en'
                  ? 'Number of pieces & measurements'
                  : lang === 'ar'
                    ? 'عدد القطع والقياسات'
                    : 'Nombre de pièces et mesures')}
            </span>
          </span>
          <button
            type="button"
            onClick={handleAddPiece}
            className="min-h-[36px] px-3 py-1 rounded-lg border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#0e2230] text-xs font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#eef7fd] dark:hover:bg-[#1c394d] flex items-center gap-1 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>
              {lang === 'en' ? 'Add piece' : lang === 'ar' ? 'إضافة قطعة' : 'Ajouter une pièce'}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-[#e7f0f6] dark:bg-[#102433]">
          {[1, 2, 3, 4].map((count) => {
            const active =
              count === 4 ? safePieces.length >= 4 : safePieces.length === count;
            return (
              <button
                key={count}
                type="button"
                onClick={() => applyPresetCount(count)}
                className={`min-h-[40px] px-2 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white dark:bg-[#1c394d] text-[#0f2d42] dark:text-[#e6f4fc] shadow-xs'
                    : 'text-[#4b677d] dark:text-[#9dbdd2] hover:text-[#0f2d42] dark:hover:text-[#e6f4fc]'
                }`}
              >
                {presetLabel(count)}
              </button>
            );
          })}
        </div>

        {isMultiPiece && (
          <p className="text-xs text-[#4b677d] dark:text-[#9dbdd2]">
            {lang === 'en'
              ? `Each of the ${safePieces.length} pieces keeps its own separate measurements.`
              : lang === 'ar'
                ? `لكل قطعة من القطع الـ ${safePieces.length} قياسات منفصلة خاصة بها.`
                : `Chaque pièce de l’ensemble (${safePieces.length} pièces) a ses propres mesures bien séparées.`}
          </p>
        )}
      </div>

      <div className="space-y-3">
        {safePieces.map((piece, index) => {
          const isOpen = openIds.has(piece.id);
          const filledCount = countRealMeasurements(piece.m);
          const unit = getMeasurementUnit(piece.m);
          const activePreset = presetByPiece[piece.id] ?? 'all';
          const allowedSet = presetKeyMap[activePreset];
          const customEntries = getCustomMeasurementEntries(piece.m, STANDARD_KEY_SET);
          const customDraft = customDraftByPiece[piece.id] ?? { label: '', value: '' };

          return (
            <div
              key={piece.id}
              className={`rounded-xl border transition-colors ${
                isMultiPiece
                  ? 'border-[#c9dceb] dark:border-[#2c4f67] bg-[#f8fbfd] dark:bg-[#0e2230]'
                  : 'border-[#dce8f1] dark:border-[#24445a] bg-white dark:bg-[#0e2230]'
              }`}
            >
              <div className="p-3 sm:p-3.5 flex flex-wrap items-center gap-2">
                {isMultiPiece && (
                  <span className="w-7 h-7 rounded-lg bg-[#e6f2fa] dark:bg-[#1c3d54] text-[#0b6fa8] dark:text-[#7cc9f2] text-xs font-bold font-mono-num flex items-center justify-center shrink-0">
                    {index + 1}
                  </span>
                )}

                {isMultiPiece ? (
                  <input
                    type="text"
                    value={piece.name}
                    onChange={(e) => updatePiece(piece.id, { name: e.target.value })}
                    placeholder={`Pièce ${index + 1}`}
                    aria-label={`Nom de la pièce ${index + 1}`}
                    className="flex-1 min-w-[140px] min-h-[40px] px-3 py-1.5 rounded-lg border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-sm font-semibold text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => toggleOpen(piece.id)}
                    className="flex-1 min-w-0 text-start text-sm font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] flex items-center gap-2 min-h-[40px]"
                  >
                    <span>
                      {t(lang, 'Mesures')} ({unit})
                    </span>
                    {filledCount > 0 && (
                      <span className="text-xs font-mono-num text-[#4b677d] dark:text-[#9dbdd2]">
                        · {filledCount}
                      </span>
                    )}
                  </button>
                )}

                {isMultiPiece && (
                  <label className="flex items-center gap-1.5 text-xs text-[#4b677d] dark:text-[#9dbdd2] shrink-0">
                    <span>{lang === 'en' ? 'Qty' : lang === 'ar' ? 'الكمية' : 'Qté'}</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="1"
                      max="10000"
                      value={piece.qty || 1}
                      onChange={(e) => {
                        const v = Math.max(
                          1,
                          Math.min(10000, Math.round(Number(e.target.value) || 1)),
                        );
                        updatePiece(piece.id, { qty: v });
                      }}
                      className="w-16 min-h-[40px] px-2 py-1 rounded-lg border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-sm font-mono-num text-center text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
                    />
                  </label>
                )}

                <button
                  type="button"
                  onClick={() => toggleOpen(piece.id)}
                  aria-expanded={isOpen}
                  className="min-h-[40px] px-2.5 rounded-lg border border-[#d9e6f0] dark:border-[#2a4a60] bg-white dark:bg-[#132b3b] text-xs font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#eef7fd] dark:hover:bg-[#1c394d] flex items-center gap-1 whitespace-nowrap"
                >
                  {isMultiPiece && filledCount > 0 && (
                    <span className="font-mono-num text-[#4b677d] dark:text-[#9dbdd2]">
                      {filledCount}
                    </span>
                  )}
                  <span>{isOpen ? t(lang, 'Moins') : t(lang, 'Mesures')}</span>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>

                {isMultiPiece && (
                  <button
                    type="button"
                    onClick={() => handleRemovePiece(piece.id)}
                    aria-label={`Supprimer ${piece.name}`}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#b42318] dark:text-[#ff9d9d] hover:bg-[#fef3f2] dark:hover:bg-[#3a1a1a]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {isOpen && (
                <div className="px-3 pb-4 sm:px-4 space-y-4 border-t border-[#e5eff6] dark:border-[#1f3c50] pt-3">
                  {/* Professional Tailor Toolbar: Garment filter + cm/po toggle + Copy sheet */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#eaf2f8] dark:border-[#1c384b]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {GARMENT_MEASUREMENT_PRESETS.map((preset) => {
                        const isSelected = activePreset === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() =>
                              setPresetByPiece((prev) => ({
                                ...prev,
                                [piece.id]: preset.id,
                              }))
                            }
                            className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                              isSelected
                                ? 'bg-[#0b6fa8] text-white dark:bg-[#7cc9f2] dark:text-[#08202f]'
                                : 'border border-[#d4e3ee] dark:border-[#2a4a60] text-[#4b677d] dark:text-[#9dbdd2] hover:bg-[#eef5fa] dark:hover:bg-[#19364a]'
                            }`}
                          >
                            {lang === 'en' ? preset.labelEn : preset.labelFr}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <div
                        role="group"
                        aria-label="Unité de mesure"
                        className="inline-flex rounded-lg border border-[#c9dceb] dark:border-[#2e526b] overflow-hidden text-xs font-semibold"
                      >
                        <button
                          type="button"
                          onClick={() => setPieceUnit(piece.id, 'cm')}
                          className={`px-2.5 py-1 transition-colors ${
                            unit === 'cm'
                              ? 'bg-[#0b6fa8] text-white dark:bg-[#7cc9f2] dark:text-[#08202f]'
                              : 'bg-white dark:bg-[#132b3b] text-[#4b677d] dark:text-[#9dbdd2]'
                          }`}
                        >
                          cm
                        </button>
                        <button
                          type="button"
                          onClick={() => setPieceUnit(piece.id, 'po')}
                          className={`px-2.5 py-1 transition-colors ${
                            unit === 'po'
                              ? 'bg-[#0b6fa8] text-white dark:bg-[#7cc9f2] dark:text-[#08202f]'
                              : 'bg-white dark:bg-[#132b3b] text-[#4b677d] dark:text-[#9dbdd2]'
                          }`}
                        >
                          po
                        </button>
                      </div>

                      {filledCount > 0 && (
                        <button
                          type="button"
                          onClick={() => void handleCopyPieceMeasurements(piece)}
                          title="Copier les mesures"
                          className="min-h-[30px] px-2.5 py-1 rounded-lg border border-[#d4e3ee] dark:border-[#2a4a60] text-xs font-semibold text-[#355269] dark:text-[#b6d0e2] hover:bg-[#eef5fa] dark:hover:bg-[#19364a] flex items-center gap-1"
                        >
                          {copiedPieceId === piece.id ? (
                            <Check className="w-3.5 h-3.5 text-[#067647] dark:text-[#6ce9a6]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span className="hidden sm:inline">
                            {copiedPieceId === piece.id ? 'Copié' : 'Copier'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Helper hint for commas & compound measurements */}
                  <p className="text-[11px] text-[#5e7a8f] dark:text-[#8db2c9]">
                    Virgules acceptées (ex. <span className="font-mono-num font-semibold">42,5</span> ou{' '}
                    <span className="font-mono-num font-semibold">42.5</span>), demi-mesure rapide{' '}
                    <span className="font-mono-num font-semibold">,5</span> et mesures doubles (ex.{' '}
                    <span className="font-mono-num font-semibold">22/18</span>).
                  </p>

                  {Object.entries(MEASUREMENT_GROUPS).map(([groupTitle, keys]) => {
                    const visibleKeys = allowedSet
                      ? keys.filter(
                          (k) => allowedSet.has(k) || Boolean(String(piece.m[k] ?? '').trim()),
                        )
                      : keys;
                    if (visibleKeys.length === 0) return null;

                    return (
                      <fieldset
                        key={groupTitle}
                        className="grid grid-cols-2 sm:grid-cols-3 gap-2.5"
                      >
                        <legend className="text-xs font-bold text-[#355269] dark:text-[#b6d0e2] pb-1.5 w-full">
                          {t(lang, groupTitle)} ({unit})
                        </legend>
                        {visibleKeys.map((key) => {
                          const currentVal = piece.m[key] ?? '';
                          const hasHalf = currentVal.trim().endsWith(',5');
                          return (
                            <div key={key} className="space-y-1">
                              <label
                                htmlFor={`m-${piece.id}-${key}`}
                                className="block text-xs text-[#4b677d] dark:text-[#9dbdd2] leading-tight truncate"
                                title={t(lang, key)}
                              >
                                {t(lang, key)}
                              </label>
                              <div className="relative flex items-center">
                                <input
                                  id={`m-${piece.id}-${key}`}
                                  type="text"
                                  inputMode="decimal"
                                  autoComplete="off"
                                  placeholder="ex. 42,5"
                                  value={currentVal}
                                  onChange={(e) =>
                                    updateMeasurement(piece.id, key, e.target.value)
                                  }
                                  onBlur={() => normalizeMeasurementField(piece.id, key)}
                                  className="w-full min-h-[40px] ps-2.5 pe-9 py-1.5 rounded-lg border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-sm font-mono-num text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
                                />
                                <button
                                  type="button"
                                  tabIndex={-1}
                                  onClick={() => handleToggleHalf(piece.id, key)}
                                  title="Ajouter ou retirer ,5"
                                  aria-label={`Ajouter virgule 5 à ${t(lang, key)}`}
                                  className={`absolute end-1 px-1.5 py-1 rounded text-[11px] font-mono-num font-bold transition-colors ${
                                    hasHalf
                                      ? 'bg-[#0b6fa8] text-white dark:bg-[#7cc9f2] dark:text-[#08202f]'
                                      : 'text-[#5e7a8f] dark:text-[#8db2c9] hover:bg-[#e8f2f9] dark:hover:bg-[#1d3b4f]'
                                  }`}
                                >
                                  ,5
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </fieldset>
                    );
                  })}

                  {/* Custom tailor measurements (e.g. Fente, Décolleté, Col...) */}
                  <div className="pt-2 border-t border-[#eaf2f8] dark:border-[#1c384b] space-y-2.5">
                    <p className="text-xs font-bold text-[#355269] dark:text-[#b6d0e2]">
                      Mesures personnalisées ({unit})
                    </p>

                    {customEntries.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {customEntries.map(([cKey, cVal]) => (
                          <div
                            key={cKey}
                            className="flex items-center gap-1.5 rounded-lg border border-[#d4e3ee] dark:border-[#2a4a60] bg-[#f7fafd] dark:bg-[#0b1b26] px-2.5 py-1.5"
                          >
                            <span className="text-xs font-semibold text-[#0f2d42] dark:text-[#e6f4fc] truncate flex-1">
                              {cKey}
                            </span>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={cVal}
                              onChange={(e) =>
                                updateMeasurement(piece.id, cKey, e.target.value)
                              }
                              onBlur={() => normalizeMeasurementField(piece.id, cKey)}
                              className="w-20 min-h-[32px] px-2 py-1 rounded border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-xs font-mono-num text-center"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveCustomMeasurement(piece.id, cKey)}
                              aria-label={`Supprimer ${cKey}`}
                              className="w-7 h-7 rounded flex items-center justify-center text-[#b42318] dark:text-[#ffb4ab] hover:bg-[#fef3f2] dark:hover:bg-[#3a1a1a]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={customDraft.label}
                        onChange={(e) =>
                          setCustomDraftByPiece((prev) => ({
                            ...prev,
                            [piece.id]: { ...customDraft, label: e.target.value },
                          }))
                        }
                        placeholder="Nom (ex. Fente, Col, Décolleté)"
                        className="flex-1 min-w-[150px] min-h-[38px] px-3 py-1.5 rounded-lg border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-xs"
                      />
                      <input
                        type="text"
                        inputMode="decimal"
                        value={customDraft.value}
                        onChange={(e) =>
                          setCustomDraftByPiece((prev) => ({
                            ...prev,
                            [piece.id]: {
                              ...customDraft,
                              value: sanitizeMeasurementTyping(e.target.value),
                            },
                          }))
                        }
                        placeholder={`Valeur (${unit})`}
                        className="w-28 min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-xs font-mono-num"
                      />
                      <button
                        type="button"
                        disabled={!customDraft.label.trim() || !customDraft.value.trim()}
                        onClick={() => handleAddCustomMeasurement(piece.id)}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#0b6fa8] dark:border-[#7cc9f2] text-xs font-semibold text-[#0b6fa8] dark:text-[#7cc9f2] hover:bg-[#eef7fd] dark:hover:bg-[#19364a] disabled:opacity-45 flex items-center gap-1 whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Ajouter</span>
                      </button>
                    </div>
                  </div>

                  {isMultiPiece && (
                    <label className="block space-y-1">
                      <span className="block text-xs font-medium text-[#4b677d] dark:text-[#9dbdd2]">
                        {lang === 'en'
                          ? 'Piece note (cut, collar, embroidery…)'
                          : lang === 'ar'
                            ? 'ملاحظة القطعة'
                            : 'Note pour cette pièce (col, coupe, broderie…)'}
                      </span>
                      <input
                        type="text"
                        value={piece.note ?? ''}
                        onChange={(e) => updatePiece(piece.id, { note: e.target.value })}
                        className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-sm text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
                      />
                    </label>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
