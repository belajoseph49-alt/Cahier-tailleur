import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClientCampaignMessage,
  buildClientCampaignWhatsAppUrl,
  mergePermanentClients,
} from './clientCampaigns.ts';
import type { SavedClientRecord, TailorOrder } from './tailor.ts';

describe('clientCampaigns utilities', () => {
  const sampleOrder: TailorOrder = {
    id: '10',
    nom: 'Aminata Diallo',
    tel: '677 11 22 33',
    habit: 'Robe de soirée',
    prix: 35000,
    paye: 20000,
    date: '2026-12-20',
    livre: false,
    m: { 'Tour de taille': '74' },
    autres: '',
  };

  it('keeps lifelong clients from savedClients even with zero orders, and hides explicitly deleted ones', () => {
    const saved: SavedClientRecord[] = [
      {
        clientKey: 'jean paul',
        nom: 'Jean Paul',
        tel: '699445566',
        m: { 'Tour de poitrine': '98' },
        autres: 'Col mao',
        deletedAt: null,
      },
      {
        clientKey: 'aminata diallo',
        nom: 'Aminata Diallo',
        tel: '677 11 22 33',
        m: {},
        autres: '',
        deletedAt: '2026-12-22T00:00:00.000Z',
      },
    ];

    const merged = mergePermanentClients([sampleOrder], saved);
    assert.equal(merged.length, 1);
    assert.equal(merged[0].nom, 'Jean Paul');
    assert.equal(merged[0].isPermanentOnly, true);
    assert.equal(merged[0].hasWhatsApp, true);
  });

  it('merges orders with saved clients cleanly', () => {
    const merged = mergePermanentClients([sampleOrder], []);
    assert.equal(merged.length, 1);
    assert.equal(merged[0].ordersCount, 1);
    assert.equal(merged[0].totalBalance, 15000);
    assert.equal(merged[0].hasWhatsApp, true);
  });

  it('formats Christmas and New Models WhatsApp campaign messages', () => {
    const noel = buildClientCampaignMessage({
      template: 'noel',
      clientName: 'Aminata',
      atelierName: 'Atelier Royal',
      atelierPhone: '677112233',
    });
    assert.match(noel, /Joyeux Noël/);
    assert.match(noel, /Atelier Royal/);

    const model = buildClientCampaignMessage({
      template: 'nouveaux_modeles',
      clientName: 'Paul',
      atelierName: 'Atelier Royal',
      modelTitle: 'Collection Bazin Luxe',
      modelPrice: '25 000 F',
    });
    assert.match(model, /Collection Bazin Luxe/);
    assert.match(model, /25 000 F/);

    const url = buildClientCampaignWhatsAppUrl('677112233', {
      template: 'noel',
      clientName: 'Aminata',
      atelierName: 'Atelier Royal',
    });
    assert.ok(url.startsWith('https://wa.me/237677112233?text='));
  });
});
