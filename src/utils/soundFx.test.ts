import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getHapticPattern,
  parseSoundKind,
  readSoundEnabled,
  SOUND_STORAGE_KEY,
  writeSoundEnabled,
  type SoundPreferenceStorage,
} from './soundFx.ts';

function createMemoryStorage(): SoundPreferenceStorage & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

test('parseSoundKind resolves valid kinds and defaults safely to tap', () => {
  assert.equal(parseSoundKind('snip'), 'snip');
  assert.equal(parseSoundKind('COIN'), 'coin');
  assert.equal(parseSoundKind(' none '), 'none');
  assert.equal(parseSoundKind('unknown-fx'), 'tap');
  assert.equal(parseSoundKind(null), 'tap');
  assert.equal(parseSoundKind(undefined), 'tap');
});

test('sound preference defaults to enabled and persists mute/unmute accurately', () => {
  const storage = createMemoryStorage();
  assert.equal(readSoundEnabled(storage), true);

  writeSoundEnabled(false, storage);
  assert.equal(storage.map.get(SOUND_STORAGE_KEY), '0');
  assert.equal(readSoundEnabled(storage), false);

  writeSoundEnabled(true, storage);
  assert.equal(storage.map.get(SOUND_STORAGE_KEY), '1');
  assert.equal(readSoundEnabled(storage), true);
});

test('getHapticPattern returns null for none and valid patterns for interactive kinds', () => {
  assert.equal(getHapticPattern('none'), null);
  assert.ok(getHapticPattern('tap'));
  assert.ok(Array.isArray(getHapticPattern('snip')));
  assert.ok(Array.isArray(getHapticPattern('coin')));
  assert.ok(Array.isArray(getHapticPattern('success')));
});
