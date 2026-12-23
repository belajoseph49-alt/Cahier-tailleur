import assert from 'node:assert/strict';
import test from 'node:test';
import {
  countRealMeasurements,
  getMeasurementUnit,
  MEASUREMENT_UNIT_KEY,
  normalizeMeasurementValue,
  sanitizeMeasurementTyping,
  toggleHalfMeasurement,
} from './measurements.ts';

test('normalizeMeasurementValue handles French commas, dots, fractions, and compound values', () => {
  assert.equal(normalizeMeasurementValue('42,5'), '42,5');
  assert.equal(normalizeMeasurementValue('42.5'), '42,5');
  assert.equal(normalizeMeasurementValue('42 1/2'), '42,5');
  assert.equal(normalizeMeasurementValue('38 1/4'), '38,25');
  assert.equal(normalizeMeasurementValue('38 3/4'), '38,75');
  assert.equal(normalizeMeasurementValue('42½'), '42,5');
  assert.equal(normalizeMeasurementValue('22 / 18'), '22/18');
  assert.equal(normalizeMeasurementValue('22.5/18.5'), '22,5/18,5');
  assert.equal(normalizeMeasurementValue('42,'), '42');
  assert.equal(normalizeMeasurementValue('  '), '');
});

test('sanitizeMeasurementTyping preserves in-progress decimal typing without breaking', () => {
  assert.equal(sanitizeMeasurementTyping('42,'), '42,');
  assert.equal(sanitizeMeasurementTyping('42.5'), '42.5');
  assert.equal(sanitizeMeasurementTyping('42,,5'), '42,5');
  assert.equal(sanitizeMeasurementTyping('42abc,5'), '42,5');
});

test('toggleHalfMeasurement adds and removes ,5 cleanly for integers and compound values', () => {
  assert.equal(toggleHalfMeasurement('42'), '42,5');
  assert.equal(toggleHalfMeasurement('42,5'), '42');
  assert.equal(toggleHalfMeasurement('22/18'), '22/18,5');
  assert.equal(toggleHalfMeasurement('22/18,5'), '22/18');
});

test('getMeasurementUnit and countRealMeasurements ignore _unit metadata key', () => {
  const m = {
    [MEASUREMENT_UNIT_KEY]: 'po',
    'Tour de poitrine': '38,5',
    'Tour de taille': '',
  };
  assert.equal(getMeasurementUnit(m), 'po');
  assert.equal(countRealMeasurements(m), 1);
  assert.equal(getMeasurementUnit({}), 'cm');
});
