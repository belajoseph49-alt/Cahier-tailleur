import assert from 'node:assert/strict';
import test from 'node:test';
import { estimateSilhouette } from './silhouette';

test('gives the chart girths and a dress length that follows the height', () => {
  const lines = estimateSilhouette(165, 'L');
  assert.deepEqual(lines?.map((l) => l.centimetres), [40, 96, 80, 104, 140]);
});

test('refuses a height that cannot be an adult', () => {
  assert.equal(estimateSilhouette(90, 'M'), null);
  assert.equal(estimateSilhouette(Number.NaN, 'M'), null);
});
