/** The platform's own monthly accounts: what came in, what went out. */
import { buildCsvContent } from './adminExport';

export const EXPENSE_CATEGORIES = ['agent', 'internet', 'publicite', 'autre'] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  agent: 'Agent',
  internet: 'Internet',
  publicite: 'Publicité',
  autre: 'Autre',
};

export interface NewExpense {
  label: string;
  category: ExpenseCategory;
  amount: number;
  /** YYYY-MM-DD */
  spentOn: string;
}

export interface Expense extends NewExpense {
  id: number;
}

export interface IncomeRow {
  plan: string;
  label: string;
  count: number;
  total: number;
}

export interface AgentDue {
  agentId: number;
  name: string;
  accounts: number;
  due: number;
  paid: number;
}

export interface MonthFinance {
  monthKey: string;
  income: IncomeRow[];
  expenses: Expense[];
  agents: AgentDue[];
  totalIn: number;
  totalOut: number;
  balance: number;
}

const MAX_AMOUNT = 100_000_000;
const MAX_LABEL = 80;
const PLAN_LABELS: Record<string, string> = {
  reg: 'Inscriptions',
  '1m': 'Abonnements 1 mois',
  '6m': 'Abonnements 6 mois',
  '1y': 'Abonnements 1 an',
};

export function isMonthKey(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function parseExpense(
  input: unknown,
): { ok: true; value: NewExpense } | { ok: false; error: string } {
  const body = (input ?? {}) as Record<string, unknown>;
  const label = typeof body.label === 'string' ? body.label.trim() : '';
  const amount = typeof body.amount === 'number' ? body.amount : Number.NaN;
  const spentOn = typeof body.spentOn === 'string' ? body.spentOn : '';
  const category = EXPENSE_CATEGORIES.find((c) => c === body.category);

  if (!label || label.length > MAX_LABEL) {
    return { ok: false, error: 'Indiquez pour quoi (80 lettres au plus).' };
  }
  if (!Number.isInteger(amount) || amount < 1 || amount > MAX_AMOUNT) {
    return { ok: false, error: 'Montant invalide.' };
  }
  if (!category) return { ok: false, error: 'Choisissez une catégorie.' };
  if (!isRealDate(spentOn)) return { ok: false, error: 'Date invalide.' };
  return { ok: true, value: { label, category, amount, spentOn } };
}

export function summarizeIncome(payments: readonly { plan: string; amount: number }[]): IncomeRow[] {
  const byPlan = new Map<string, IncomeRow>();
  for (const { plan, amount } of payments) {
    if (amount <= 0) continue;
    const row = byPlan.get(plan) ?? { plan, label: PLAN_LABELS[plan] ?? plan, count: 0, total: 0 };
    byPlan.set(plan, { ...row, count: row.count + 1, total: row.total + amount });
  }
  return [...byPlan.values()].sort((a, b) => b.total - a.total);
}

export function buildMonthFinance(input: {
  monthKey: string;
  payments: readonly { plan: string; amount: number }[];
  expenses: readonly Expense[];
  agents: readonly AgentDue[];
}): MonthFinance {
  const income = summarizeIncome(input.payments);
  const totalIn = income.reduce((sum, row) => sum + row.total, 0);
  const totalOut = input.expenses.reduce((sum, e) => sum + e.amount, 0);
  return {
    monthKey: input.monthKey,
    income,
    expenses: [...input.expenses],
    agents: [...input.agents],
    totalIn,
    totalOut,
    balance: totalIn - totalOut,
  };
}

export function financeCsv(finance: MonthFinance): string {
  return buildCsvContent(
    ['Date', 'Quoi', 'Catégorie', 'Entrée', 'Sortie'],
    [
      ...finance.income.map((r) => [finance.monthKey, `${r.label} (${r.count})`, '', r.total, '']),
      ...finance.expenses.map((e) => [e.spentOn, e.label, CATEGORY_LABELS[e.category], '', e.amount]),
      ['', 'Total', '', finance.totalIn, finance.totalOut],
    ],
  );
}
