import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildUpdateWhatsAppMessage,
  buildWhatsAppLink,
  filterWorkshopsForBroadcast,
  normalizeWhatsAppDigits,
} from './updateBroadcast.ts';

describe('updateBroadcast utilities', () => {
  it('prefixes Cameroon 9-digit mobile numbers with 237', () => {
    assert.equal(normalizeWhatsAppDigits('6 77 12 34 56'), '237677123456');
    assert.equal(normalizeWhatsAppDigits('+237 699 00 11 22'), '237699001122');
    assert.equal(normalizeWhatsAppDigits('+33 6 12 34 56 78'), '33612345678');
  });

  it('builds a clean professional WhatsApp update message', () => {
    const msg = buildUpdateWhatsAppMessage({
      version: 'v2.4',
      title: 'Mesures enrichies & Relances clients',
      summary: 'Prise de mesures avec virgule et demi-cm\nRelances WhatsApp en 1 clic',
      atelierName: 'Maison Élégance',
      appUrl: 'https://cahier.app',
    });
    assert.match(msg, /Bonjour Maison Élégance,/);
    assert.match(msg, /\(v2\.4\)/);
    assert.match(msg, /• Prise de mesures avec virgule/);
    assert.match(msg, /https:\/\/cahier\.app/);
  });

  it('builds a valid wa.me link', () => {
    const link = buildWhatsAppLink('677123456', 'Bonjour!');
    assert.equal(link, 'https://wa.me/237677123456?text=Bonjour!');
  });

  it('filters workshops by audience and requires valid WhatsApp number', () => {
    const now = Date.parse('2026-12-23T12:00:00.000Z');
    const workshops = [
      {
        id: 1,
        email: 'new@test.cm',
        atelierName: 'Atelier Neuf',
        atelierPhone: '677000001',
        status: 'trial' as const,
        createdAt: '2026-12-20T10:00:00.000Z',
      },
      {
        id: 2,
        email: 'month@test.cm',
        atelierName: 'Atelier Mois',
        atelierPhone: '699000002',
        status: 'active' as const,
        createdAt: '2026-12-01T10:00:00.000Z',
      },
      {
        id: 3,
        email: 'nophone@test.cm',
        atelierName: 'Sans Tel',
        atelierPhone: '',
        status: 'active' as const,
        createdAt: '2026-12-22T10:00:00.000Z',
      },
      {
        id: 4,
        email: 'suspended@test.cm',
        atelierName: 'Suspendu',
        atelierPhone: '655000004',
        status: 'suspended' as const,
        createdAt: '2026-12-22T10:00:00.000Z',
      },
    ];

    assert.deepEqual(
      filterWorkshopsForBroadcast(workshops, 'new_7d', now).map((w) => w.id),
      [1],
    );
    assert.deepEqual(
      filterWorkshopsForBroadcast(workshops, 'new_30d', now).map((w) => w.id),
      [1, 2],
    );
    assert.deepEqual(
      filterWorkshopsForBroadcast(workshops, 'all', now).map((w) => w.id),
      [1, 2],
    );
  });
});
