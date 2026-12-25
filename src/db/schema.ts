import { relations } from 'drizzle-orm';
import {
  bigint,
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export interface GarmentPieceRecord {
  id: string;
  name: string;
  qty: number;
  m: Record<string, string>;
  note?: string;
}

export interface LotMemberRecord {
  id: string;
  nom: string;
  tel?: string;
  role?: string;
  pieces: GarmentPieceRecord[];
  ready?: boolean;
  livre?: boolean;
  note?: string;
  measuredByName?: string;
}

export const fieldAgents = pgTable('field_agents', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  code: text('code').notNull().unique(),
  phone: text('phone').notNull().default(''),
  zone: text('zone').notNull().default(''),
  pinHash: text('pin_hash').notNull(),
  active: boolean('active').notNull().default(true),
  monthlyTarget: integer('monthly_target').notNull().default(120),
  dailyTarget: integer('daily_target').notNull().default(5),
  baseSalary: integer('base_salary').notNull().default(50000),
  bonusPerStep: integer('bonus_per_step').notNull().default(5000),
  pinFailedAttempts: integer('pin_failed_attempts').notNull().default(0),
  pinLockedUntil: timestamp('pin_locked_until'),
  createdBy: text('created_by').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  atelierName: text('atelier_name').notNull().default(''),
  atelierLogo: text('atelier_logo').notNull().default(''),
  atelierPhone: text('atelier_phone').notNull().default(''),
  atelierEmail: text('atelier_email').notNull().default(''),
  atelierAddress: text('atelier_address').notNull().default(''),
  atelierCountry: text('atelier_country').notNull().default(''),
  atelierCity: text('atelier_city').notNull().default(''),
  atelierNeighborhood: text('atelier_neighborhood').notNull().default(''),
  atelierStreet: text('atelier_street').notNull().default(''),
  atelierLat: text('atelier_lat').notNull().default(''),
  atelierLng: text('atelier_lng').notNull().default(''),
  locationUpdatedAt: timestamp('location_updated_at'),
  lang: text('lang').notNull().default('fr'),
  pinHash: text('pin_hash'),
  pinUpdatedAt: timestamp('pin_updated_at'),
  pinFailedAttempts: integer('pin_failed_attempts').notNull().default(0),
  pinLockedUntil: timestamp('pin_locked_until'),
  emailVerifiedAt: timestamp('email_verified_at'),
  suspendedAt: timestamp('suspended_at'),
  suspendedReason: text('suspended_reason').notNull().default(''),
  trialStartedAt: timestamp('trial_started_at').defaultNow().notNull(),
  subscriptionPlan: text('subscription_plan'),
  subscriptionExpiresAt: timestamp('subscription_expires_at'),
  recruitedByAgentId: integer('recruited_by_agent_id').references(
    () => fieldAgents.id,
    { onDelete: 'set null' },
  ),
  recruitedAt: timestamp('recruited_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const employees = pgTable('employees', {
  id: serial('id').primaryKey(),
  ownerUserId: integer('owner_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  identifier: text('identifier').notNull().unique(),
  phone: text('phone').notNull().default(''),
  pinHash: text('pin_hash').notNull(),
  active: boolean('active').notNull().default(true),
  pinFailedAttempts: integer('pin_failed_attempts').notNull().default(0),
  pinLockedUntil: timestamp('pin_locked_until'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  clientKey: text('client_key').notNull(),
  nom: text('nom').notNull(),
  tel: text('tel').notNull().default(''),
  habit: text('habit').notNull(),
  prix: integer('prix').notNull(),
  paye: integer('paye').notNull().default(0),
  date: text('date').notNull(), // YYYY-MM-DD (delivery date)
  dateReception: text('date_reception').notNull().default(''), // YYYY-MM-DD (reception date)
  livre: boolean('livre').notNull().default(false),
  m: jsonb('m').$type<Record<string, string>>().notNull().default({}),
  quantity: integer('quantity').notNull().default(1),
  pieces: jsonb('pieces').$type<GarmentPieceRecord[]>().notNull().default([]),
  autres: text('autres').notNull().default(''),
  photo: text('photo').notNull().default(''),
  modelPhoto: text('model_photo').notNull().default(''),
  dernierMontant: integer('dernier_montant'),
  dernierDate: text('dernier_date'),
  createdByEmployeeId: integer('created_by_employee_id').references(
    () => employees.id,
    { onDelete: 'set null' },
  ),
  createdByName: text('created_by_name').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  amount: integer('amount').notNull(),
  paidOn: text('paid_on').notNull(), // localized display date e.g. DD/MM/YYYY
  monthKey: text('month_key').notNull().default(''), // e.g. '2026-12'
  note: text('note').notNull().default(''),
  collectedByEmployeeId: integer('collected_by_employee_id').references(
    () => employees.id,
    { onDelete: 'set null' },
  ),
  collectedByName: text('collected_by_name').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const lots = pgTable('lots', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  eventType: text('event_type').notNull().default('mariage'), // 'mariage' | 'fete' | 'equipe' | 'uniforme' | 'autre'
  clientName: text('client_name').notNull(),
  clientPhone: text('client_phone').notNull().default(''),
  totalPieces: integer('total_pieces').notNull().default(1),
  totalPrice: bigint('total_price', { mode: 'number' }).notNull().default(0),
  paidAmount: bigint('paid_amount', { mode: 'number' }).notNull().default(0),
  dueDate: text('due_date').notNull(), // YYYY-MM-DD
  notes: text('notes').notNull().default(''),
  members: jsonb('members').$type<LotMemberRecord[]>().notNull().default([]),
  createdByEmployeeId: integer('created_by_employee_id').references(
    () => employees.id,
    { onDelete: 'set null' },
  ),
  createdByName: text('created_by_name').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const lotPayments = pgTable('lot_payments', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  lotId: integer('lot_id')
    .references(() => lots.id, { onDelete: 'cascade' })
    .notNull(),
  amount: bigint('amount', { mode: 'number' }).notNull(),
  paidOn: text('paid_on').notNull(),
  monthKey: text('month_key').notNull().default(''),
  note: text('note').notNull().default(''),
  collectedByEmployeeId: integer('collected_by_employee_id').references(
    () => employees.id,
    { onDelete: 'set null' },
  ),
  collectedByName: text('collected_by_name').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const subscriptionPayments = pgTable('subscription_payments', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  plan: text('plan').notNull(), // '1m' | '6m' | '1y'
  method: text('method').notNull(), // 'tap_pay' | 'mtn_momo' | 'orange_money' | 'card'
  amount: integer('amount').notNull(),
  durationDays: integer('duration_days').notNull(),
  phone: text('phone').notNull().default(''),
  reference: text('reference').notNull(),
  providerTxId: text('provider_tx_id').notNull().default(''),
  status: text('status').notNull().default('pending'),
  periodStart: timestamp('period_start').notNull(),
  periodEnd: timestamp('period_end').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const mobileMoneyReceipts = pgTable(
  'mobile_money_receipts',
  {
    id: serial('id').primaryKey(),
    provider: text('provider').notNull(), // 'mtn_momo' | 'orange_money'
    transactionId: text('transaction_id').notNull(),
    amount: integer('amount').notNull(),
    currency: text('currency').notNull().default('XAF'),
    senderPhone: text('sender_phone').notNull().default(''),
    receiverPhone: text('receiver_phone').notNull().default(''),
    smsSender: text('sms_sender').notNull().default(''),
    rawMessage: text('raw_message').notNull().default(''),
    matchedPlan: text('matched_plan'), // '1m' | '6m' | '1y' | null
    status: text('status').notNull().default('unmatched'), // 'unmatched' | 'matched' | 'ignored'
    matchedPaymentId: integer('matched_payment_id').references(
      () => subscriptionPayments.id,
      { onDelete: 'set null' },
    ),
    ingestedByEmail: text('ingested_by_email').notNull().default(''),
    receivedAt: timestamp('received_at').defaultNow().notNull(),
    matchedAt: timestamp('matched_at'),
  },
  (table) => [
    uniqueIndex('mm_receipts_provider_tx_uidx').on(
      table.provider,
      table.transactionId,
    ),
  ],
);

export const paymentSettings = pgTable('payment_settings', {
  id: serial('id').primaryKey(),
  singletonKey: text('singleton_key').notNull().unique().default('default'),
  mtnNumber: text('mtn_number').notNull().default('651510060'),
  mtnName: text('mtn_name').notNull().default('Fallonne Kelvine'),
  orangeNumber: text('orange_number').notNull().default('640650009'),
  orangeName: text('orange_name').notNull().default('Fallonne Kelvine'),
  whatsappNumber: text('whatsapp_number').notNull().default(''),
  note: text('note').notNull().default(''),
  updatedBy: text('updated_by').notNull().default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const admins = pgTable('admins', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  addedBy: text('added_by').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const authCodes = pgTable('auth_codes', {
  id: serial('id').primaryKey(),
  email: text('email').notNull(),
  purpose: text('purpose').notNull().default('login'), // 'login' | 'pin_reset'
  codeHash: text('code_hash').notNull(),
  issuedBy: text('issued_by').notNull().default('self'),
  deliveryMethod: text('delivery_method').notNull().default('admin'), // 'email' | 'admin'
  attempts: integer('attempts').notNull().default(0),
  expiresAt: timestamp('expires_at').notNull(),
  usedAt: timestamp('used_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const appSessions = pgTable('app_sessions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  role: text('role').notNull().default('owner'), // 'owner' | 'employee'
  employeeId: integer('employee_id').references(() => employees.id, {
    onDelete: 'cascade',
  }),
  tokenHash: text('token_hash').notNull().unique(),
  authMethod: text('auth_method').notNull().default('pin'), // 'pin' | 'code'
  expiresAt: timestamp('expires_at').notNull(),
  lastSeenAt: timestamp('last_seen_at').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const agentSessions = pgTable('agent_sessions', {
  id: serial('id').primaryKey(),
  agentId: integer('agent_id')
    .references(() => fieldAgents.id, { onDelete: 'cascade' })
    .notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at').notNull(),
  lastSeenAt: timestamp('last_seen_at').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const appAnnouncements = pgTable('app_announcements', {
  id: serial('id').primaryKey(),
  version: text('version').notNull(),
  title: text('title').notNull(),
  summary: text('summary').notNull(),
  active: boolean('active').notNull().default(true),
  createdBy: text('created_by').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const savedClients = pgTable('saved_clients', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  clientKey: text('client_key').notNull(),
  nom: text('nom').notNull(),
  tel: text('tel').notNull().default(''),
  m: jsonb('m').$type<Record<string, string>>().notNull().default({}),
  autres: text('autres').notNull().default(''),
  deletedAt: timestamp('deleted_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const atelierProState = pgTable('atelier_pro_state', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  currency: text('currency').notNull().default('XAF'),
  orderMeta: jsonb('order_meta').$type<Record<string, unknown>>().notNull().default({}),
  expenses: jsonb('expenses').$type<unknown[]>().notNull().default([]),
  stockItems: jsonb('stock_items').$type<unknown[]>().notNull().default([]),
  workerAdvances: jsonb('worker_advances').$type<unknown[]>().notNull().default([]),
  measurementHistory: jsonb('measurement_history')
    .$type<Record<string, unknown[]>>()
    .notNull()
    .default({}),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const fieldAgentsRelations = relations(fieldAgents, ({ many }) => ({
  recruitedUsers: many(users),
  sessions: many(agentSessions),
}));

export const agentSessionsRelations = relations(agentSessions, ({ one }) => ({
  agent: one(fieldAgents, {
    fields: [agentSessions.agentId],
    references: [fieldAgents.id],
  }),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  recruiter: one(fieldAgents, {
    fields: [users.recruitedByAgentId],
    references: [fieldAgents.id],
  }),
  orders: many(orders),
  payments: many(payments),
  subscriptionPayments: many(subscriptionPayments),
  employees: many(employees),
  sessions: many(appSessions),
  savedClients: many(savedClients),
}));

export const savedClientsRelations = relations(savedClients, ({ one }) => ({
  owner: one(users, {
    fields: [savedClients.userId],
    references: [users.id],
  }),
}));

export const employeesRelations = relations(employees, ({ one, many }) => ({
  owner: one(users, {
    fields: [employees.ownerUserId],
    references: [users.id],
  }),
  orders: many(orders),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  owner: one(users, {
    fields: [orders.userId],
    references: [users.id],
  }),
  payments: many(payments),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  owner: one(users, {
    fields: [payments.userId],
    references: [users.id],
  }),
  order: one(orders, {
    fields: [payments.orderId],
    references: [orders.id],
  }),
}));

export const subscriptionPaymentsRelations = relations(subscriptionPayments, ({ one }) => ({
  owner: one(users, {
    fields: [subscriptionPayments.userId],
    references: [users.id],
  }),
}));

export const mobileMoneyReceiptsRelations = relations(mobileMoneyReceipts, ({ one }) => ({
  matchedPayment: one(subscriptionPayments, {
    fields: [mobileMoneyReceipts.matchedPaymentId],
    references: [subscriptionPayments.id],
  }),
}));

export const lotsRelations = relations(lots, ({ one, many }) => ({
  owner: one(users, {
    fields: [lots.userId],
    references: [users.id],
  }),
  payments: many(lotPayments),
}));

export const lotPaymentsRelations = relations(lotPayments, ({ one }) => ({
  owner: one(users, {
    fields: [lotPayments.userId],
    references: [users.id],
  }),
  lot: one(lots, {
    fields: [lotPayments.lotId],
    references: [lots.id],
  }),
}));

export const appSessionsRelations = relations(appSessions, ({ one }) => ({
  owner: one(users, {
    fields: [appSessions.userId],
    references: [users.id],
  }),
}));
