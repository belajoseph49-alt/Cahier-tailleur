import assert from 'node:assert/strict';
import test from 'node:test';
import { shouldReloadForNewVersion } from './appVersionCheck.ts';

test('shouldReloadForNewVersion only reloads on genuine unseen version change', () => {
  assert.equal(shouldReloadForNewVersion(null, 'v2', null), false);
  assert.equal(shouldReloadForNewVersion('v1', null, null), false);
  assert.equal(shouldReloadForNewVersion('v1', 'v1', null), false);
  assert.equal(shouldReloadForNewVersion('v1', 'v2', null), true);
  assert.equal(shouldReloadForNewVersion('v1', 'v2', 'v2'), false);
  assert.equal(shouldReloadForNewVersion('v1', 'v3', 'v2'), true);
});
