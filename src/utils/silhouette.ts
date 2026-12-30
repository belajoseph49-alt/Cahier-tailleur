/** A first guess from the client's height and size. The tape measure always wins. */
export const SILHOUETTE_SIZES = ['S', 'M', 'L', 'XL', 'XXL'] as const;
export type SilhouetteSize = (typeof SILHOUETTE_SIZES)[number];

interface Girths {
  shoulders: number;
  bust: number;
  waist: number;
  hips: number;
}

const CHART: Record<SilhouetteSize, Girths> = {
  S: { shoulders: 38, bust: 88, waist: 70, hips: 96 },
  M: { shoulders: 39, bust: 92, waist: 74, hips: 100 },
  L: { shoulders: 40, bust: 96, waist: 80, hips: 104 },
  XL: { shoulders: 42, bust: 104, waist: 88, hips: 112 },
  XXL: { shoulders: 44, bust: 112, waist: 96, hips: 120 },
};

const MIN_HEIGHT = 120;
const MAX_HEIGHT = 220;
const DRESS_TO_HEIGHT = 0.85;

export interface SilhouetteLine {
  label: string;
  centimetres: number;
}

export function estimateSilhouette(heightCm: number, size: SilhouetteSize): SilhouetteLine[] | null {
  if (!Number.isFinite(heightCm) || heightCm < MIN_HEIGHT || heightCm > MAX_HEIGHT) return null;
  const girths = CHART[size];
  return [
    { label: 'Largeur d’épaules', centimetres: girths.shoulders },
    { label: 'Tour de poitrine', centimetres: girths.bust },
    { label: 'Tour de taille', centimetres: girths.waist },
    { label: 'Tour de hanches', centimetres: girths.hips },
    { label: 'Longueur de robe', centimetres: Math.round(heightCm * DRESS_TO_HEIGHT) },
  ];
}
