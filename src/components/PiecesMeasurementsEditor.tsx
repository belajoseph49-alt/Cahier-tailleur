import { useState } from 'react';
import { ChevronDown, ChevronUp, Plus, Ruler, Trash2 } from 'lucide-react';
import {
  MEASUREMENT_GROUPS,
  createDefaultPieceNames,
  t,
  type GarmentPiece,
  type Lang,
} from '../utils/tailor';

interface PiecesMeasurementsEditorProps {
  lang: Lang;
  pieces: GarmentPiece[];
  onChange: (next: GarmentPiece[]) => void;
  defaultExpanded?: boolean;
  /** Optional label prefix for the piece preset section */
  heading?: string;
}

function makePieceId(index: number): string {
  return `p-${Date.now().toString(36)}-${index}-${Math.random().toString(36).slice(2, 5)}`;
}

function countFilled(m: Record<string, string>): number {
  return Object.values(m).filter((v) => String(v ?? '').trim() !== '').length;
}

export function PiecesMeasurementsEditor({
  lang,
  pieces,
  onChange,
  defaultExpanded = true,
  heading,
}: PiecesMeasurementsEditorProps) {
  const safePieces = pieces.length > 0 ? pieces : [{ id: 'p-1', name: 'Pièce unique', qty: 1, m: {} }];
  const [openIds, setOpenIds] = useState<Set<string>>(() =>
    defaultExpanded ? new Set(safePieces.map((p) => p.id)) : new Set(),
  );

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
        name: lang === 'en' ? `Piece ${safePieces.length + 1}` : lang === 'ar' ? `قطعة ${safePieces.length + 1}` : `Pièce ${safePieces.length + 1}`,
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

  const updateMeasurement = (id: string, key: string, value: string) => {
    onChange(
      safePieces.map((p) =>
        p.id === id ? { ...p, m: { ...p.m, [key]: value } } : p,
      ),
    );
  };

  const presetLabel = (n: number) => {
    if (lang === 'en') return n === 1 ? '1 piece' : `${n} pieces`;
    if (lang === 'ar') return n === 1 ? 'قطعة واحدة' : `${n} قطع`;
    return n === 1 ? '1 pièce' : `${n} pièces`;
  };

  const isMultiPiece = safePieces.length > 1;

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
            <span>{lang === 'en' ? 'Add piece' : lang === 'ar' ? 'إضافة قطعة' : 'Ajouter une pièce'}</span>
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
                className={`min-h-[42px] px-2 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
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
          const filledCount = countFilled(piece.m);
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
                    <span>{t(lang, 'Mesures')} (cm)</span>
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
                        const v = Math.max(1, Math.min(10000, Math.round(Number(e.target.value) || 1)));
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
                    <span className="font-mono-num text-[#4b677d] dark:text-[#9dbdd2]">{filledCount}</span>
                  )}
                  <span>{isOpen ? t(lang, 'Moins') : t(lang, 'Mesures')}</span>
                  {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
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
                <div className="px-3 pb-3.5 sm:px-3.5 space-y-4 border-t border-[#e5eff6] dark:border-[#1f3c50] pt-3">
                  {Object.entries(MEASUREMENT_GROUPS).map(([groupTitle, keys]) => (
                    <fieldset
                      key={groupTitle}
                      className="grid grid-cols-2 sm:grid-cols-3 gap-2.5"
                    >
                      <legend className="text-xs font-semibold text-[#4b677d] dark:text-[#9dbdd2] pb-1.5 w-full">
                        {t(lang, groupTitle)} (cm)
                      </legend>
                      {keys.map((key) => (
                        <label key={key} className="block space-y-1">
                          <span className="block text-xs text-[#4b677d] dark:text-[#9dbdd2] leading-tight">
                            {t(lang, key)}
                          </span>
                          <input
                            inputMode="decimal"
                            value={piece.m[key] ?? ''}
                            onChange={(e) => updateMeasurement(piece.id, key, e.target.value)}
                            className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-[#c9dceb] dark:border-[#2e526b] bg-white dark:bg-[#132b3b] text-sm font-mono-num text-[#0f2d42] dark:text-[#e6f4fc] focus:outline-none focus:ring-2 focus:ring-[#0b6fa8]"
                          />
                        </label>
                      ))}
                    </fieldset>
                  ))}

                  {isMultiPiece && (
                    <label className="block space-y-1">
                      <span className="block text-xs font-medium text-[#4b677d] dark:text-[#9dbdd2]">
                        {lang === 'en' ? 'Piece note (cut, collar, embroidery…)' : lang === 'ar' ? 'ملاحظة القطعة' : 'Note pour cette pièce (col, coupe, broderie…)'}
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
