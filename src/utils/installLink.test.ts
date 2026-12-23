import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildInstallShareMessage,
  buildInstallUrl,
  detectInAppBrowser,
  isIOSUserAgent,
  parseInstallIntent,
  sanitizePrefillEmail,
} from './installLink.ts';

describe('installLink helpers', () => {
  it('parses /install and /installer paths as install + login intents', () => {
    assert.deepEqual(parseInstallIntent('/install', ''), {
      wantsInstall: true,
      wantsLogin: true,
      prefillEmail: '',
    });
    assert.deepEqual(parseInstallIntent('/installer/', '?email=kofi.atelier'), {
      wantsInstall: true,
      wantsLogin: true,
      prefillEmail: 'kofi.atelier',
    });
  });

  it('parses ?install=1 and ?login=1 query params accurately', () => {
    assert.deepEqual(parseInstallIntent('/', '?install=1&id=  aminata@atelier.cm  '), {
      wantsInstall: true,
      wantsLogin: true,
      prefillEmail: 'aminata@atelier.cm',
    });
    assert.deepEqual(parseInstallIntent('/login', ''), {
      wantsInstall: false,
      wantsLogin: true,
      prefillEmail: '',
    });
    assert.deepEqual(parseInstallIntent('/', ''), {
      wantsInstall: false,
      wantsLogin: false,
      prefillEmail: '',
    });
  });

  it('builds install URLs with optional encoded email', () => {
    assert.equal(
      buildInstallUrl('https://tailleur.example.com///'),
      'https://tailleur.example.com/?install=1',
    );
    assert.equal(
      buildInstallUrl('https://tailleur.example.com', 'chef@atelier.cm'),
      'https://tailleur.example.com/?install=1&email=chef%40atelier.cm',
    );
  });

  it('builds WhatsApp share message without leaking PINs', () => {
    const msg = buildInstallShareMessage('https://tailleur.example.com', 'Kofi', 'kofi.atelier');
    assert.match(msg, /Bonjour Kofi,/);
    assert.match(msg, /https:\/\/tailleur\.example\.com\/\?install=1&email=kofi\.atelier/);
    assert.match(msg, /kofi\.atelier/);
  });

  it('detects common in-app WebViews and iOS user agents', () => {
    assert.equal(
      detectInAppBrowser('Mozilla/5.0 (Linux; Android 13; SM-A145F Build/TP1A; wv) AppleWebKit/537.36'),
      true,
    );
    assert.equal(
      detectInAppBrowser('Mozilla/5.0 (Linux; Android 13) WhatsApp/2.24.1'),
      true,
    );
    assert.equal(
      detectInAppBrowser('Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Chrome/124.0.0.0 Mobile Safari/537.36'),
      false,
    );
    assert.equal(isIOSUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'), true);
    assert.equal(isIOSUserAgent('Mozilla/5.0 (Linux; Android 13; Pixel 7)'), false);
  });

  it('truncates oversized prefill values', () => {
    assert.equal(sanitizePrefillEmail('a'.repeat(300)).length, 160);
  });
});
