import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildTryOnParts, extractImageDataUrl, parseTryOnRequest } from './tryOn';

const PHOTO = 'data:image/jpeg;base64,aGVsbG8=';

describe('essayage sur photo', () => {
  it('refuse sans accord', () => {
    assert.ok('error' in parseTryOnRequest({ person: PHOTO, style: 'Kaba' }));
  });

  it('refuse sans photo ou sans modèle', () => {
    assert.ok('error' in parseTryOnRequest({ consent: true, style: 'Kaba' }));
    assert.ok('error' in parseTryOnRequest({ consent: true, person: PHOTO }));
    assert.ok('error' in parseTryOnRequest({ consent: true, person: 'https://x/y.jpg', style: 'Kaba' }));
  });

  it('envoie la personne puis le modèle', () => {
    const parsed = parseTryOnRequest({ consent: true, person: PHOTO, garment: PHOTO });
    assert.ok('input' in parsed);
    assert.equal(buildTryOnParts(parsed.input).length, 3);
  });

  it('lit l’image renvoyée, ou rien', () => {
    const response = { candidates: [{ content: { parts: [{ text: 'ok' }, { inlineData: { mimeType: 'image/png', data: 'QQ==' } }] } }] };
    assert.equal(extractImageDataUrl(response), 'data:image/png;base64,QQ==');
    assert.equal(extractImageDataUrl({}), null);
  });
});
