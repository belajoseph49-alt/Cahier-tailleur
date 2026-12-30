import { useState } from 'react';
import { estimateSilhouette, SILHOUETTE_SIZES, type SilhouetteSize } from '../utils/silhouette';

/** Screen "Silhouette estimée": height and size in, rough measurements out. */
export function SilhouetteEstimate() {
  const [open, setOpen] = useState(false);
  const [height, setHeight] = useState('');
  const [size, setSize] = useState<SilhouetteSize>('M');
  const lines = estimateSilhouette(Number(height), size);

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)}
        className="min-h-[48px] rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] text-sm font-bold">
        📐 Estimer sa silhouette
      </button>
    );
  }
  return (
    <section className="rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] p-3 space-y-3">
      <h3 className="text-base font-bold">Silhouette estimée</h3>
      <label className="block text-sm font-semibold">
        Taille de la cliente en cm
        <input inputMode="numeric" value={height} maxLength={3} placeholder="165"
          onChange={(e) => setHeight(e.target.value.replace(/\D/g, ''))}
          className="mt-1 w-full min-h-[44px] rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-transparent px-3" />
      </label>
      <div className="flex gap-2" role="group" aria-label="Gabarit">
        {SILHOUETTE_SIZES.map((s) => (
          <button key={s} type="button" aria-pressed={s === size} onClick={() => setSize(s)}
            className={`flex-1 min-h-[44px] rounded-xl text-sm font-bold border ${s === size ? 'bg-[#14382c] text-white border-[#14382c]' : 'border-[#e9e3d7] dark:border-[#2a3630]'}`}>
            {s}
          </button>
        ))}
      </div>
      {lines ? (
        <ul className="divide-y divide-[#efeae0] dark:divide-[#1e2722] text-sm">
          {lines.map((line) => (
            <li key={line.label} className="py-2 flex justify-between gap-3">
              <span>{line.label}</span>
              <span className="font-bold ltr-num">environ {line.centimetres} cm</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm">Tapez la taille, entre 120 et 220 cm.</p>
      )}
      <p className="text-xs text-[#6c7770]">
        Repère tiré de la taille et du gabarit, pas de la photo. À vérifier au mètre ruban.
      </p>
    </section>
  );
}
