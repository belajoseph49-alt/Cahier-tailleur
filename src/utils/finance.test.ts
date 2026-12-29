import assert from 'node:assert/strict';
import test from 'node:test';
import { buildMonthFinance, financeCsv, isMonthKey, parseExpense } from './finance';

const valid = { label: 'Hébergement', category: 'internet' as const, amount: 5000, spentOn: '2026-12-05' };

test('accepts a complete expense and trims the label', () => {
  const result = parseExpense({ ...valid, label: '  Hébergement ' });
  assert.deepEqual(result, { ok: true, value: valid });
});

test('refuses wrong amounts, dates, categories and empty labels', () => {
  for (const change of [
    { amount: 0 },
    { amount: 12.5 },
    { amount: '5000' },
    { spentOn: '2026-02-30' },
    { category: 'x' },
    { label: ' ' },
  ]) {
    assert.equal(parseExpense({ ...valid, ...change }).ok, false, JSON.stringify(change));
  }
});

test('totals the month and groups income by formula', () => {
  const finance = buildMonthFinance({
    monthKey: '2026-12',
    payments: [
      { plan: 'reg', amount: 1500 },
      { plan: 'reg', amount: 1500 },
      { plan: '1y', amount: 50000 },
      { plan: '1m', amount: 0 },
    ],
    expenses: [{ id: 1, ...valid }],
    agents: [],
  });
  assert.deepEqual(finance.income.map((r) => [r.plan, r.count, r.total]), [['1y', 1, 50000], ['reg', 2, 3000]]);
  assert.deepEqual([finance.totalIn, finance.totalOut, finance.balance], [53000, 5000, 48000]);
  assert.match(financeCsv(finance), /Total;;53000;5000/);
});

test('recognises a month key', () => {
  assert.equal(isMonthKey('2026-12'), true);
  assert.equal(isMonthKey('2026-13'), false);
});
