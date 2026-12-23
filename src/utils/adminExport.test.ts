import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCsvContent,
  escapeCsvCell,
  validateCustomExtensionDays,
} from './adminExport';

test('escapeCsvCell neutralizes spreadsheet formula prefixes', () => {
  assert.equal(escapeCsvCell('=CMD()'), "'=CMD()");
  assert.equal(escapeCsvCell('+1234'), "'+1234");
  assert.equal(escapeCsvCell('-100'), "'-100");
  assert.equal(escapeCsvCell('@SUM(A1)'), "'@SUM(A1)");
});

test('escapeCsvCell quotes semicolons, quotes, and newlines', () => {
  assert.equal(escapeCsvCell('Couture "La Grâce"'), '"Couture ""La Grâce"""');
  assert.equal(escapeCsvCell('A;B'), '"A;B"');
  assert.equal(escapeCsvCell('Line 1\nLine 2'), '"Line 1\nLine 2"');
  assert.equal(escapeCsvCell(null), '');
});

test('buildCsvContent emits UTF-8 BOM and semicolon-separated rows', () => {
  const csv = buildCsvContent(
    ['Atelier', 'Commandes'],
    [
      ['Couture La Grâce', 12],
      ['Atelier;Test', 0],
    ],
  );
  assert.equal(csv.startsWith('\uFEFF'), true);
  const lines = csv.slice(1).split('\r\n');
  assert.deepEqual(lines, [
    'Atelier;Commandes',
    'Couture La Grâce;12',
    '"Atelier;Test";0',
  ]);
});

test('validateCustomExtensionDays accepts integer days between 1 and 730 only', () => {
  assert.equal(validateCustomExtensionDays(1), 1);
  assert.equal(validateCustomExtensionDays(45), 45);
  assert.equal(validateCustomExtensionDays('365'), 365);
  assert.equal(validateCustomExtensionDays(730), 730);
  assert.equal(validateCustomExtensionDays(0), null);
  assert.equal(validateCustomExtensionDays(-5), null);
  assert.equal(validateCustomExtensionDays(731), null);
  assert.equal(validateCustomExtensionDays(12.5), null);
  assert.equal(validateCustomExtensionDays('abc'), null);
});
