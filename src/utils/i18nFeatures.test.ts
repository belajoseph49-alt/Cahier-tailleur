import assert from 'node:assert/strict';
import test from 'node:test';
import { FEATURE_DIC, tf, type FeatureKey } from './i18nFeatures.ts';
import type { Lang } from './tailor.ts';

const ALL_18_LANGS: Lang[] = [
  'fr',
  'en',
  'ar',
  'ff',
  'wo',
  'bas',
  'baf',
  'bul',
  'pcm',
  'ewo',
  'dua',
  'bbj',
  'ha',
  'sw',
  'yo',
  'es',
  'de',
  'zh',
];

test('FEATURE_DIC has exact 18 non-empty entries for every key', () => {
  const keys = Object.keys(FEATURE_DIC) as FeatureKey[];
  assert.ok(keys.length >= 60, `Expected at least 60 keys, found ${keys.length}`);

  for (const key of keys) {
    const tuple = FEATURE_DIC[key];
    assert.equal(
      tuple.length,
      ALL_18_LANGS.length,
      `Key "${key}" must have ${ALL_18_LANGS.length} translations, got ${tuple.length}`,
    );
    tuple.forEach((value, idx) => {
      assert.equal(typeof value, 'string', `Key "${key}"[${idx}] must be a string`);
      assert.ok(
        value.trim().length > 0,
        `Key "${key}"[${idx}] (${ALL_18_LANGS[idx]}) must not be empty`,
      );
    });
  }
});

test('tf() interpolates placeholders cleanly across all 18 languages', () => {
  for (const lang of ALL_18_LANGS) {
    const dirTitle = tf(lang, 'directoryTitle', { count: 148 });
    assert.ok(dirTitle.includes('148'), `${lang}: directoryTitle missing count`);
    assert.ok(!dirTitle.includes('{count}'), `${lang}: unreplaced {count}`);

    const added = tf(lang, 'categoryAdded', { name: 'Ndop' });
    assert.ok(added.includes('Ndop'), `${lang}: categoryAdded missing name`);
    assert.ok(!added.includes('{name}'), `${lang}: unreplaced {name}`);

    const noMatch = tf(lang, 'noGarmentFound', { query: 'Zzz' });
    assert.ok(noMatch.includes('Zzz'), `${lang}: noGarmentFound missing query`);
    assert.ok(!noMatch.includes('{query}'), `${lang}: unreplaced {query}`);

    const piece = tf(lang, 'pieceN', { n: 2 });
    assert.ok(piece.includes('2'), `${lang}: pieceN missing n`);
    assert.ok(!piece.includes('{n}'), `${lang}: unreplaced {n}`);
  }
});

test('Arabic, English, Spanish, German, and Chinese translations differ properly from French', () => {
  const keysToVerify: FeatureKey[] = [
    'fabricPhoto',
    'modelPhoto',
    'catalogTitle',
    'tabRealModels',
    'tabMyBank',
    'chooseBtn',
    'openDirectoryAria',
    'gtype_chemise',
    'gtype_costume',
    'gtype_robe',
  ];

  for (const key of keysToVerify) {
    const fr = tf('fr', key, { count: 6 });
    for (const lang of ['en', 'ar', 'es', 'de', 'zh'] as Lang[]) {
      const val = tf(lang, key, { count: 6 });
      assert.notEqual(
        val,
        fr,
        `Expected ${lang} translation for "${key}" to differ from French ("${fr}")`,
      );
    }
  }
});
