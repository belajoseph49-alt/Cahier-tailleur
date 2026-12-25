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
import { ts, tsf, type ScreenKey } from '../utils/i18nScreens';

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
    pieces.length > 0 ? pieces : [{ id: 'p-1', name: createDefaultPieceNames(1, lang)[0], qty: 1, m: {} }];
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
        name: tsf(lang, 'pieceNumber', { n: safePieces.length + 1 }),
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

  const presetLabel = (n: number) =>
    n === 1 ? ts(lang, 'onePiece') : tsf(lang, 'nPieces', { n });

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
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold text-[#101613] dark:text-[#f1f4f2] flex items-center gap-1.5">
            <Ruler className="w-4 h-4 text-[#8c641c] dark:text-[#d8b268]" />
            <span>
              {heading || ts(lang, 'piecesMeasuresHeading')}
            </span>
          </span>
          <button
            type="button"
            onClick={handleAddPiece}
            className="min-h-[36px] px-3 py-1 rounded-lg border border-[#e3d4b5] dark:border-[#4b3e24] bg-[#f7f1e3] dark:bg-[#262116] text-xs font-semibold text-[#8c641c] dark:text-[#d8b268] hover:bg-[#f3ebda] dark:hover:bg-[#362d1b] flex items-center gap-1 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{ts(lang, 'addPieceBtn')}</span>
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#e8ede9] dark:bg-[#1b241f] border border-[#dfe5e0] dark:border-[#232d28]">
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
                    ? 'bg-white dark:bg-[#131916] text-[#101613] dark:text-[#f1f4f2] shadow-xs'
                    : 'text-[#5b665f] dark:text-[#a9b5ae] hover:text-[#101613] dark:hover:text-[#f1f4f2]'
                }`}
              >
                {presetLabel(count)}
              </button>
            );
          })}
        </div>

        {isMultiPiece && (
          <p className="text-xs text-[#5b665f] dark:text-[#a9b5ae]">
            {tsf(lang, 'multiPieceInfo', { count: safePieces.length })}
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
                  ? 'border-[#e3d4b5] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310]'
                  : 'border-[#dfe5e0] dark:border-[#232d28] bg-[#f4f6f4]/70 dark:bg-[#0d1310]'
              }`}
            >
              <div className="p-3 sm:p-3.5 flex flex-wrap items-center gap-2">
                {isMultiPiece && (
                  <span className="w-7 h-7 rounded-lg bg-[#f7f1e3] dark:bg-[#262116] border border-[#e3d4b5] dark:border-[#4b3e24] text-[#8c641c] dark:text-[#d8b268] text-xs font-bold font-mono-num flex items-center justify-center shrink-0">
                    {index + 1}
                  </span>
                )}

                {isMultiPiece ? (
                  <input
                    type="text"
                    value={piece.name}
                    onChange={(e) => updatePiece(piece.id, { name: e.target.value })}
                    placeholder={tsf(lang, 'pieceNumber', { n: index + 1 })}
                    aria-label={tsf(lang, 'pieceNumber', { n: index + 1 })}
                    className="flex-1 min-w-[140px] min-h-[40px] px-3 py-1.5 rounded-lg border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-sm font-semibold text-[#101613] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#a87e34] dark:focus:ring-[#d8b268]"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => toggleOpen(piece.id)}
                    className="flex-1 min-w-0 text-start text-sm font-semibold text-[#8c641c] dark:text-[#d8b268] flex items-center gap-2 min-h-[40px]"
                  >
                    <span>
                      {t(lang, 'Mesures')} ({unit})
                    </span>
                    {filledCount > 0 && (
                      <span className="text-xs font-mono-num text-[#6c7770] dark:text-[#89988f]">
                        · {filledCount}
                      </span>
                    )}
                  </button>
                )}

                {isMultiPiece && (
                  <label className="flex items-center gap-1.5 text-xs text-[#5b665f] dark:text-[#a9b5ae] shrink-0">
                    <span>{ts(lang, 'qtyShort')}</span>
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
                      className="w-16 min-h-[40px] px-2 py-1 rounded-lg border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-sm font-mono-num text-center text-[#101613] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#a87e34] dark:focus:ring-[#d8b268]"
                    />
                  </label>
                )}

                <button
                  type="button"
                  onClick={() => toggleOpen(piece.id)}
                  aria-expanded={isOpen}
                  className="min-h-[40px] px-2.5 rounded-lg border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] text-xs font-semibold text-[#8c641c] dark:text-[#d8b268] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] flex items-center gap-1 whitespace-nowrap"
                >
                  {isMultiPiece && filledCount > 0 && (
                    <span className="font-mono-num text-[#6c7770] dark:text-[#89988f]">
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
                    aria-label={`${ts(lang, 'delete')} ${piece.name}`}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#b92b27] dark:text-[#f27c75] hover:bg-[#fdf2f2] dark:hover:bg-[#2d1616]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {isOpen && (
                <div className="px-3 pb-4 sm:px-4 space-y-4 border-t border-[#e8ede9] dark:border-[#1e2722] pt-3">
                  {/* Professional Tailor Toolbar: Garment filter + cm/po toggle + Copy sheet */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#e8ede9] dark:border-[#1e2722]">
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
                                ? 'bg-[#0f5c46] text-white dark:bg-[#d8b268] dark:text-[#0b0f0d]'
                                : 'border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] text-[#4e5953] dark:text-[#a9b5ae] hover:bg-[#ebefec] dark:hover:bg-[#1e2722]'
                            }`}
                          >
                            {ts(lang, `preset_${preset.id}` as ScreenKey)}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <div
                        role="group"
                        aria-label={ts(lang, 'measureUnitAria')}
                        className="inline-flex rounded-lg border border-[#dfe5e0] dark:border-[#2a3630] overflow-hidden text-xs font-semibold"
                      >
                        <button
                          type="button"
                          onClick={() => setPieceUnit(piece.id, 'cm')}
                          className={`px-2.5 py-1 transition-colors ${
                            unit === 'cm'
                              ? 'bg-[#0f5c46] text-white dark:bg-[#d8b268] dark:text-[#0b0f0d]'
                              : 'bg-white dark:bg-[#131916] text-[#5b665f] dark:text-[#a9b5ae]'
                          }`}
                        >
                          cm
                        </button>
                        <button
                          type="button"
                          onClick={() => setPieceUnit(piece.id, 'po')}
                          className={`px-2.5 py-1 transition-colors ${
                            unit === 'po'
                              ? 'bg-[#0f5c46] text-white dark:bg-[#d8b268] dark:text-[#0b0f0d]'
                              : 'bg-white dark:bg-[#131916] text-[#5b665f] dark:text-[#a9b5ae]'
                          }`}
                        >
                          po
                        </button>
                      </div>

                      {filledCount > 0 && (
                        <button
                          type="button"
                          onClick={() => void handleCopyPieceMeasurements(piece)}
                          title={ts(lang, 'copyMeasuresTitle')}
                          className="min-h-[30px] px-2.5 py-1 rounded-lg border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae] hover:bg-[#ebefec] dark:hover:bg-[#1e2722] flex items-center gap-1"
                        >
                          {copiedPieceId === piece.id ? (
                            <Check className="w-3.5 h-3.5 text-[#0f5c46] dark:text-[#36c18b]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span className="hidden sm:inline">
                            {copiedPieceId === piece.id ? ts(lang, 'copied') : ts(lang, 'copy')}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Helper hint for commas & compound measurements */}
                  <p className="text-[11px] text-[#6c7770] dark:text-[#89988f]">
                    {ts(lang, 'measureHintText')}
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
                        <legend className="text-xs font-semibold uppercase tracking-[0.06em] text-[#8c641c] dark:text-[#d8b268] pb-1.5 w-full">
                          {t(lang, groupTitle)} ({unit})
                        </legend>
                        {visibleKeys.map((key) => {
                          const currentVal = piece.m[key] ?? '';
                          const hasHalf = currentVal.trim().endsWith(',5');
                          return (
                            <div key={key} className="space-y-1">
                              <label
                                htmlFor={`m-${piece.id}-${key}`}
                                className="block text-xs text-[#4e5953] dark:text-[#a9b5ae] leading-tight truncate"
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
                                  placeholder={ts(lang, 'measureExPh')}
                                  value={currentVal}
                                  onChange={(e) =>
                                    updateMeasurement(piece.id, key, e.target.value)
                                  }
                                  onBlur={() => normalizeMeasurementField(piece.id, key)}
                                  className="w-full min-h-[40px] ps-2.5 pe-9 py-1.5 rounded-lg border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-sm font-mono-num text-[#101613] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#a87e34] dark:focus:ring-[#d8b268]"
                                />
                                <button
                                  type="button"
                                  tabIndex={-1}
                                  onClick={() => handleToggleHalf(piece.id, key)}
                                  title={ts(lang, 'toggleHalfTitle')}
                                  aria-label={`${ts(lang, 'toggleHalfTitle')} — ${t(lang, key)}`}
                                  className={`absolute end-1 px-1.5 py-1 rounded text-[11px] font-mono-num font-bold transition-colors ${
                                    hasHalf
                                      ? 'bg-[#a87e34] text-white dark:bg-[#d8b268] dark:text-[#0b0f0d]'
                                      : 'text-[#6c7770] dark:text-[#89988f] hover:bg-[#ebefec] dark:hover:bg-[#1e2722]'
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

                  {/* Custom tailor measurements */}
                  <div className="pt-2.5 border-t border-[#e8ede9] dark:border-[#1e2722] space-y-2.5">
                    <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#8c641c] dark:text-[#d8b268]">
                      {tsf(lang, 'customMeasuresTitle', { unit })}
                    </p>

                    {customEntries.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {customEntries.map(([cKey, cVal]) => (
                          <div
                            key={cKey}
                            className="flex items-center gap-1.5 rounded-lg border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] px-2.5 py-1.5"
                          >
                            <span className="text-xs font-semibold text-[#101613] dark:text-[#f1f4f2] truncate flex-1">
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
                              className="w-20 min-h-[32px] px-2 py-1 rounded border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f4f6f4] dark:bg-[#0d1310] text-xs font-mono-num text-center text-[#101613] dark:text-[#f1f4f2]"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveCustomMeasurement(piece.id, cKey)}
                              aria-label={`${ts(lang, 'delete')} ${cKey}`}
                              className="w-7 h-7 rounded flex items-center justify-center text-[#b92b27] dark:text-[#f27c75] hover:bg-[#fdf2f2] dark:hover:bg-[#2d1616]"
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
                        placeholder={ts(lang, 'customMeasureNamePh')}
                        className="flex-1 min-w-[150px] min-h-[38px] px-3 py-1.5 rounded-lg border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-xs text-[#101613] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#a87e34] dark:focus:ring-[#d8b268]"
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
                        placeholder={tsf(lang, 'customMeasureValPh', { unit })}
                        className="w-28 min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-xs font-mono-num text-[#101613] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#a87e34] dark:focus:ring-[#d8b268]"
                      />
                      <button
                        type="button"
                        disabled={!customDraft.label.trim() || !customDraft.value.trim()}
                        onClick={() => handleAddCustomMeasurement(piece.id)}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#e3d4b5] dark:border-[#4b3e24] bg-[#f7f1e3] dark:bg-[#262116] text-xs font-semibold text-[#8c641c] dark:text-[#d8b268] hover:bg-[#f3ebda] dark:hover:bg-[#362d1b] disabled:opacity-45 flex items-center gap-1 whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{ts(lang, 'add')}</span>
                      </button>
                    </div>
                  </div>

                  {isMultiPiece && (
                    <label className="block space-y-1">
                      <span className="block text-xs font-medium text-[#5b665f] dark:text-[#a9b5ae]">
                        {ts(lang, 'pieceNoteLabel')}
                      </span>
                      <input
                        type="text"
                        value={piece.note ?? ''}
                        onChange={(e) => updatePiece(piece.id, { note: e.target.value })}
                        className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-sm text-[#101613] dark:text-[#f1f4f2] focus:outline-none focus:ring-2 focus:ring-[#a87e34] dark:focus:ring-[#d8b268]"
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
