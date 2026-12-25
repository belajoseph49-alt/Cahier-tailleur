import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExternalInspirationLinks,
  filterRealPhotoModels,
  isAllowedModelImageHost,
  translateQueryForWebSearch,
  type RealLookbookModel,
} from './modelWebSearch.ts';

test('model image proxy allowlist permits public photo CDNs and blocks SSRF targets', () => {
  assert.equal(isAllowedModelImageHost('https://live.staticflickr.com/5519/31095858695_0c8e12db99_b.jpg'), true);
  assert.equal(isAllowedModelImageHost('https://upload.wikimedia.org/wikipedia/commons/a/a9/Example.jpg'), true);
  assert.equal(isAllowedModelImageHost('https://images.unsplash.com/photo-1669066045881-8ef70ba5a76d?w=500'), true);
  assert.equal(isAllowedModelImageHost('https://images.pexels.com/photos/1036623/pexels-photo-1036623.jpeg'), true);
  assert.equal(isAllowedModelImageHost('https://api.openverse.org/v1/images/abc/thumb/'), true);

  // Blocked protocols, private hosts, IPs, and untrusted domains
  assert.equal(isAllowedModelImageHost('http://images.unsplash.com/photo.jpg'), false);
  assert.equal(isAllowedModelImageHost('https://localhost:3000/secret.png'), false);
  assert.equal(isAllowedModelImageHost('https://127.0.0.1/internal.jpg'), false);
  assert.equal(isAllowedModelImageHost('https://169.254.169.254/latest/meta-data/'), false);
  assert.equal(isAllowedModelImageHost('https://evil.example.com/payload.jpg'), false);
  assert.equal(isAllowedModelImageHost('not-a-url'), false);
});

test('web search query translation and external links handle French fashion terms', () => {
  assert.equal(translateQueryForWebSearch('Robe sirène', 'femme'), 'mermaid evening gown');
  assert.equal(translateQueryForWebSearch('Costume européen', 'homme'), 'tailored suit fashion');
  assert.equal(translateQueryForWebSearch('', 'africain'), 'african fashion dress');
  assert.equal(translateQueryForWebSearch('', 'mariage'), 'wedding dress fashion');

  const links = buildExternalInspirationLinks('Robe wax moderne');
  assert.equal(links.length, 4);
  assert.ok(links.every((l) => l.href.startsWith('https://')));
  assert.ok(links.some((l) => l.id === 'pinterest'));
  assert.ok(links.some((l) => l.id === 'google'));
  assert.ok(links.some((l) => l.id === 'pexels'));
  assert.ok(links.some((l) => l.id === 'unsplash'));
});

test('real photo lookbook filters by style tags and accent-insensitive text', () => {
  const sample: RealLookbookModel[] = [
    {
      id: '1',
      label: 'Grand Boubou brodé',
      styleTags: ['africain', 'homme'],
      categoryId: 'traditionnel',
      origin: 'Afrique de l’Ouest',
      fabricHint: 'Bazin',
      imageUrl: '/a.jpg',
      keywords: ['agbada'],
    },
    {
      id: '2',
      label: 'Costume européen 3 pièces',
      styleTags: ['europeen', 'homme'],
      categoryId: 'homme',
      origin: 'Européen',
      fabricHint: 'Laine',
      imageUrl: '/b.jpg',
      keywords: ['suit'],
    },
  ];
  assert.equal(filterRealPhotoModels(sample, '', 'africain').length, 1);
  assert.equal(filterRealPhotoModels(sample, '', 'europeen').length, 1);
  assert.equal(filterRealPhotoModels(sample, '', 'homme').length, 2);
  assert.equal(filterRealPhotoModels(sample, 'brode').length, 1);
  assert.equal(filterRealPhotoModels(sample, 'europeen').length, 1);
});
