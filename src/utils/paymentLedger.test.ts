import assert from 'node:assert/strict';
import test from 'node:test';
import { filterReceipts, totalReceived, type LedgerReceipt } from './paymentLedger';

const receipt = (change: Partial<LedgerReceipt>): LedgerReceipt => ({
  id: '1',
  provider: 'mtn_momo',
  transactionId: 'AB123',
  amount: 1500,
  senderPhone: '677000000',
  status: 'matched',
  receivedAt: '2026-12-15T10:00:00Z',
  matchedAt: null,
  ...change,
});

const all = [
  receipt({}),
  receipt({ id: '2', provider: 'orange_money', transactionId: 'MP999', amount: 4900, status: 'unmatched' }),
  receipt({ id: '3', receivedAt: '2026-11-15T10:00:00Z', status: 'ignored' }),
];

test('filters by month, operator and transaction number or phone', () => {
  const ids = (filter: Parameters<typeof filterReceipts>[1]) => filterReceipts(all, filter).map((r) => r.id);
  assert.deepEqual(ids({ query: '', provider: 'all', month: '2026-12' }), ['1', '2']);
  assert.deepEqual(ids({ query: 'mp9', provider: 'all', month: '' }), ['2']);
  assert.deepEqual(ids({ query: '677', provider: 'mtn_momo', month: '' }), ['1', '3']);
});

test('does not count ignored messages in the total', () => {
  assert.equal(totalReceived(all), 6400);
});
