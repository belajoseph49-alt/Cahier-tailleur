/**
 * Monthly accounts of the platform. The expense table is created on first use,
 * because this project has no migration step on the server.
 */
import { and, gte, inArray, lt, sql } from 'drizzle-orm';
import { db } from './index';
import { subscriptionPayments } from './schema';
import { listFieldAgentsForAdmin } from './fieldAgents';
import {
  buildMonthFinance,
  type AgentDue,
  type Expense,
  type MonthFinance,
  type NewExpense,
} from '../utils/finance';

let tableReady: Promise<void> | null = null;

async function createTable(): Promise<void> {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS platform_expenses (
      id serial PRIMARY KEY,
      label text NOT NULL,
      category text NOT NULL,
      amount integer NOT NULL CHECK (amount > 0),
      spent_on text NOT NULL,
      agent_id integer,
      pay_month text,
      created_by text NOT NULL DEFAULT '',
      created_at timestamp NOT NULL DEFAULT now()
    )`);
  // One salary line per agent and per month: a second click cannot pay twice.
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS platform_expenses_agent_month_uidx
    ON platform_expenses (agent_id, pay_month) WHERE agent_id IS NOT NULL`);
}

function ensureTable(): Promise<void> {
  tableReady ??= createTable().catch((error) => {
    tableReady = null;
    throw error;
  });
  return tableReady;
}

type ExpenseRow = {
  id: number;
  label: string;
  category: string;
  amount: number;
  spent_on: string;
  agent_id: number | null;
  pay_month: string | null;
};

async function expenseRows(monthKey: string): Promise<ExpenseRow[]> {
  await ensureTable();
  const result = await db.execute<ExpenseRow>(sql`
    SELECT id, label, category, amount, spent_on, agent_id, pay_month
    FROM platform_expenses
    WHERE spent_on LIKE ${`${monthKey}-%`} OR pay_month = ${monthKey}
    ORDER BY spent_on DESC, id DESC`);
  return result.rows;
}

async function confirmedPayments(monthKey: string) {
  const start = new Date(`${monthKey}-01T00:00:00Z`);
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1);
  return db
    .select({ plan: subscriptionPayments.plan, amount: subscriptionPayments.amount })
    .from(subscriptionPayments)
    .where(
      and(
        inArray(subscriptionPayments.status, ['confirmed_auto', 'confirmed_admin']),
        gte(subscriptionPayments.createdAt, start),
        lt(subscriptionPayments.createdAt, end),
      ),
    );
}

export async function getMonthFinance(monthKey: string): Promise<MonthFinance> {
  const [payments, rows, agentData] = await Promise.all([
    confirmedPayments(monthKey),
    expenseRows(monthKey),
    listFieldAgentsForAdmin(monthKey),
  ]);
  // Money leaves in the month it was spent; a salary is due for the month worked.
  const expenses: Expense[] = rows
    .filter((r) => r.spent_on.startsWith(monthKey))
    .map((r) => ({
      id: r.id,
      label: r.label,
      category: r.category as Expense['category'],
      amount: r.amount,
      spentOn: r.spent_on,
    }));
  const agents: AgentDue[] = agentData.agents
    .map((a) => ({
      agentId: a.id,
      name: a.name,
      accounts: a.monthCount,
      due: a.compensation.totalPay,
      paid: rows
        .filter((r) => r.agent_id === a.id && r.pay_month === monthKey)
        .reduce((sum, r) => sum + r.amount, 0),
    }))
    .filter((a) => a.accounts > 0 || a.paid > 0);
  return buildMonthFinance({ monthKey, payments, expenses, agents });
}

export async function addExpense(expense: NewExpense, createdBy: string): Promise<void> {
  await ensureTable();
  await db.execute(sql`
    INSERT INTO platform_expenses (label, category, amount, spent_on, created_by)
    VALUES (${expense.label}, ${expense.category}, ${expense.amount}, ${expense.spentOn}, ${createdBy})`);
}

/** Records a salary the administrator has already sent. The amount comes from the server. */
export async function recordAgentPay(
  agentId: number,
  monthKey: string,
  createdBy: string,
): Promise<'recorded' | 'already_paid' | 'nothing_due'> {
  const agent = (await getMonthFinance(monthKey)).agents.find((a) => a.agentId === agentId);
  if (!agent || agent.due <= 0) return 'nothing_due';
  if (agent.paid > 0) return 'already_paid';
  const result = await db.execute(sql`
    INSERT INTO platform_expenses (label, category, amount, spent_on, agent_id, pay_month, created_by)
    VALUES (${`Agent ${agent.name} : ${agent.accounts} ateliers`}, 'agent', ${agent.due},
      ${new Date().toISOString().slice(0, 10)}, ${agentId}, ${monthKey}, ${createdBy})
    ON CONFLICT DO NOTHING`);
  return result.rowCount ? 'recorded' : 'already_paid';
}
