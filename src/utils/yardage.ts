/** Fabric estimates, with the figures and rounding of the approved mockup. */

/** Metres needed for one size M outfit in 150 cm wide fabric. */
export const YARD_GARMENTS = [
  { label: 'Grand boubou', metres: 5.5 },
  { label: 'Boubou simple', metres: 3.5 },
  { label: 'Kaftan', metres: 3.2 },
  { label: 'Kaba', metres: 4.5 },
  { label: 'Robe sirène', metres: 3.5 },
  { label: 'Robe évasée', metres: 4 },
  { label: 'Chemise', metres: 1.7 },
  { label: 'Pantalon', metres: 1.5 },
  { label: 'Jupe', metres: 1.8 },
  { label: 'Costume 2 pièces', metres: 3.2 },
  { label: 'Costume 3 pièces', metres: 4 },
  { label: 'Ensemble pagne', metres: 5 },
] as const;

export const SIZES = ['S', 'M', 'L', 'XL', 'XXL'] as const;
export type Size = (typeof SIZES)[number];

const SIZE_FACTOR: Record<Size, number> = { S: 0.92, M: 1, L: 1.1, XL: 1.22, XXL: 1.35 };

export type FabricWidth = 150 | 115;
const WIDTH_FACTOR: Record<FabricWidth, number> = { 150: 1, 115: 1.22 };

export const MARGINS = [0, 0.05, 0.1] as const;

const METRES_PER_YARD = 0.9144;
const YARDS_PER_PAGNE = 6;
/** Absorbs floating point noise before rounding up. */
const EPSILON = 1e-9;

const roundUp = (value: number, step: number) => (Math.ceil(value / step - EPSILON) || 0) * step;

function metresPerOutfit(base: number, size: Size, width: FabricWidth, margin: number): number {
  return roundUp(base * SIZE_FACTOR[size] * WIDTH_FACTOR[width] * (1 + margin), 0.25);
}

export function yardsPerOutfit(base: number, size: Size, width: FabricWidth, margin: number): number {
  return roundUp(metresPerOutfit(base, size, width, margin) / METRES_PER_YARD, 0.5);
}

export function estimateFabric(
  base: number,
  size: Size,
  width: FabricWidth,
  quantity: number,
  margin: number,
) {
  const metres = metresPerOutfit(base, size, width, margin) * quantity;
  const yards = roundUp(metres / METRES_PER_YARD, 0.5);
  return { yards, metres, pagnes: Math.max(1, Math.ceil(yards / YARDS_PER_PAGNE)) };
}

export interface GroupLine {
  metres: number;
  people: Partial<Record<Size, number>>;
}

export function estimateGroup(lines: readonly GroupLine[], width: FabricWidth, margin: number) {
  const perLine = lines.map((line) =>
    SIZES.reduce(
      (sum, size) => {
        const count = Math.max(0, Math.floor(line.people[size] ?? 0));
        return {
          people: sum.people + count,
          yards: sum.yards + count * yardsPerOutfit(line.metres, size, width, margin),
        };
      },
      { people: 0, yards: 0 },
    ),
  );
  const people = perLine.reduce((sum, line) => sum + line.people, 0);
  const yards = perLine.reduce((sum, line) => sum + line.yards, 0);
  return {
    people,
    yards,
    metres: roundUp(yards * METRES_PER_YARD, 0.25),
    pagnes: Math.ceil(yards / YARDS_PER_PAGNE),
    lines: perLine,
  };
}
