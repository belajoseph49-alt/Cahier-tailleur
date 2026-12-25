import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildGithubLatestApkUrl,
  buildInstallShareMessage,
  buildInstallUrl,
  detectInAppBrowser,
  isIOSUserAgent,
  normalizeGithubRepoSlug,
  parseInstallIntent,
  resolveApkDistributionInput,
  sanitizeApkDownloadUrl,
  sanitizePrefillEmail,
} from './installLink.ts';

describe('installLink helpers', () => {
  it('parses /install and /installer paths as install + login intents', () => {
    assert.deepEqual(parseInstallIntent('/install', ''), {
      wantsInstall: true,
      wantsLogin: true,
      prefillEmail: '',
      referralCode: '',
    });
    assert.deepEqual(parseInstallIntent('/installer/', '?email=kofi.atelier&ref=ag-marc01'), {
      wantsInstall: true,
      wantsLogin: true,
      prefillEmail: 'kofi.atelier',
      referralCode: 'AG-MARC01',
    });
  });

  it('parses ?install=1 and ?login=1 query params accurately', () => {
    assert.deepEqual(parseInstallIntent('/', '?install=1&id=  aminata@atelier.cm  '), {
      wantsInstall: true,
      wantsLogin: true,
      prefillEmail: 'aminata@atelier.cm',
      referralCode: '',
    });
    assert.deepEqual(parseInstallIntent('/login', ''), {
      wantsInstall: false,
      wantsLogin: true,
      prefillEmail: '',
      referralCode: '',
    });
    assert.deepEqual(parseInstallIntent('/', ''), {
      wantsInstall: false,
      wantsLogin: false,
      prefillEmail: '',
      referralCode: '',
    });
  });

  it('builds install URLs with optional encoded email and referral code', () => {
    assert.equal(
      buildInstallUrl('https://tailleur.example.com///'),
      'https://tailleur.example.com/?install=1',
    );
    assert.equal(
      buildInstallUrl('https://tailleur.example.com', 'chef@atelier.cm'),
      'https://tailleur.example.com/?install=1&email=chef%40atelier.cm',
    );
    assert.equal(
      buildInstallUrl('https://tailleur.example.com', undefined, 'ag-marc01'),
      'https://tailleur.example.com/?install=1&ref=AG-MARC01',
    );
  });

  it('sanitizes APK download URLs safely including local /downloads/ paths', () => {
    assert.equal(
      sanitizeApkDownloadUrl('https://github.com/org/repo/releases/latest/download/cahier-du-tailleur.apk'),
      'https://github.com/org/repo/releases/latest/download/cahier-du-tailleur.apk',
    );
    assert.equal(
      sanitizeApkDownloadUrl('/downloads/cahier-du-tailleur.apk'),
      '/downloads/cahier-du-tailleur.apk',
    );
    assert.equal(sanitizeApkDownloadUrl('/downloads/../etc/passwd'), '');
    assert.equal(sanitizeApkDownloadUrl('javascript:alert(1)'), '');
    assert.equal(sanitizeApkDownloadUrl(''), '');
  });

  it('resolves GitHub repositories and URLs into latest APK release URLs', () => {
    assert.equal(normalizeGithubRepoSlug('belajoseph/cahier-du-tailleur'), 'belajoseph/cahier-du-tailleur');
    assert.equal(
      normalizeGithubRepoSlug('https://github.com/belajoseph/cahier-du-tailleur.git'),
      'belajoseph/cahier-du-tailleur',
    );
    assert.equal(
      buildGithubLatestApkUrl('https://github.com/belajoseph/cahier-du-tailleur'),
      'https://github.com/belajoseph/cahier-du-tailleur/releases/latest/download/cahier-du-tailleur.apk',
    );
    assert.deepEqual(
      resolveApkDistributionInput({ githubRepo: 'belajoseph/cahier-du-tailleur' }),
      {
        githubRepo: 'belajoseph/cahier-du-tailleur',
        apkUrl: 'https://github.com/belajoseph/cahier-du-tailleur/releases/latest/download/cahier-du-tailleur.apk',
      },
    );
    assert.deepEqual(
      resolveApkDistributionInput({ apkUrl: 'https://github.com/belajoseph/cahier-du-tailleur' }),
      {
        githubRepo: 'belajoseph/cahier-du-tailleur',
        apkUrl: 'https://github.com/belajoseph/cahier-du-tailleur/releases/latest/download/cahier-du-tailleur.apk',
      },
    );
    assert.deepEqual(
      resolveApkDistributionInput({ apkUrl: 'https://cdn.atelier.cm/app-v2.apk' }),
      {
        githubRepo: '',
        apkUrl: 'https://cdn.atelier.cm/app-v2.apk',
      },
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
