import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysISO,
  buildReceiptMessage,
  buildReminderMessage,
  buildWhatsAppUrl,
  computeSummary,
  filterOrders,
  formatDateDisplay,
  formatMoney,
  getDeadlineStatus,
  getLangDir,
  groupOrdersByClient,
  mergeBackupOrders,
  normalizeWhatsAppPhone,
  parseBackupJson,
  t,
  validateOrderInput,
  validatePaymentAmount,
  type TailorOrder,
} from './tailor';

const sampleOrder: TailorOrder = {
  id: '1',
  nom: 'Amina Bello',
  tel: '691234567',
  habit: 'Robe en pagne',
  prix: 25000,
  paye: 10000,
  date: '2026-12-20',
  livre: false,
  m: { 'Tour de taille': '76' },
  autres: 'Col V',
  dernier: { v: 10000, j: '15/12/2026' },
};

test('formatMoney formats FCFA amounts cleanly', () => {
  assert.equal(formatMoney(0), '0 F');
  assert.equal(formatMoney(25000), '25 000 F');
  assert.equal(formatMoney(1500.4), '1 500 F');
});

test('normalizeWhatsAppPhone prefixes 9-digit Cameroon numbers with 237', () => {
  assert.equal(normalizeWhatsAppPhone('691 23 45 67'), '237691234567');
  assert.equal(normalizeWhatsAppPhone('+237 691 23 45 67'), '237691234567');
  assert.equal(normalizeWhatsAppPhone('33612345678'), '33612345678');
  assert.equal(normalizeWhatsAppPhone(''), '');
});

test('deadline classification covers late, today, soon, upcoming, delivered', () => {
  const today = '2026-12-22';
  assert.equal(getDeadlineStatus({ livre: false, date: '2026-12-20' }, today), 'late');
  assert.equal(getDeadlineStatus({ livre: false, date: '2026-12-22' }, today), 'today');
  assert.equal(getDeadlineStatus({ livre: false, date: '2026-12-29' }, today), 'soon');
  assert.equal(getDeadlineStatus({ livre: false, date: '2026-12-30' }, today), 'upcoming');
  assert.equal(getDeadlineStatus({ livre: true, date: '2026-12-01' }, today), 'delivered');
});

test('addDaysISO and formatDateDisplay handle month rollover', () => {
  assert.equal(addDaysISO('2026-12-28', 5), '2027-01-02');
  assert.equal(formatDateDisplay('2026-12-22'), '22/12/2026');
});

test('validateOrderInput catches missing fields and deposit > price', () => {
  assert.equal(
    validateOrderInput(
      { nom: '', tel: '', habit: 'Robe', prix: 1000, paye: 0, date: '2026-12-25', m: {}, autres: '' },
      'fr',
    ),
    'Le nom du client est requis.',
  );
  assert.equal(
    validateOrderInput(
      { nom: 'Amina', tel: '', habit: 'Robe', prix: 10000, paye: 15000, date: '2026-12-25', m: {}, autres: '' },
      'fr',
    ),
    'L’avance dépasse le prix total.',
  );
  assert.equal(
    validateOrderInput(
      { nom: 'Amina', tel: '691234567', habit: 'Robe', prix: 10000, paye: 5000, date: '2026-12-25', m: {}, autres: '' },
      'fr',
    ),
    null,
  );
});

test('validatePaymentAmount enforces positive amount up to remaining balance', () => {
  assert.equal(validatePaymentAmount(0, 10000), false);
  assert.equal(validatePaymentAmount(-500, 10000), false);
  assert.equal(validatePaymentAmount(10001, 10000), false);
  assert.equal(validatePaymentAmount(5000, 10000), true);
  assert.equal(validatePaymentAmount(10000, 10000), true);
});

test('WhatsApp reminder and receipt messages contain expected details', () => {
  const reminder = buildReminderMessage(sampleOrder, 'Atelier Grâce', 'fr');
  assert.match(reminder, /Amina Bello/);
  assert.match(reminder, /20\/12\/2026/);
  assert.match(reminder, /15 000 F/);
  assert.match(reminder, /Atelier Grâce/);

  const receipt = buildReceiptMessage(sampleOrder, 'Atelier Grâce', 'fr', '22/12/2026');
  assert.match(receipt, /Reçu - Atelier Grâce/);
  assert.match(receipt, /Dernier paiement : 10 000 F/);
  assert.match(receipt, /Reste à payer : 15 000 F/);

  const url = buildWhatsAppUrl('691234567', reminder);
  assert.ok(url?.startsWith('https://wa.me/237691234567?text='));
});

test('computeSummary, filterOrders, and groupOrdersByClient work accurately', () => {
  const today = '2026-12-22';
  const orders: TailorOrder[] = [
    sampleOrder,
    { ...sampleOrder, id: '2', nom: 'Samuel', habit: 'Veste', prix: 40000, paye: 40000, date: '2026-12-22', livre: false },
    { ...sampleOrder, id: '3', nom: 'Amina Bello', habit: 'Jupe', prix: 12000, paye: 12000, date: '2026-12-10', livre: true },
  ];
  const summary = computeSummary(orders, today);
  assert.equal(summary.totalDue, 15000);
  assert.equal(summary.totalPaid, 62000);
  assert.equal(summary.lateCount, 1);
  assert.equal(summary.todayCount, 1);
  assert.equal(summary.deliveredCount, 1);

  assert.equal(filterOrders(orders, 'amina', 'all', today).length, 2);
  assert.equal(filterOrders(orders, '', 'late', today).length, 1);
  const groups = groupOrdersByClient(orders, today);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].name, 'Amina Bello');
  assert.equal(groups[0].hasLate, true);
});

test('parseBackupJson and mergeBackupOrders remain compatible with legacy format and deduplicate', () => {
  const legacyJson = JSON.stringify({
    atelier: 'Mon Atelier',
    cmd: [
      {
        nom: 'Amina Bello',
        tel: '691234567',
        habit: 'Robe en pagne',
        prix: 25000,
        paye: 10000,
        date: '2026-12-20',
        livre: false,
        m: { 'Tour de taille': '76' },
        autres: 'Col V',
      },
      {
        nom: 'Paul',
        tel: '650000000',
        habit: 'Pantalon',
        prix: 15000,
        paye: 5000,
        date: '2026-12-28',
        livre: false,
      },
    ],
  });
  const parsed = parseBackupJson(legacyJson);
  assert.ok(parsed);
  assert.equal(parsed.atelier, 'Mon Atelier');
  assert.equal(parsed.cmd.length, 2);

  const merged = mergeBackupOrders([sampleOrder], parsed.cmd);
  assert.equal(merged.length, 2);
  assert.equal(parseBackupJson('not json'), null);
  assert.equal(parseBackupJson('{"cmd":"bad"}'), null);
});

test('i18n translation and RTL direction', () => {
  assert.equal(t('en', 'Clients'), 'Customers');
  assert.equal(t('ar', 'Cahier du tailleur'), 'دفتر الخياط');
  assert.equal(t('ff', 'En retard'), 'Ko neeɓi');
  assert.equal(getLangDir('ar'), 'rtl');
  assert.equal(getLangDir('fr'), 'ltr');
});
