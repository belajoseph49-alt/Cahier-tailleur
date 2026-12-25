import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildReceiptFilename,
  buildReceiptLayoutData,
  buildReceiptNumber,
} from './receiptImage';
import type { TailorOrder } from './tailor';

const sampleOrder: TailorOrder = {
  id: 'ord-99a1b2c3',
  nom: 'Mme Martine Élodie',
  tel: '699123456',
  habit: 'Robe Kaba ngondo',
  pieces: [
    { id: 'p1', name: 'Robe Kaba', qty: 2, m: {} },
    { id: 'p2', name: 'Écharpe', qty: 1, m: {} },
  ],
  prix: 45000,
  paye: 25000,
  dateReception: '2026-12-20',
  date: '2026-12-28',
  livre: false,
  m: {},
  autres: '',
  createdByName: 'Joseph',
  dernier: { j: '24/12/2026', v: 10000, par: 'Amina' },
  hist: [
    { m: '2026-12', d: '20/12/2026', v: 15000, par: 'Joseph' },
    { m: '2026-12', d: '24/12/2026', v: 10000, par: 'Amina' },
  ],
};

test('buildReceiptNumber and buildReceiptFilename create deterministic safe slugs', () => {
  assert.equal(buildReceiptNumber(sampleOrder), 'R-A1B2C3');
  assert.equal(
    buildReceiptFilename(sampleOrder, '24/12/2026'),
    'recu-mme-martine-elodie-24-12-2026.png',
  );
  assert.equal(
    buildReceiptFilename({ id: '', nom: '  ', dateReception: '', date: '' }, ''),
    'recu-client-r-0001.png',
  );
});

test('buildReceiptLayoutData computes paid/unpaid stamps, lead time, pieces, and history', () => {
  const unpaid = buildReceiptLayoutData(
    sampleOrder,
    { name: 'Couture La Grâce', phone: '+237 699 00 00 00', address: 'Douala' },
    'fr',
    '24/12/2026',
    '2026-12-24',
  );
  assert.equal(unpaid.isPaid, false);
  assert.equal(unpaid.isOverdue, false);
  assert.equal(unpaid.statusStamp, 'ACOMPTE');
  assert.equal(unpaid.balanceValue, '20 000 F');
  assert.equal(unpaid.totalPaidValue, '25 000 F');
  assert.equal(unpaid.rows.some((r) => r.tone === 'blue' && r.value === '20/12/2026'), true);
  assert.equal(unpaid.rows.some((r) => r.tone === 'amber' && r.value === '28/12/2026'), true);
  assert.equal(unpaid.rows.some((r) => r.tone === 'emerald' && r.value.includes('8')), true);
  assert.equal(unpaid.history.length, 2);
  assert.equal(unpaid.caption, 'Facture / Reçu R-A1B2C3 — Couture La Grâce');

  const paid = buildReceiptLayoutData(
    { ...sampleOrder, paye: 45000, livre: true },
    { name: 'Couture La Grâce' },
    'ar',
    '24/12/2026',
    '2026-12-29',
  );
  assert.equal(paid.isPaid, true);
  assert.equal(paid.isRtl, true);
  assert.equal(paid.balanceValue, '0 F');
  assert.ok(paid.statusStamp.length > 0);
});
