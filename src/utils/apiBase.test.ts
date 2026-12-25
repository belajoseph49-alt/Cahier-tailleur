import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_REMOTE_API_ORIGIN,
  isNativeCapacitorApp,
  resolveApiBaseUrl,
  resolveApiUrl,
  sanitizeApiOrigin,
} from '../lib/apiBase.ts';

describe('apiBase resolution for Web vs Capacitor Android APK', () => {
  it('sanitizes valid HTTPS origins and rejects unsafe protocols', () => {
    assert.equal(
      sanitizeApiOrigin('https://atelier.example.com/api/v1/'),
      'https://atelier.example.com',
    );
    assert.equal(sanitizeApiOrigin('http://localhost:3000/'), 'http://localhost:3000');
    assert.equal(sanitizeApiOrigin('http://insecure.example.com'), '');
    assert.equal(sanitizeApiOrigin('javascript:alert(1)'), '');
    assert.equal(sanitizeApiOrigin(''), '');
  });

  it('detects Capacitor Android https://localhost origin as native app', () => {
    assert.equal(
      isNativeCapacitorApp({
        location: { protocol: 'https:', hostname: 'localhost', port: '' },
      } as never),
      true,
    );
    assert.equal(
      isNativeCapacitorApp({
        location: { protocol: 'capacitor:', hostname: 'localhost', port: '' },
      } as never),
      true,
    );
    assert.equal(
      isNativeCapacitorApp({
        location: { protocol: 'http:', hostname: 'localhost', port: '3000' },
      } as never),
      false,
    );
    assert.equal(
      isNativeCapacitorApp({
        location: {
          protocol: 'https:',
          hostname: 'ais-pre-q7oxf5tzg237otq5qn27dv-630167341032.europe-west2.run.app',
          port: '',
        },
      } as never),
      false,
    );
  });

  it('keeps relative /api URLs on normal web and PWA hosts', () => {
    assert.equal(
      resolveApiBaseUrl({
        envApiBaseUrl: 'https://custom.example.com',
        isNative: false,
      }),
      '',
    );
    assert.equal(
      resolveApiUrl('/api/auth/login-pin', {
        envApiBaseUrl: 'https://custom.example.com',
        isNative: false,
      }),
      '/api/auth/login-pin',
    );
  });

  it('routes /api calls to remote HTTPS backend inside Capacitor Android APK', () => {
    assert.equal(
      resolveApiUrl('/api/auth/login-pin', {
        envApiBaseUrl: '',
        isNative: true,
      }),
      `${DEFAULT_REMOTE_API_ORIGIN}/api/auth/login-pin`,
    );
    assert.equal(
      resolveApiUrl('/api/atelier', {
        envApiBaseUrl: 'https://api.cahier.cm/',
        isNative: true,
      }),
      'https://api.cahier.cm/api/atelier',
    );
  });
});
