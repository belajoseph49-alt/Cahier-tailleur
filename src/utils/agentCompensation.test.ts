import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAgentPortalUrl,
  buildAgentReferralUrl,
  calculateAgentCompensation,
  computeAgentMonthlyJournal,
  groupRecruitedAccountsByDate,
  normalizeAgentCode,
} from './agentCompensation.ts';

test('calculateAgentCompensation tracks progress cleanly below 120 accounts', () => {
  const zero = calculateAgentCompensation(0);
  assert.equal(zero.totalPay, 0);
  assert.equal(zero.extraAccounts, 0);
  assert.equal(zero.remainingForTarget, 120);
  assert.equal(zero.tier, 'en_cours');

  const half = calculateAgentCompensation(60);
  assert.equal(half.progressPercent, 50);
  assert.equal(half.totalPay, 0);
  assert.equal(half.remainingForTarget, 60);

  const almost = calculateAgentCompensation(119);
  assert.equal(almost.totalPay, 0);
  assert.equal(almost.remainingForTarget, 1);
});

test('calculateAgentCompensation pays 50,000 F at 120 accounts and +5,000 F per extra account above 120', () => {
  const exact120 = calculateAgentCompensation(120);
  assert.equal(exact120.baseSalary, 50000);
  assert.equal(exact120.extraAccounts, 0);
  assert.equal(exact120.bonus, 0);
  assert.equal(exact120.totalPay, 50000);
  assert.equal(exact120.tier, 'objectif_120');

  const at121 = calculateAgentCompensation(121);
  assert.equal(at121.baseSalary, 50000);
  assert.equal(at121.extraAccounts, 1);
  assert.equal(at121.bonus, 5000);
  assert.equal(at121.totalPay, 55000);
  assert.equal(at121.tier, 'prime_active');

  const at130 = calculateAgentCompensation(130);
  assert.equal(at130.baseSalary, 50000);
  assert.equal(at130.extraAccounts, 10);
  assert.equal(at130.bonus, 50000);
  assert.equal(at130.totalPay, 100000);

  const at150 = calculateAgentCompensation(150);
  assert.equal(at150.extraAccounts, 30);
  assert.equal(at150.bonus, 150000);
  assert.equal(at150.totalPay, 200000);
});

test('calculateAgentCompensation supports custom per-agent salary and bonus config', () => {
  const custom = calculateAgentCompensation(125, {
    monthlyTarget: 120,
    baseSalary: 60000,
    bonusPerStep: 5000,
  });
  assert.equal(custom.baseSalary, 60000);
  assert.equal(custom.extraAccounts, 5);
  assert.equal(custom.bonus, 25000);
  assert.equal(custom.totalPay, 85000);
});

test('normalizeAgentCode and referral URL helpers sanitize cleanly', () => {
  assert.equal(normalizeAgentCode(' ag-marc 01! '), 'AG-MARC01');
  assert.equal(
    buildAgentReferralUrl('https://tailleur.app/', 'ag-marc01'),
    'https://tailleur.app/?install=1&ref=AG-MARC01',
  );
  assert.equal(
    buildAgentPortalUrl('https://tailleur.app/', 'ag-marc01'),
    'https://tailleur.app/agent?code=AG-MARC01',
  );
});

test('groupRecruitedAccountsByDate and computeAgentMonthlyJournal track daily and monthly goals cleanly', () => {
  const accounts = [
    { id: 1, atelierName: 'Atelier A', email: 'a@t.cm', atelierPhone: '677000001', status: 'trial' as const, createdAt: '2026-12-10T09:00:00.000Z' },
    { id: 2, atelierName: 'Atelier B', email: 'b@t.cm', atelierPhone: '677000002', status: 'trial' as const, createdAt: '2026-12-12T10:00:00.000Z' },
    { id: 3, atelierName: 'Atelier C', email: 'c@t.cm', atelierPhone: '677000003', status: 'active' as const, createdAt: '2026-12-12T11:30:00.000Z' },
    { id: 4, atelierName: 'Atelier D', email: 'd@t.cm', atelierPhone: '677000004', status: 'trial' as const, createdAt: '2026-12-12T15:00:00.000Z' },
    { id: 5, atelierName: 'Atelier E', email: 'e@t.cm', atelierPhone: '677000005', status: 'trial' as const, createdAt: '2026-12-12T17:15:00.000Z' },
  ];
  const groups = groupRecruitedAccountsByDate(accounts, 4);
  assert.equal(groups.length, 2);
  // Newest date first
  assert.equal(groups[0].dateKey, '2026-12-12');
  assert.equal(groups[0].count, 4);
  assert.equal(groups[0].dailyTargetReached, true);
  assert.equal(groups[1].dateKey, '2026-12-10');
  assert.equal(groups[1].count, 1);
  assert.equal(groups[1].dailyTargetReached, false);

  const journal = computeAgentMonthlyJournal(accounts, '2026-12', 4, 5);
  assert.equal(journal.monthCount, 5);
  assert.equal(journal.monthlyTargetReached, true);
  assert.equal(journal.activeDaysCount, 2);
  assert.equal(journal.daysTargetReachedCount, 1);
  assert.equal(journal.remainingForMonthlyTarget, 0);
});
