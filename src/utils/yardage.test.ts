import assert from 'node:assert/strict';
import test from 'node:test';
import { estimateFabric, estimateGroup, yardsPerOutfit, YARD_GARMENTS } from './yardage';

const metresOf = (label: string) => {
  const found = YARD_GARMENTS.find((g) => g.label === label);
  if (!found) throw new Error(label);
  return found.metres;
};

test('gives the yards of one outfit as printed in the mockup table', () => {
  assert.equal(yardsPerOutfit(metresOf('Kaba'), 'L', 150, 0), 5.5);
  assert.equal(yardsPerOutfit(metresOf('Chemise'), 'S', 150, 0), 2);
});

test('turns several outfits into yards, metres and pagne pieces', () => {
  // 4.5 m x 1.1 = 4.95 -> 5 m, three outfits = 15 m = 16.5 yards
  assert.deepEqual(estimateFabric(4.5, 'L', 150, 3, 0), { yards: 16.5, metres: 15, pagnes: 3 });
});

test('adds up a group by size and ignores negative counts', () => {
  const result = estimateGroup([{ metres: metresOf('Chemise'), people: { S: 2, M: -4 } }], 150, 0);
  assert.deepEqual(result, { people: 2, yards: 4, metres: 3.75, pagnes: 1, lines: [{ people: 2, yards: 4 }] });
});

test('asks for nothing when nobody is entered', () => {
  const result = estimateGroup([{ metres: 3, people: {} }], 115, 0.1);
  assert.deepEqual([result.people, result.yards, result.metres, result.pagnes], [0, 0, 0, 0]);
});
