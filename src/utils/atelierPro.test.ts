import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildExpensesCsv,
  buildOrdersCsv,
  computeDailyAtelierAlerts,
  computeMonthlyFinance,
  computeNetOrderTotal,
  computeOrderFinancials,
  computeWorkerPayroll,
  encodeCode39Bars,
  escapeCsvCell,
  estimateFabricLength,
  formatCurrencyValue,
  generateTrackingCode,
  hasAnyAtelierProData,
  isSafeAudioDataUrl,
  isSafeSketchDataUrl,
  readCurrency,
  readOrderMetaMap,
  resolveOrderStage,
  sanitizeAtelierProSnapshot,
  sanitizeExpensesList,
  sanitizeMeasurementHistoryMap,
  sanitizeStockItemsList,
  sanitizeWorkerAdvancesList,
  setActiveCurrency,
  writeExpenses,
  writeOrderMetaMap,
  type StorageLike,
} from './atelierPro.ts';
import { ATELIER_DIC } from './i18nAtelier.ts';
import { isSafePublicHttpsUrl, sanitizeApkDownloadUrl } from './installLink.ts';

function memoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

test('currency selection persists and formats prefix/suffix symbols accurately', () => {
  const store = memoryStorage();
  assert.equal(readCurrency(store), 'XAF');
  setActiveCurrency('EUR', store);
  assert.equal(readCurrency(store), 'EUR');
  assert.equal(formatCurrencyValue(25000, 'EUR'), '25 000 €');
  assert.equal(formatCurrencyValue(25000, 'NGN'), '₦ 25 000');
  assert.equal(formatCurrencyValue(25000, 'XAF'), '25 000 F');
  setActiveCurrency('XAF', store);
});

test('workflow stage resolution and net order total handle discounts and SAV costs', () => {
  assert.equal(resolveOrderStage(undefined, false), 'recu');
  assert.equal(resolveOrderStage({ stage: 'couture' }, false), 'couture');
  assert.equal(resolveOrderStage({ stage: 'couture' }, true), 'livre');
  assert.equal(
    computeNetOrderTotal(30000, {
      discount: 5000,
      alterations: [{ id: 'a1', date: '2026-12-25', note: 'Ourlet', cost: 2000, status: 'ouverte' }],
    }),
    27000,
  );
  assert.match(generateTrackingCode('ord-1'), /^CT-[0-9A-Z]{4}$/);
});

test('monthly finance calculates expenses, net profit, and margin percent', () => {
  const result = computeMonthlyFinance(
    120000,
    [
      { id: '1', label: 'Fil', category: 'fil_mercerie', amount: 20000, date: '2026-12-05', monthKey: '2026-12' },
      { id: '2', label: 'Loyer', category: 'loyer_elec', amount: 40000, date: '2026-12-10', monthKey: '2026-12' },
      { id: '3', label: 'Ancien', category: 'autre', amount: 50000, date: '2026-11-10', monthKey: '2026-11' },
    ],
    '2026-12',
  );
  assert.equal(result.expenses, 60000);
  assert.equal(result.netProfit, 60000);
  assert.equal(result.marginPercent, 50);
});

test('worker payroll aggregates piece-rate earnings and advances accurately', () => {
  const summary = computeWorkerPayroll(
    [
      { id: 'o1', livre: true },
      { id: 'o2', livre: false },
      { id: 'o3', livre: false },
    ],
    {
      o1: { assignedTo: 'Paul', workerPay: 5000 },
      o2: { assignedTo: 'Paul', stage: 'pret', workerPay: 4000 },
      o3: { assignedTo: 'Paul', stage: 'couture', workerPay: 3000 },
    },
    [{ id: 'a1', workerName: 'Paul', amount: 3000, date: '2026-12-20' }],
  );
  assert.equal(summary.length, 1);
  assert.equal(summary[0].doneOrders, 2);
  assert.equal(summary[0].activeOrders, 1);
  assert.equal(summary[0].totalEarned, 9000);
  assert.equal(summary[0].totalAdvances, 3000);
  assert.equal(summary[0].balanceDue, 6000);
});

test('yardage estimator, barcode generator, alerts, and CSV export produce valid output', () => {
  const est = estimateFabricLength('grand_boubou', 'XL', 115);
  assert.ok(est.meters >= 7);
  assert.ok(est.yards >= 7.5);
  assert.ok(est.pagnes >= 2);

  const bc = encodeCode39Bars('CT-4A9Z');
  assert.ok(bc.bars.length > 20);
  assert.ok(bc.width > 100);

  const alerts = computeDailyAtelierAlerts(
    [
      { id: 'o1', date: '2026-12-24', livre: false },
      { id: 'o2', date: '2026-12-26', livre: false },
    ],
    {
      o1: { stage: 'pret', fittingDate: '2026-12-25', alterations: [{ id: 's1', date: '2026-12-25', note: 'Col', cost: 0, status: 'ouverte' }] },
    },
    [{ id: 'st1', name: 'Fil noir', category: 'mercerie', qty: 1, unit: 'bobines', minAlert: 2, unitCost: 500 }],
    '2026-12-25',
    '2026-12-26',
  );
  assert.equal(alerts.lateDeliveries, 1);
  assert.equal(alerts.tomorrowDeliveries, 1);
  assert.equal(alerts.fittingsSoon, 1);
  assert.equal(alerts.readyToPickup, 1);
  assert.equal(alerts.openAlterations, 1);
  assert.equal(alerts.lowStockCount, 1);

  const csvOrders = buildOrdersCsv(
    [{ id: 'o1', nom: 'Amina', tel: '690000000', habit: 'Kaba', prix: 20000, paye: 10000, date: '2026-12-30', livre: false }],
    { o1: { discount: 2000, fabricType: 'Wax' } },
    'XAF',
  );
  assert.ok(csvOrders.startsWith('\uFEFFCode;'));
  assert.ok(csvOrders.includes(';8000'));

  const csvExp = buildExpensesCsv(
    [{ id: 'e1', label: 'Zip', category: 'fil_mercerie', amount: 1500, date: '2026-12-25', monthKey: '2026-12' }],
    'EUR',
  );
  assert.ok(csvExp.includes('Montant (EUR)'));
});

test('CSV export neutralizes spreadsheet formula prefixes', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell('+cmd|calc'), "'+cmd|calc");
  assert.equal(escapeCsvCell('-2+3'), "'-2+3");
  assert.equal(escapeCsvCell('@evil'), "'@evil");
  assert.equal(escapeCsvCell('\t=1+1'), `"\t=1+1"`.replace('"\t', `"'${'\t'}`));
  const csv = buildOrdersCsv(
    [{ id: 'o1', nom: '=HYPERLINK("http://x")', tel: '+237690000000', habit: 'Kaba', prix: 10000, paye: 0, date: '2026-12-30', livre: false }],
    {},
    'XAF',
  );
  assert.ok(csv.includes(`"'=HYPERLINK(""http://x"")"`));
  assert.ok(csv.includes(`"'+237690000000"`) || csv.includes(`;'+237690000000;`));
});

test('financial breakdown reconciles discounts and paid SAV supplements safely', () => {
  // Discount larger than base price clamps to 0
  const over = computeOrderFinancials(10000, 0, { discount: 15000 });
  assert.equal(over.netTotal, 0);
  assert.equal(over.netBalance, 0);
  assert.equal(over.payableNow, 0);

  // Discount lowers payableNow so client cannot overpay base order
  const disc = computeOrderFinancials(20000, 5000, { discount: 2000 });
  assert.equal(disc.netTotal, 18000);
  assert.equal(disc.baseBalance, 15000);
  assert.equal(disc.netBalance, 13000);
  assert.equal(disc.payableNow, 13000);
  assert.equal(disc.savDueOnly, 0);

  // Paid SAV on an already-paid base order surfaces savDueOnly without breaking base payment cap
  const sav = computeOrderFinancials(20000, 20000, {
    alterations: [{ id: 's1', date: '2026-12-25', note: 'Manches', cost: 3000, status: 'ouverte' }],
  });
  assert.equal(sav.netTotal, 23000);
  assert.equal(sav.baseBalance, 0);
  assert.equal(sav.netBalance, 3000);
  assert.equal(sav.payableNow, 0);
  assert.equal(sav.savDueOnly, 3000);
});

test('media validators, meta sanitization, and storage quota failures behave safely', () => {
  assert.equal(isSafeAudioDataUrl('data:audio/webm;codecs=opus;base64,QUJD'), true);
  assert.equal(isSafeAudioDataUrl('javascript:alert(1)'), false);
  assert.equal(isSafeAudioDataUrl('data:text/html;base64,PHNjcmlwdD4='), false);
  assert.equal(isSafeSketchDataUrl('data:image/jpeg;base64,QUJD'), true);
  assert.equal(isSafeSketchDataUrl('data:image/svg+xml;base64,PHN2Zz4='), false);

  const store = memoryStorage();
  store.setItem(
    'ct_order_meta_v1',
    JSON.stringify({
      o1: {
        stage: 'couture',
        voiceNote: 'javascript:alert(1)',
        annotatedPhoto: 'data:image/svg+xml;base64,PHN2Zz4=',
        discount: -50,
      },
      __proto__: { polluted: true },
    }),
  );
  const meta = readOrderMetaMap(store);
  assert.equal(meta.o1.stage, 'couture');
  assert.equal(meta.o1.voiceNote, undefined);
  assert.equal(meta.o1.annotatedPhoto, undefined);
  assert.equal(meta.o1.discount, undefined);
  assert.equal(Object.prototype.hasOwnProperty.call(meta, '__proto__'), false);

  const fullStore: StorageLike = {
    getItem: () => null,
    setItem: () => {
      throw new Error('QuotaExceededError');
    },
  };
  assert.equal(writeOrderMetaMap({ o1: { stage: 'coupe' } }, fullStore), false);
  assert.equal(writeExpenses([], fullStore), false);
});

test('empty order date is not falsely counted as late in morning alerts', () => {
  const alerts = computeDailyAtelierAlerts(
    [{ id: 'o-empty', date: '', livre: false }],
    {},
    [],
    '2026-12-25',
    '2026-12-26',
  );
  assert.equal(alerts.lateDeliveries, 0);
});

test('APK remote URL validator enforces public HTTPS and rejects local/internal targets', () => {
  assert.equal(sanitizeApkDownloadUrl('/downloads/cahier-du-tailleur.apk'), '/downloads/cahier-du-tailleur.apk');
  assert.equal(sanitizeApkDownloadUrl('/downloads/../etc/passwd'), '');
  assert.equal(sanitizeApkDownloadUrl('https://github.com/user/repo/releases/latest/download/app.apk'), 'https://github.com/user/repo/releases/latest/download/app.apk');
  assert.equal(sanitizeApkDownloadUrl('http://github.com/user/repo/app.apk'), '');
  assert.equal(sanitizeApkDownloadUrl('https://127.0.0.1/app.apk'), '');
  assert.equal(sanitizeApkDownloadUrl('https://169.254.169.254/latest/meta-data/'), '');
  assert.equal(sanitizeApkDownloadUrl('https://192.168.1.10/app.apk'), '');
  assert.equal(sanitizeApkDownloadUrl('https://localhost:3000/app.apk'), '');
  assert.equal(isSafePublicHttpsUrl('https://user:pass@example.com/a.apk'), false);
  assert.equal(isSafePublicHttpsUrl('https://[::1]/a.apk'), false);
});

test('cloud sync and JSON backup sanitizers strip unsafe data and preserve valid records', () => {
  const expenses = sanitizeExpensesList([
    { id: 'e1', label: 'Fil doré', category: 'fil_mercerie', amount: 2500, date: '2026-12-20', monthKey: '2026-12' },
    { id: 'bad1', label: '', amount: 500 },
    { id: 'bad2', label: 'Neg', amount: -100 },
  ]);
  assert.equal(expenses.length, 1);
  assert.equal(expenses[0].label, 'Fil doré');

  const stock = sanitizeStockItemsList([
    { id: 's1', name: 'Wax', category: 'tissu', qty: 4, unit: 'yards', minAlert: 2, unitCost: 3000 },
    { id: 's2', name: 'Bad', category: 'invalid_cat', qty: -5, unit: 'invalid_unit', minAlert: -1, unitCost: -200 },
  ]);
  assert.equal(stock.length, 2);
  assert.equal(stock[1].category, 'tissu');
  assert.equal(stock[1].unit, 'm');
  assert.equal(stock[1].qty, 0);
  assert.equal(stock[1].unitCost, 0);

  const advances = sanitizeWorkerAdvancesList([
    { id: 'a1', workerName: 'Moussa', amount: 5000, date: '2026-12-19', note: 'Transport' },
    { id: 'a2', workerName: 'Zero', amount: 0, date: '2026-12-19' },
  ]);
  assert.equal(advances.length, 1);

  const history = sanitizeMeasurementHistoryMap({
    'amina|690000': [{ date: '2026-12-01', values: { ep: '42', poit: '96' }, label: 'Kaba' }],
    __proto__: [{ date: '2026-12-01', values: { a: '1' } }],
  });
  assert.equal(Object.keys(history).length, 1);
  assert.equal(Object.prototype.hasOwnProperty.call(history, '__proto__'), false);

  const emptySnap = sanitizeAtelierProSnapshot({});
  assert.equal(hasAnyAtelierProData(emptySnap), false);
  assert.equal(emptySnap.currency, 'XAF');

  const fullSnap = sanitizeAtelierProSnapshot({
    currency: 'EUR',
    orderMeta: { o1: { stage: 'pret', voiceNote: 'javascript:alert(1)' } },
    expenses,
    stockItems: stock,
    workerAdvances: advances,
    measurementHistory: history,
  });
  assert.equal(hasAnyAtelierProData(fullSnap), true);
  assert.equal(fullSnap.currency, 'EUR');
  assert.equal(fullSnap.orderMeta.o1.voiceNote, undefined);
});

test('ATELIER_DIC has exactly 18 non-empty translations for every key', () => {
  const entries = Object.entries(ATELIER_DIC);
  assert.ok(entries.length >= 120);
  for (const [key, tuple] of entries) {
    assert.equal(tuple.length, 18, `Key "${key}" must have 18 language entries`);
    tuple.forEach((val, idx) => {
      assert.equal(
        typeof val === 'string' && val.trim().length > 0,
        true,
        `Key "${key}" index ${idx} must be a non-empty string`,
      );
    });
  }
});

