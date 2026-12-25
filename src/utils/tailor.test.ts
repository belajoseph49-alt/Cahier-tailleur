import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysISO,
  ANNUAL_SUBSCRIPTION_PRICE,
  buildCustomGarmentCategory,
  buildLotWhatsAppMessage,
  buildReceiptMessage,
  buildReminderMessage,
  buildWhatsAppUrl,
  calculateSubscriptionExpiry,
  computeAnnualSavings,
  computeCollectedThisMonth,
  computeLotProgress,
  computeMonthlyWorkHistory,
  computeSubscriptionStatus,
  computeSummary,
  countOrderPieces,
  createDefaultPieceNames,
  DEFAULT_PAYMENT_SETTINGS,
  diffDaysISO,
  filterOrders,
  formatDateDisplay,
  formatLeadTimeLabel,
  formatMoney,
  formatMonthLabel,
  formatPhoneDisplay,
  FREE_TRIAL_DAYS,
  getAllGarmentSuggestionLabels,
  getAvailableGarmentTypes,
  getDeadlineStatus,
  getLangDir,
  groupOrdersByClient,
  isSafeImageDataUrl,
  isValidLang,
  LANGUAGE_OPTIONS,
  matchesGarmentType,
  mergeBackupOrders,
  MONTHLY_SUBSCRIPTION_PRICE,
  normalizeAdminEmail,
  normalizeEmployeeIdentifier,
  normalizeWhatsAppPhone,
  parseBackupJson,
  REGISTRATION_FEE,
  sanitizePieces,
  SUBSCRIPTION_PLANS,
  t,
  validateAdminEmail,
  validateEmployeeInput,
  validateLotInput,
  validateOrderInput,
  validatePaymentAmount,
  validateSubscriptionPhone,
  type LotOrder,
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

test('WhatsApp reminder and receipt messages include exact debt, overdue date, 4 languages, and workshop footer', () => {
  const profile = {
    name: 'Atelier Grâce',
    phone: '+237 699 00 11 22',
    email: 'grace@gmail.com',
    address: 'Akwa, Douala',
  };

  // Overdue + remaining balance in FR
  const frLate = buildReminderMessage(sampleOrder, profile, 'fr', '2026-12-22');
  assert.match(frLate, /Amina Bello/);
  assert.match(frLate, /Robe en pagne/);
  assert.match(frLate, /20\/12\/2026/);
  assert.match(frLate, /déjà passée/i);
  assert.match(frLate, /15 000 F/);
  assert.match(frLate, /10 000 F \/ 25 000 F/);
  assert.match(frLate, /Atelier Grâce/);
  assert.match(frLate, /699 00 11 22/);
  assert.match(frLate, /grace@gmail\.com/);
  assert.match(frLate, /Akwa, Douala/);

  // Upcoming + remaining balance in EN
  const enSoon = buildReminderMessage(sampleOrder, profile, 'en', '2026-12-18');
  assert.match(enSoon, /scheduled for 20\/12\/2026/);
  assert.match(enSoon, /15 000 F/);

  // Overdue in AR
  const arLate = buildReminderMessage(sampleOrder, profile, 'ar', '2026-12-22');
  assert.match(arLate, /لقد مضى موعد الاستلام/);
  assert.match(arLate, /15 000 F/);

  // Overdue in FF
  const ffLate = buildReminderMessage(sampleOrder, profile, 'ff', '2026-12-22');
  assert.match(ffLate, /ɓennii/);
  assert.match(ffLate, /15 000 F/);

  // Branded receipt with full footer contacts
  const receipt = buildReceiptMessage(sampleOrder, profile, 'fr', '22/12/2026');
  assert.match(receipt, /Facture \/ Reçu - Atelier Grâce/);
  assert.match(receipt, /Dernier paiement : 10 000 F/);
  assert.match(receipt, /Reste à payer : 15 000 F/);
  assert.match(receipt, /Tél\. : \+237 699 00 11 22/);
  assert.match(receipt, /Email : grace@gmail\.com/);
  assert.match(receipt, /Akwa, Douala/);

  const url = buildWhatsAppUrl('691234567', frLate);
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

test('i18n translation and RTL direction across all 18 offline languages', () => {
  assert.ok(LANGUAGE_OPTIONS.length >= 15, `Expected >= 15 languages, got ${LANGUAGE_OPTIONS.length}`);
  assert.equal(LANGUAGE_OPTIONS.length, 18);

  for (const opt of LANGUAGE_OPTIONS) {
    assert.equal(isValidLang(opt.code), true, `Expected ${opt.code} to be valid`);
  }

  assert.equal(t('en', 'Clients'), 'Customers');
  assert.equal(t('ar', 'Cahier du tailleur'), 'دفتر الخياط');
  assert.equal(t('ff', 'En retard'), 'Ko neeɓi');
  assert.equal(t('wo', 'Choisissez votre formule'), 'Tànnal sa formule');
  assert.equal(t('bas', 'Choisissez votre formule'), 'Pôl njél i abonmaŋ yoŋ');
  assert.equal(t('baf', 'Choisissez votre formule'), 'Sòk fòrmil ô');
  assert.equal(t('zh', 'Choisissez votre formule'), '选择您的套餐');
  assert.equal(t('es', 'Choisissez votre formule'), 'Elige tu plan');
  assert.equal(t('de', 'Choisissez votre formule'), 'Wähle deinen Tarif');
  assert.equal(getLangDir('ar'), 'rtl');
  assert.equal(getLangDir('fr'), 'ltr');
  assert.equal(getLangDir('wo'), 'ltr');
  assert.equal(getLangDir('bul'), 'ltr');
  assert.equal(getLangDir('pcm'), 'ltr');
  assert.equal(getLangDir('zh'), 'ltr');

  // Verify reminder messages and new activation keys work cleanly in all 14 added languages
  const profile = { name: 'Atelier Grâce', phone: '+237 699 00 11 22' };
  const addedLangs = [
    'wo',
    'bas',
    'baf',
    'bul',
    'pcm',
    'ewo',
    'dua',
    'bbj',
    'ha',
    'sw',
    'yo',
    'zh',
    'es',
    'de',
  ] as const;
  for (const lang of addedLangs) {
    const msg = buildReminderMessage(sampleOrder, profile, lang, '2026-12-22');
    assert.ok(msg.includes('15 000 F'), `Missing balance in ${lang} reminder`);
    assert.ok(msg.includes('Atelier Grâce'), `Missing atelier name in ${lang} reminder`);
    assert.notEqual(t(lang, 'Moyen de paiement'), 'Moyen de paiement');
    assert.notEqual(t(lang, 'Demander l’activation'), 'Demander l’activation');
    assert.notEqual(t(lang, 'En attente de validation'), 'En attente de validation');
  }
});

test('DEFAULT_PAYMENT_SETTINGS includes requested MTN and Orange mediator details', () => {
  assert.equal(DEFAULT_PAYMENT_SETTINGS.mtnNumber, '651510060');
  assert.equal(DEFAULT_PAYMENT_SETTINGS.mtnName, 'Fallonne Kelvine');
  assert.equal(DEFAULT_PAYMENT_SETTINGS.orangeNumber, '640650009');
  assert.equal(DEFAULT_PAYMENT_SETTINGS.orangeName, 'Fallonne Kelvine');
  assert.equal(formatPhoneDisplay('651510060'), '651 51 00 60');
  assert.equal(formatPhoneDisplay('640650009'), '640 65 00 09');
});

test('computeCollectedThisMonth sums only matching month including legacy YYYY-M format', () => {
  const orders: TailorOrder[] = [
    { ...sampleOrder, hist: [{ v: 5000, m: '2026-12' }, { v: 10000, m: '2026-11' }] },
    { ...sampleOrder, id: '2', hist: [{ v: 7000, m: '2026-12' }] },
    { ...sampleOrder, id: '3', hist: [{ v: 3000, m: '2026-1' }] },
  ];
  assert.equal(computeCollectedThisMonth(orders, '2026-12'), 12000);
  assert.equal(computeCollectedThisMonth(orders, '2026-01'), 3000);
});

test('isSafeImageDataUrl allows jpeg/png/webp base64 and blocks svg or arbitrary schemes', () => {
  assert.equal(isSafeImageDataUrl('data:image/jpeg;base64,/9j/4AAQSkZJRg=='), true);
  assert.equal(isSafeImageDataUrl('data:image/png;base64,iVBORw0KGgo='), true);
  assert.equal(isSafeImageDataUrl('data:image/svg+xml;base64,PHN2Zz4='), false);
  assert.equal(isSafeImageDataUrl('javascript:alert(1)'), false);
  assert.equal(isSafeImageDataUrl(''), false);
});

test('subscription trial (30 days), pricing (1500/4900/50000), annual savings, and early renewal stacking', () => {
  const dayMs = 24 * 60 * 60 * 1000;
  const start = Date.parse('2026-12-01T00:00:00.000Z');

  // Verify pricing constants: inscription 1 500 F, 1 mois essai (30 j), 4 900 F/mois, 50 000 F/an
  assert.equal(REGISTRATION_FEE, 1500);
  assert.equal(FREE_TRIAL_DAYS, 30);
  assert.equal(MONTHLY_SUBSCRIPTION_PRICE, 4900);
  assert.equal(ANNUAL_SUBSCRIPTION_PRICE, 50000);
  assert.deepEqual(
    SUBSCRIPTION_PLANS.map((p) => [p.id, p.price, p.durationDays]),
    [
      ['1m', 4900, 30],
      ['1y', 50000, 365],
    ],
  );

  // Verify annual discount calculation: 4900 * 12 = 58800 vs 50000 => 8800 F saved (-15%), 4167 F/mois
  const savings = computeAnnualSavings();
  assert.equal(savings.annualFullPrice, 58800);
  assert.equal(savings.annualPrice, 50000);
  assert.equal(savings.savingsAmount, 8800);
  assert.equal(savings.discountPercent, 15);
  assert.equal(savings.effectiveMonthlyPrice, 4167);

  // Day 1 of 30-day (1-month) trial
  const s1 = computeSubscriptionStatus(new Date(start).toISOString(), undefined, start + dayMs);
  assert.equal(s1.status, 'trial');
  assert.equal(s1.daysLeft, 29);
  assert.equal(s1.isAccessAllowed, true);

  // Day 31: trial expired
  const sExpired = computeSubscriptionStatus(
    new Date(start).toISOString(),
    undefined,
    start + 31 * dayMs,
  );
  assert.equal(sExpired.status, 'expired');
  assert.equal(sExpired.daysLeft, 0);
  assert.equal(sExpired.isAccessAllowed, false);

  // Renew 1 month after expiration
  const firstPeriod = calculateSubscriptionExpiry(null, '1m', start + 31 * dayMs);
  const sActive = computeSubscriptionStatus(
    new Date(start).toISOString(),
    { plan: '1m', expiresAt: firstPeriod.periodEnd, history: [] },
    start + 33 * dayMs,
  );
  assert.equal(sActive.status, 'active');
  assert.equal(sActive.isAccessAllowed, true);
  assert.equal(sActive.daysLeft, 28);

  // Renew 1 year early -> extends from previous periodEnd!
  const renewed = calculateSubscriptionExpiry(firstPeriod.periodEnd, '1y', start + 33 * dayMs);
  assert.equal(
    Math.round((Date.parse(renewed.periodEnd) - Date.parse(firstPeriod.periodEnd)) / dayMs),
    365,
  );

  // Phone validation
  assert.equal(validateSubscriptionPhone('mtn_momo', '', 'fr') !== null, true);
  assert.equal(validateSubscriptionPhone('mtn_momo', '691234567', 'fr'), null);
  assert.equal(validateSubscriptionPhone('tap_pay', '', 'fr'), null);
});

test('normalizeAdminEmail and validateAdminEmail enforce valid normalized emails', () => {
  assert.equal(normalizeAdminEmail('  Grace.Tailor@Gmail.COM '), 'grace.tailor@gmail.com');
  assert.equal(validateAdminEmail('grace@gmail.com', 'fr'), null);
  assert.equal(validateAdminEmail('  ADMIN@EXAMPLE.ORG  ', 'en'), null);
  assert.equal(validateAdminEmail('', 'fr'), 'Adresse e-mail invalide.');
  assert.equal(validateAdminEmail('not-an-email', 'fr'), 'Adresse e-mail invalide.');
  assert.equal(validateAdminEmail('user@domain', 'fr'), 'Adresse e-mail invalide.');
  assert.equal(validateAdminEmail(`${'a'.repeat(160)}@example.com`, 'fr'), 'Adresse e-mail invalide.');
});

test('monthly work history resets per month and breaks down creators', () => {
  const orders: TailorOrder[] = [
    {
      ...sampleOrder,
      id: '10',
      createdByName: 'Paul',
      hist: [
        { v: 10000, m: '2026-01' },
        { v: 5000, m: '2026-02' },
      ],
    },
    {
      ...sampleOrder,
      id: '11',
      createdByName: '',
      hist: [{ v: 20000, m: '2026-02' }],
    },
  ];
  const history = computeMonthlyWorkHistory(orders, 'fr', '2026-03');
  assert.equal(history[0].monthKey, '2026-03');
  assert.equal(history[0].totalCollected, 0);
  const feb = history.find((h) => h.monthKey === '2026-02');
  assert.ok(feb);
  assert.equal(feb.totalCollected, 25000);
  assert.equal(feb.ordersCount, 2);
  assert.match(formatMonthLabel('2026-02', 'fr'), /février|Février/);
});

test('employee identifier normalization and validation', () => {
  assert.equal(normalizeEmployeeIdentifier('  Paul.Atelier  '), 'paul.atelier');
  assert.equal(
    validateEmployeeInput({ name: 'Paul', identifier: 'paul1', pin: '1234', requirePin: true }),
    null,
  );
  assert.ok(
    validateEmployeeInput({ name: '', identifier: 'paul1', pin: '1234', requirePin: true }),
  );
  assert.ok(
    validateEmployeeInput({ name: 'Paul', identifier: 'a', pin: '1234', requirePin: true }),
  );
  assert.ok(
    validateEmployeeInput({ name: 'Paul', identifier: 'paul1', pin: '12', requirePin: true }),
  );
});

test('multi-piece garment helpers and receipt attribution', () => {
  assert.equal(createDefaultPieceNames(3, 'fr').length, 3);
  assert.equal(createDefaultPieceNames(4, 'fr').length, 4);

  const pieces = sanitizePieces([
    { id: 'p1', name: 'Grand boubou', qty: 1, m: { 'Tour de poitrine': '110' } },
    { id: 'p2', name: 'Chemise', qty: 1, m: { 'Longueur de manche': '62' } },
    { id: 'p3', name: 'Pantalon', qty: 2, m: { 'Longueur du pantalon': '104' } },
  ]);
  assert.equal(pieces.length, 3);
  assert.equal(countOrderPieces({ quantity: 1, pieces }), 4);
  assert.equal(countOrderPieces({ quantity: 100, pieces: [] }), 100);

  const multiOrder: TailorOrder = {
    ...sampleOrder,
    habit: 'Boubou complet',
    pieces,
    createdByName: 'Moussa',
    dernier: { v: 10000, j: '22/12/2026', par: 'Clarisse' },
  };
  const receipt = buildReceiptMessage(multiOrder, 'Couture Grâce', 'fr', '22/12/2026');
  assert.match(receipt, /Grand boubou/);
  assert.match(receipt, /2x Pantalon/);
  assert.match(receipt, /Accepté par : Moussa/);
  assert.match(receipt, /Encaissé par : Clarisse/);
});

test('group lot validation, progress calculation, and WhatsApp summary', () => {
  assert.equal(
    validateLotInput({
      title: 'Mariage Amina & Paul',
      clientName: 'Amina',
      totalPieces: 50,
      totalPrice: 10_000_000,
      paidAmount: 4_000_000,
      dueDate: '2027-02-14',
    }),
    null,
  );
  assert.ok(
    validateLotInput({
      title: 'Mariage',
      clientName: 'Amina',
      totalPieces: 50,
      totalPrice: 1_000_000,
      paidAmount: 2_000_000,
      dueDate: '2027-02-14',
    }),
  );

  const lot: LotOrder = {
    id: '1',
    title: 'Mariage Amina & Paul',
    eventType: 'mariage',
    clientName: 'Amina Bello',
    clientPhone: '691234567',
    totalPieces: 50,
    totalPrice: 10_000_000,
    paidAmount: 4_000_000,
    dueDate: '2027-02-14',
    notes: 'Bazin blanc',
    members: [
      {
        id: 'm1',
        nom: 'Paul',
        pieces: [{ id: 'p1', name: 'Veste', qty: 1, m: { 'Tour de poitrine': '102' } }],
        ready: true,
        livre: false,
      },
      {
        id: 'm2',
        nom: 'Amina',
        pieces: [{ id: 'p2', name: 'Robe', qty: 2, m: { 'Tour de taille': '72' } }],
        ready: true,
        livre: true,
      },
    ],
    payments: [],
  };

  const prog = computeLotProgress(lot);
  assert.equal(prog.membersCount, 2);
  assert.equal(prog.measuredPieces, 3);
  assert.equal(prog.deliveredMembers, 1);
  assert.equal(prog.readyMembers, 1);
  assert.equal(prog.balance, 6_000_000);
  assert.equal(prog.paidPercent, 40);

  const msg = buildLotWhatsAppMessage(lot, { name: 'Atelier Grâce', phone: '699001122' }, 'fr');
  assert.match(msg, /Mariage Amina & Paul/);
  assert.match(msg, /10 000 000 F/);
  assert.match(msg, /6 000 000 F/);
  assert.match(msg, /2 mesurés, 1 livrés/);
});

test('diffDaysISO and formatLeadTimeLabel compute exact lead time across months and DST', () => {
  assert.equal(diffDaysISO('2026-12-20', '2026-12-20'), 0);
  assert.equal(diffDaysISO('2026-12-20', '2026-12-27'), 7);
  assert.equal(diffDaysISO('2026-10-24', '2026-11-02'), 9);
  assert.equal(diffDaysISO('2026-03-07', '2026-03-09'), 2);
  assert.equal(diffDaysISO('2026-12-28', '2026-12-20'), -8);
  assert.equal(diffDaysISO('2026-02-30', '2026-03-02'), null);
  assert.equal(diffDaysISO('invalid', '2026-12-20'), null);

  assert.equal(formatLeadTimeLabel(0, 'fr'), 'Même jour');
  assert.equal(formatLeadTimeLabel(1, 'fr'), '1 jour');
  assert.equal(formatLeadTimeLabel(7, 'fr'), '7 jours');
  assert.equal(formatLeadTimeLabel(1, 'en'), '1 day');
  assert.equal(formatLeadTimeLabel(3, 'en'), '3 days');
});

test('validateOrderInput enforces reception date before or equal to delivery date', () => {
  const base = {
    nom: 'Amina',
    tel: '691234567',
    habit: 'Robe',
    prix: 20000,
    paye: 5000,
    date: '2026-12-28',
    m: {},
    autres: '',
  };

  // Legacy order without dateReception remains valid
  assert.equal(validateOrderInput(base, 'fr'), null);
  // Same-day and normal lead time are valid
  assert.equal(validateOrderInput({ ...base, dateReception: '2026-12-28' }, 'fr'), null);
  assert.equal(validateOrderInput({ ...base, dateReception: '2026-12-20' }, 'fr'), null);
  // Delivery before reception is rejected
  assert.equal(
    validateOrderInput({ ...base, dateReception: '2026-12-30' }, 'fr'),
    'La date de livraison ne peut pas être antérieure à la date de réception.',
  );
  // Invalid reception date string is rejected
  assert.equal(
    validateOrderInput({ ...base, dateReception: '2026-02-31' }, 'fr'),
    'La date de réception est invalide.',
  );
});

test('receipt message and backup JSON preserve dateReception and lead time', () => {
  const orderWithRec: TailorOrder = {
    ...sampleOrder,
    dateReception: '2026-12-13',
    date: '2026-12-20',
  };
  const msg = buildReceiptMessage(orderWithRec, 'Atelier Grâce', 'fr', '13/12/2026');
  assert.match(msg, /Date de réception : 13\/12\/2026/);
  assert.match(msg, /À livrer le 20\/12\/2026 \(Délai : 7 jours\)/);

  const backup = parseBackupJson(
    JSON.stringify({ lang: 'fr', atelier: 'Atelier Grâce', cmd: [orderWithRec] }),
  );
  assert.ok(backup);
  assert.equal(backup.cmd[0].dateReception, '2026-12-13');
  assert.equal(backup.cmd[0].date, '2026-12-20');
});

test('garment type quick filter matches habit, accents, multi-piece names, and counts', () => {
  const orders: TailorOrder[] = [
    { ...sampleOrder, id: 'g1', nom: 'Amina', habit: 'Robe de mariée wax' },
    { ...sampleOrder, id: 'g2', nom: 'Samuel', habit: 'Ensemble boubou brodé' },
    { ...sampleOrder, id: 'g3', nom: 'Jean', habit: 'Chemisier blanc coton' },
    {
      ...sampleOrder,
      id: 'g4',
      nom: 'Paul',
      habit: 'Tenue complète 2 pièces',
      pieces: [
        { id: 'p1', name: 'Chemise', qty: 1, m: {} },
        { id: 'p2', name: 'Pantalon', qty: 1, m: {} },
      ],
    },
  ];

  assert.equal(matchesGarmentType(orders[0], 'robe'), true);
  assert.equal(matchesGarmentType(orders[1], 'boubou'), true);
  assert.equal(matchesGarmentType(orders[2], 'chemise'), true);
  assert.equal(matchesGarmentType(orders[3], 'chemise'), true);
  assert.equal(matchesGarmentType(orders[3], 'pantalon'), true);
  assert.equal(matchesGarmentType(orders[0], 'costume'), false);

  const byBoubou = filterOrders(orders, '', 'all', '2026-12-25', 'boubou');
  assert.deepEqual(byBoubou.map((o) => o.id), ['g2']);

  const byChemise = filterOrders(orders, '', 'all', '2026-12-25', 'chemise');
  assert.deepEqual(byChemise.map((o) => o.id), ['g3', 'g4']);

  const available = getAvailableGarmentTypes(orders);
  const byId = Object.fromEntries(available.map((x) => [x.id, x.count]));
  assert.equal(byId.boubou, 1);
  assert.equal(byId.chemise, 2);
  assert.equal(byId.costume, 0);
  assert.equal(byId.robe, 1);
  assert.equal(byId.pantalon, 1);
  assert.equal('jupe' in byId, false);
});

test('custom garment categories support Kaftan and exact-phrase filtering like Boubou grand boubou', () => {
  const orders: TailorOrder[] = [
    { ...sampleOrder, id: 'c1', nom: 'Ibrahim', habit: 'Boubou simple' },
    { ...sampleOrder, id: 'c2', nom: 'Ousmane', habit: 'Boubou grand boubou brodé' },
    { ...sampleOrder, id: 'c3', nom: 'Moussa', habit: 'Kaftan blanc' },
  ];

  // Built-in Kaftan category works out of the box
  assert.equal(matchesGarmentType(orders[2], 'kaftan'), true);
  assert.equal(matchesGarmentType(orders[0], 'kaftan'), false);

  // Rejects too-short and duplicate built-in labels
  assert.ok(buildCustomGarmentCategory('a').error);
  assert.ok(buildCustomGarmentCategory('Kaftan').error);

  // Creates custom category with exact-phrase matching
  const created = buildCustomGarmentCategory('Boubou grand boubou');
  assert.equal(created.error, null);
  assert.ok(created.category);

  // Rejects duplicate custom category
  assert.ok(buildCustomGarmentCategory('boubou grand boubou', [created.category]).error);

  const filtered = filterOrders(
    orders,
    '',
    'all',
    '2026-12-25',
    created.category.id,
    [created.category],
  );
  assert.deepEqual(filtered.map((o) => o.id), ['c2']);

  const available = getAvailableGarmentTypes(orders, [created.category]);
  const customItem = available.find((item) => item.id === created.category!.id);
  assert.ok(customItem);
  assert.equal(customItem.isCustom, true);
  assert.equal(customItem.count, 1);

  const suggestions = getAllGarmentSuggestionLabels([created.category]);
  assert.ok(suggestions.includes('Kaftan'));
  assert.ok(suggestions.includes('Boubou grand boubou'));
});
