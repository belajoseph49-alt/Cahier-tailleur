import test from 'node:test';
import assert from 'node:assert/strict';
import { LANGUAGE_OPTIONS, type Lang } from './tailor';
import { SCREEN_DIC, ts, tsf, type ScreenKey } from './i18nScreens';

const ALL_LANGS: Lang[] = LANGUAGE_OPTIONS.map((o) => o.code);

test('SCREEN_DIC has strictly 18 non-empty translations per key', () => {
  const keys = Object.keys(SCREEN_DIC) as ScreenKey[];
  assert.ok(keys.length >= 300, `Expected >= 300 keys, got ${keys.length}`);

  for (const key of keys) {
    const tuple = SCREEN_DIC[key];
    assert.equal(tuple.length, 18, `Key "${key}" must have 18 entries, got ${tuple.length}`);
    for (let i = 0; i < 18; i++) {
      assert.equal(
        typeof tuple[i],
        'string',
        `Key "${key}" index ${i} must be a string`,
      );
      assert.ok(
        tuple[i].trim().length > 0,
        `Key "${key}" index ${i} must be non-empty`,
      );
    }
  }
});

test('SCREEN_DIC translates multi-word phrases into major non-French languages', () => {
  const keys = Object.keys(SCREEN_DIC) as ScreenKey[];
  const checkedLangs: Lang[] = ['en', 'ar', 'es', 'de', 'zh'];

  for (const lang of checkedLangs) {
    let translatedCount = 0;
    let multiWordCount = 0;
    for (const key of keys) {
      const frVal = ts('fr', key);
      if (frVal.split(/\s+/).length >= 3) {
        multiWordCount++;
        if (ts(lang, key) !== frVal) {
          translatedCount++;
        }
      }
    }
    const ratio = multiWordCount > 0 ? translatedCount / multiWordCount : 1;
    assert.ok(
      ratio >= 0.98,
      `Expected >= 98% multi-word translations for "${lang}", got ${(ratio * 100).toFixed(1)}%`,
    );
  }
});

test('ts() resolves every language cleanly and tsf() interpolates all placeholders', () => {
  for (const lang of ALL_LANGS) {
    const out = tsf(lang, 'subHeroRegTrial', { fee: '3 500 FCFA' });
    assert.ok(out.includes('3 500 FCFA'), `Missing fee interpolation for ${lang}: ${out}`);
    assert.ok(!out.includes('{fee}'), `Unreplaced placeholder for ${lang}: ${out}`);

    const daysOut = tsf(lang, 'subHeroTrialDays', { days: 14, label: 'days' });
    assert.ok(daysOut.includes('14'), `Missing days interpolation for ${lang}: ${daysOut}`);
    assert.ok(!daysOut.includes('{days}'), `Unreplaced {days} for ${lang}: ${daysOut}`);
  }
});
