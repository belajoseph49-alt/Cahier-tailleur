import { useState } from 'react';
import { Check, Minus, Plus, Share2, X } from 'lucide-react';

export interface ViewedModel {
  src: string;
  title: string;
  onChoose: () => void;
  onShare?: () => void;
  onKeep?: () => void;
}

const STEP = 0.5;
const MAX_ZOOM = 3;
const BUTTON = 'min-h-[48px] rounded-xl font-bold flex items-center justify-center gap-2';
const ROUND =
  'w-11 h-11 rounded-full border border-[#e9e3d7] dark:border-[#2a3630] flex items-center justify-center disabled:opacity-40';

/** A model on the full screen, to enlarge and show to the client before choosing it. */
export function ModelViewer({ model, onClose }: { model: ViewedModel; onClose: () => void }) {
  const [zoom, setZoom] = useState(1);

  return (
    <div className="fixed inset-0 z-[70] bg-black/80 flex items-center justify-center p-3" role="dialog" aria-modal="true" aria-label={model.title}>
      <div className="w-full max-w-md max-h-[95vh] overflow-y-auto flex flex-col gap-2 rounded-2xl bg-white dark:bg-[#141b18] text-[#17221e] dark:text-[#f1f4f2] p-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold truncate">{model.title}</h3>
          <button type="button" onClick={onClose} aria-label="Fermer" className="w-11 h-11 flex items-center justify-center shrink-0">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="h-[55vh] shrink-0 overflow-auto rounded-xl bg-[#eef3ef] dark:bg-[#1b241f]">
          <img src={model.src} alt={model.title} referrerPolicy="no-referrer" className="max-w-none object-contain"
            style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }} />
        </div>
        <div className="flex items-center justify-center gap-4">
          <button type="button" aria-label="Réduire" className={ROUND} disabled={zoom <= 1}
            onClick={() => setZoom((z) => Math.max(1, z - STEP))}>
            <Minus className="w-5 h-5" />
          </button>
          <span className="w-16 text-center text-sm font-bold ltr-num">{Math.round(zoom * 100)} %</span>
          <button type="button" aria-label="Agrandir" className={ROUND} disabled={zoom >= MAX_ZOOM}
            onClick={() => setZoom((z) => Math.min(MAX_ZOOM, z + STEP))}>
            <Plus className="w-5 h-5" />
          </button>
        </div>
        <button type="button" className={`${BUTTON} bg-[#14382c] text-white`} onClick={() => { model.onChoose(); onClose(); }}>
          <Check className="w-5 h-5" /> Choisir ce modèle
        </button>
        <div className="flex gap-2">
          {model.onShare && (
            <button type="button" className={`${BUTTON} flex-1 border border-[#e9e3d7] dark:border-[#2a3630] text-sm`} onClick={model.onShare}>
              <Share2 className="w-4 h-4" /> Montrer au client
            </button>
          )}
          {model.onKeep && (
            <button type="button" className={`${BUTTON} flex-1 border border-[#e9e3d7] dark:border-[#2a3630] text-sm`} onClick={model.onKeep}>
              Garder dans mes modèles
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
