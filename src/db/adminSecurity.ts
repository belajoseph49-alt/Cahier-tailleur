/**
 * Journal of what administrators changed, and the devices signed in to workshops.
 * The journal table is created on first use: this project has no migration step.
 */
import { desc, eq, gt, sql } from 'drizzle-orm';
import { db } from './index';
import { appSessions, users } from './schema';

const LIST_LIMIT = 100;
let tableReady: Promise<void> | null = null;

async function createTable(): Promise<void> {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS admin_actions (
      id serial PRIMARY KEY,
      admin_email text NOT NULL,
      action text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )`);
}

function ensureTable(): Promise<void> {
  tableReady ??= createTable().catch((error) => {
    tableReady = null;
    throw error;
  });
  return tableReady;
}

export async function logAdminAction(adminEmail: string, action: string): Promise<void> {
  await ensureTable();
  await db.execute(sql`INSERT INTO admin_actions (admin_email, action) VALUES (${adminEmail}, ${action})`);
}

export async function listAdminActions() {
  await ensureTable();
  const result = await db.execute<{ id: number; admin_email: string; action: string; created_at: string }>(sql`
    SELECT id, admin_email, action, created_at FROM admin_actions ORDER BY id DESC LIMIT ${LIST_LIMIT}`);
  return result.rows.map((r) => ({ id: r.id, email: r.admin_email, action: r.action, at: r.created_at }));
}

/** Never returns the session token or its hash. */
export async function listConnectedDevices() {
  return db
    .select({
      id: appSessions.id,
      email: users.email,
      role: appSessions.role,
      lastSeenAt: appSessions.lastSeenAt,
    })
    .from(appSessions)
    .innerJoin(users, eq(users.id, appSessions.userId))
    .where(gt(appSessions.expiresAt, new Date()))
    .orderBy(desc(appSessions.lastSeenAt))
    .limit(LIST_LIMIT);
}

export async function disconnectDevice(sessionId: number): Promise<boolean> {
  const removed = await db.delete(appSessions).where(eq(appSessions.id, sessionId)).returning({ id: appSessions.id });
  return removed.length > 0;
}
