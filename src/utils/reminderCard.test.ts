import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildReminderFilename,
  buildSpecialReminderData,
  getOverdueDays,
  suggestReminderScenario,
  suggestReminderTone,
} from './reminderCard';
import type { AtelierProfile, TailorOrder } from './tailor';

const BASE_PROFILE: AtelierProfile = {
  name: 'Atelier Royale',
  phone: '+237 699 00 11 22',
  email: 'contact@atelier-royale.cm',
  address: 'Bonanjo, Douala',
  logo: '',
};

const BASE_ORDER: TailorOrder = {
  id: 'ord-42',
  nom: 'Amina Bello',
  tel: '+237 677 11 22 33',
  habit: 'Robe de soirée brodée',
  prix: 75000,
  paye: 30000,
  dateReception: '2026-12-10',
  date: '2026-12-20',
  livre: false,
  m: {},
  autres: '',
  pieces: [
    { id: 'p1', name: 'Robe', qty: 1, m: {} },
    { id: 'p2', name: 'Écharpe', qty: 1, m: {} },
  ],
};

describe('reminderCard pure logic', () => {
  it('computes overdue days accurately', () => {
    assert.equal(getOverdueDays(BASE_ORDER, '2026-12-25'), 5);
    assert.equal(getOverdueDays(BASE_ORDER, '2026-12-20'), 0);
    assert.equal(getOverdueDays({ ...BASE_ORDER, livre: true }, '2026-12-25'), 0);
  });

  it('suggests the best reminder scenario and tone automatically', () => {
    assert.equal(suggestReminderScenario(BASE_ORDER, '2026-12-25'), 'urgent');
    assert.equal(suggestReminderTone('urgent'), 'firm');

    assert.equal(suggestReminderScenario(BASE_ORDER, '2026-12-20'), 'today');
    assert.equal(suggestReminderScenario(BASE_ORDER, '2026-12-15'), 'payment');

    assert.equal(
      suggestReminderScenario({ ...BASE_ORDER, paye: 75000 }, '2026-12-25'),
      'ready',
    );
    assert.equal(suggestReminderTone('ready'), 'soft');
  });

  it('builds a clean filename for each scenario', () => {
    assert.equal(
      buildReminderFilename(BASE_ORDER, 'urgent', '2026-12-25'),
      'relance-urgent-amina-bello-2026-12-25.png',
    );
  });

  it('builds French urgent reminder data with progress bar and WhatsApp message', () => {
    const data = buildSpecialReminderData(BASE_ORDER, BASE_PROFILE, 'fr', '2026-12-25', 'urgent', 'firm');
    assert.equal(data.isRtl, false);
    assert.equal(data.overdueDays, 5);
    assert.equal(data.balance, 45000);
    assert.equal(data.paidPercent, 40);
    assert.equal(data.badgeText, '-5 jours');
    assert.match(data.whatsappMessage, /Atelier Royale/);
    assert.match(data.whatsappMessage, /Amina Bello/);
    assert.match(data.whatsappMessage, /45\s*000/);
    assert.match(data.piecesSummary || '', /Robe/);
  });

  it('supports Arabic RTL and paid-in-full ready invitation card', () => {
    const paidOrder: TailorOrder = { ...BASE_ORDER, paye: 75000 };
    const data = buildSpecialReminderData(paidOrder, BASE_PROFILE, 'ar', '2026-12-25', 'ready', 'soft');
    assert.equal(data.isRtl, true);
    assert.equal(data.isPaid, true);
    assert.equal(data.paidPercent, 100);
    assert.equal(data.balance, 0);
    assert.match(data.whatsappMessage, /مرحباً Amina Bello/);
    assert.match(data.cardMessage, /Robe de soirée brodée/);
  });

  it('distinguishes soft, pro, and firm tone messages in French', () => {
    const soft = buildSpecialReminderData(BASE_ORDER, BASE_PROFILE, 'fr', '2026-12-15', 'payment', 'soft');
    const pro = buildSpecialReminderData(BASE_ORDER, BASE_PROFILE, 'fr', '2026-12-15', 'payment', 'pro');
    const firm = buildSpecialReminderData(BASE_ORDER, BASE_PROFILE, 'fr', '2026-12-15', 'payment', 'firm');
    assert.notEqual(soft.cardMessage, pro.cardMessage);
    assert.notEqual(pro.cardMessage, firm.cardMessage);
    assert.notEqual(soft.cardMessage, firm.cardMessage);
  });
});
