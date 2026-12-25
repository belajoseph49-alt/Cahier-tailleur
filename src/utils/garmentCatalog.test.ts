import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addGarmentToDirectoryList,
  BUILT_IN_GARMENT_DIRECTORY,
  groupGarmentDirectory,
  isGarmentInDirectory,
  removeGarmentFromDirectoryList,
  searchGarmentDirectory,
} from './garmentCatalog.ts';
import {
  buildModelSketchSvg,
  BUILT_IN_MODEL_PRESETS,
  filterCatalogModels,
  filterSavedModels,
  inferModelCategoryFromHabit,
} from './modelBank.ts';

test('African garment directory has rich coverage and accent-insensitive search', () => {
  assert.ok(BUILT_IN_GARMENT_DIRECTORY.length >= 100);

  const ndop = searchGarmentDirectory('ndop', []);
  assert.ok(ndop.some((e) => e.label.toLowerCase().includes('ndop')));

  const cameroun = searchGarmentDirectory('cameroun', []);
  assert.ok(cameroun.some((e) => e.label.includes('Kaba ngondo')));
  assert.ok(cameroun.some((e) => e.label.includes('Toghu')));

  const accented = searchGarmentDirectory('senegalais', []);
  assert.ok(accented.some((e) => e.label.includes('sénégalais')));

  const grouped = groupGarmentDirectory(searchGarmentDirectory('', []));
  assert.ok(grouped.length >= 6);
});

test('custom garment directory additions deduplicate cleanly and can be removed', () => {
  assert.equal(isGarmentInDirectory('Kaftan', []), true);
  assert.equal(isGarmentInDirectory('Ensemble Royal Ndop Special', []), false);

  const first = addGarmentToDirectoryList('  Ensemble Royal   Ndop Special  ', []);
  assert.ok(first.added);
  assert.equal(first.added?.label, 'Ensemble Royal Ndop Special');
  assert.equal(first.entries.length, 1);

  const dup = addGarmentToDirectoryList('ensemble royal ndop special', first.entries);
  assert.equal(dup.added, null);
  assert.equal(dup.entries.length, 1);

  const builtInDup = addGarmentToDirectoryList('kaba ngondo', first.entries);
  assert.equal(builtInDup.added, null);

  const found = searchGarmentDirectory('royal ndop', first.entries);
  assert.equal(found[0]?.isCustom, true);

  const removed = removeGarmentFromDirectoryList(first.added!.id, first.entries);
  assert.equal(removed.length, 0);
});

test('model catalog filters cleanly, infers categories, and produces crisp SVG', () => {
  assert.ok(BUILT_IN_MODEL_PRESETS.length >= 25);
  assert.equal(inferModelCategoryFromHabit('Robe de mariée dentelle'), 'ceremonie');
  assert.equal(inferModelCategoryFromHabit('Grand boubou bazin'), 'traditionnel');
  assert.equal(inferModelCategoryFromHabit('Costume 3 pièces'), 'homme');
  assert.equal(inferModelCategoryFromHabit('Kaba petite fille'), 'enfant');
  assert.equal(inferModelCategoryFromHabit('Robe sirène wax'), 'femme');

  const kabaModels = filterCatalogModels('kaba');
  assert.ok(kabaModels.length >= 1);

  const saved = [
    { id: '1', label: 'Modèle Kaba rouge', categoryId: 'traditionnel' as const, imageDataUrl: 'data:image/jpeg;base64,AA==', createdAt: 100 },
    { id: '2', label: 'Costume bleu nuit', categoryId: 'homme' as const, imageDataUrl: 'data:image/jpeg;base64,AA==', createdAt: 200 },
  ];
  assert.equal(filterSavedModels(saved, 'kaba').length, 1);
  assert.equal(filterSavedModels(saved, '', 'homme').length, 1);

  const svg = buildModelSketchSvg(BUILT_IN_MODEL_PRESETS[0]);
  assert.ok(svg.startsWith('<svg'));
  assert.ok(svg.includes('</svg>'));
});
