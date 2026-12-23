/**
 * Pure professional tailor measurement utilities:
 * - Supports French decimals with comma ("42,5"), dot ("42.5"), fractions ("42 1/2", "42½"),
 *   and compound tailor values ("22/18" for short/long sleeve or biceps/wrist).
 * - Supports cm & pouces (po) units stored cleanly under `_unit`.
 * - Supports garment-focused presets so tailors don't scroll past irrelevant fields.
 */

export const MEASUREMENT_UNIT_KEY = '_unit';
export type MeasurementUnit = 'cm' | 'po';
export type MeasurementPresetId = 'all' | 'haut' | 'robe' | 'bas';

export const GARMENT_MEASUREMENT_PRESETS: Array<{
  id: MeasurementPresetId;
  labelFr: string;
  labelEn: string;
  keys: string[] | null;
}> = [
  { id: 'all', labelFr: 'Tout', labelEn: 'All', keys: null },
  {
    id: 'haut',
    labelFr: 'Haut / Chemise',
    labelEn: 'Top / Shirt',
    keys: [
      'Tour de cou',
      'Largeur d’épaules',
      'Carrure dos',
      'Carrure devant',
      'Tour de poitrine',
      'Tour de taille',
      'Tour de hanches',
      'Longueur du dos',
      'Longueur du haut',
      'Longueur de manche',
      'Tour d’emmanchure',
      'Tour de bras',
      'Tour de poignet',
    ],
  },
  {
    id: 'robe',
    labelFr: 'Robe / Corsage',
    labelEn: 'Dress / Bodice',
    keys: [
      'Tour de cou',
      'Largeur d’épaules',
      'Carrure devant',
      'Tour de poitrine',
      'Hauteur de poitrine',
      'Écart de poitrine',
      'Dessous de poitrine',
      'Tour de taille',
      'Longueur taille devant',
      'Longueur du dos',
      'Tour de hanches',
      'Hauteur bassin',
      'Longueur de robe',
      'Longueur de manche',
      'Tour d’emmanchure',
      'Tour de bras',
      'Tour de poignet',
    ],
  },
  {
    id: 'bas',
    labelFr: 'Pantalon / Jupe',
    labelEn: 'Trousers / Skirt',
    keys: [
      'Tour de taille',
      'Tour de hanches',
      'Hauteur bassin',
      'Montant / Fourche',
      'Entrejambe',
      'Tour de cuisse',
      'Tour de genou',
      'Tour de mollet',
      'Bas du pantalon',
      'Longueur du pantalon',
      'Longueur de jupe',
    ],
  },
];

/**
 * Light live sanitizer while the tailor is typing.
 * Allows digits, comma, dot, slash (compound or fraction), +, -, space, and unicode fractions.
 */
export function sanitizeMeasurementTyping(raw: string): string {
  const replaced = raw
    .replace(/½/g, ',5')
    .replace(/¼/g, ',25')
    .replace(/¾/g, ',75')
    .replace(/[^0-9,./+\-\s]/g, '');

  // Collapse repeated commas/dots/slashes while keeping typing fluid
  return replaced
    .replace(/,{2,}/g, ',')
    .replace(/\.{2,}/g, '.')
    .replace(/\/{2,}/g, '/')
    .slice(0, 24);
}

/**
 * Normalizes a measurement value on blur/save:
 * - Converts decimal dots to French comma ("42.5" -> "42,5")
 * - Converts mixed fractions ("42 1/2" -> "42,5", "42 1/4" -> "42,25", "42 3/4" -> "42,75")
 * - Preserves compound measurements like "22/18" or "62 / 24"
 * - Strips dangling trailing punctuation ("42," -> "42")
 */
export function normalizeMeasurementValue(raw: string): string {
  let s = sanitizeMeasurementTyping(raw).trim();
  if (!s) return '';

  // Handle mixed fractions like "42 1/2", "42 1/4", "42 3/4"
  s = s.replace(/^(\d+)\s+1\/2$/, '$1,5');
  s = s.replace(/^(\d+)\s+1\/4$/, '$1,25');
  s = s.replace(/^(\d+)\s+3\/4$/, '$1,75');

  // Convert decimal dot to French comma when surrounded by digits (e.g. "42.5" -> "42,5", "22.5/18.5" -> "22,5/18,5")
  s = s.replace(/(\d)\.(\d)/g, '$1,$2');

  // Normalize spacing around slash for compound measures ("22 / 18" -> "22/18")
  s = s.replace(/\s*\/\s*/g, '/');

  // Trim dangling commas/dots/slashes at start or end
  s = s.replace(/^[.,/]+/, '').replace(/[.,/]+$/, '');

  // Collapse internal spaces
  s = s.replace(/\s{2,}/g, ' ').trim();

  return s.slice(0, 24);
}

/**
 * Toggles ",5" on a numeric measurement value (1-tap tailor shortcut for half-cm / half-inch).
 */
export function toggleHalfMeasurement(raw: string): string {
  const clean = normalizeMeasurementValue(raw);
  if (!clean) return '0,5';
  if (clean.endsWith(',5')) {
    const base = clean.slice(0, -2);
    return base === '0' ? '' : base;
  }
  if (/^\d+$/.test(clean)) {
    return `${clean},5`;
  }
  // If compound like "22/18", toggle on the last segment
  const slashIdx = clean.lastIndexOf('/');
  if (slashIdx > 0) {
    const head = clean.slice(0, slashIdx + 1);
    const tail = clean.slice(slashIdx + 1);
    if (/^\d+$/.test(tail)) {
      return `${head}${tail},5`;
    }
  }
  return clean;
}

export function getMeasurementUnit(m: Record<string, string> | undefined): MeasurementUnit {
  return m?.[MEASUREMENT_UNIT_KEY] === 'po' ? 'po' : 'cm';
}

export function countRealMeasurements(m: Record<string, string> | undefined): number {
  if (!m) return 0;
  return Object.entries(m).filter(
    ([key, val]) => key !== MEASUREMENT_UNIT_KEY && String(val ?? '').trim() !== '',
  ).length;
}

export function getCustomMeasurementEntries(
  m: Record<string, string> | undefined,
  standardKeySet: Set<string>,
): Array<[string, string]> {
  if (!m) return [];
  return Object.entries(m).filter(
    ([key, val]) =>
      key !== MEASUREMENT_UNIT_KEY &&
      !standardKeySet.has(key) &&
      String(val ?? '').trim() !== '',
  );
}
