import { useState } from 'react';
import { Camera, Loader2, Shirt, Sparkles, X } from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { compressImageFileToDataUrl } from '../utils/modelBank';
import { t, type Lang } from '../utils/tailor';
import { SilhouetteEstimate } from './SilhouetteEstimate';

interface TryOnModalProps {
  clientName: string;
  lang: Lang;
  onClose: () => void;
}

export function TryOnModal({ clientName, lang, onClose }: TryOnModalProps) {
  const [consent, setConsent] = useState(false);
  const [person, setPerson] = useState('');
  const [garment, setGarment] = useState('');
  const [style, setStyle] = useState('');
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const pick = async (file: File | undefined, set: (value: string) => void) => {
    if (!file) return;
    const dataUrl = await compressImageFileToDataUrl(file, 1024, 0.82);
    if (!dataUrl) {
      setError(t(lang, 'Cette photo est illisible. Prenez-en une autre.'));
      return;
    }
    setError('');
    setResult('');
    set(dataUrl);
  };

  const dress = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await authFetch('/api/try-on', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ consent, person, garment: garment || undefined, style }),
      });
      const payload = (await res.json().catch(() => ({}))) as { image?: string; error?: string };
      if (!res.ok || !payload.image) {
        setError(payload.error || t(lang, 'L’essayage a échoué. Réessayez.'));
        return;
      }
      setResult(payload.image);
    } catch {
      setError(t(lang, 'Pas de connexion. L’essayage a besoin d’Internet.'));
    } finally {
      setBusy(false);
    }
  };

  const photoButton = (label: string, value: string, set: (v: string) => void, camera: boolean) => (
    <label
      className={`flex-1 min-h-[120px] rounded-xl border border-dashed border-[#b9c7bf] dark:border-[#2a3630] flex flex-col items-center justify-center gap-1 overflow-hidden text-sm font-semibold ${consent ? 'cursor-pointer' : 'opacity-40'}`}
    >
      {value ? (
        <img src={value} alt={label} className="w-full h-40 object-contain" />
      ) : (
        <>
          {camera ? <Camera className="w-6 h-6" /> : <Shirt className="w-6 h-6" />}
          <span>{label}</span>
        </>
      )}
      <input
        type="file"
        accept="image/*"
        className="hidden"
        disabled={!consent}
        onChange={(e) => void pick(e.target.files?.[0], set)}
      />
    </label>
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-3" role="dialog" aria-modal="true">
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#141b18] text-[#17221e] dark:text-[#f1f4f2] p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">{t(lang, 'Essayage')} — {clientName}</h2>
          <button type="button" onClick={onClose} aria-label={t(lang, 'Fermer')} className="min-h-[44px] w-11 flex items-center justify-center">
            <X className="w-5 h-5" />
          </button>
        </div>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 w-5 h-5" />
          <span>{t(lang, 'La personne est adulte et d’accord. Sa photo est envoyée à l’intelligence artificielle de Google pour l’habiller.')}</span>
        </label>
        <div className="flex gap-2">
          {photoButton(t(lang, 'Photo de la personne'), person, setPerson, true)}
          {photoButton(t(lang, 'Photo du modèle'), garment, setGarment, false)}
        </div>
        <input
          value={style}
          onChange={(e) => setStyle(e.target.value)}
          maxLength={200}
          placeholder={t(lang, 'Ou écrivez le modèle : boubou bazin bleu…')}
          className="min-h-[44px] rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] bg-transparent px-3"
        />
        <button
          type="button"
          onClick={() => void dress()}
          disabled={busy || !consent || !person || (!garment && !style.trim())}
          className="min-h-[52px] rounded-xl bg-[#14382c] text-white font-bold flex items-center justify-center gap-2 disabled:opacity-40"
        >
          {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
          <span>{busy ? t(lang, 'Un instant…') : t(lang, 'Habiller')}</span>
        </button>
        <SilhouetteEstimate />
        {error && <p role="alert" className="text-sm text-[#b92b27]">{error}</p>}
        {result && (
          <>
            <img src={result} alt={t(lang, 'Essayage')} className="w-full rounded-xl" />
            <p className="text-xs text-[#6c7770]">{t(lang, 'Image créée par une IA : le rendu réel peut différer. Prenez toujours les mesures.')}</p>
            <a href={result} download="essayage.png" className="min-h-[44px] rounded-xl border border-[#e9e3d7] dark:border-[#2a3630] flex items-center justify-center text-sm font-semibold">
              {t(lang, 'Enregistrer l’image')}
            </a>
          </>
        )}
      </div>
    </div>
  );
}
