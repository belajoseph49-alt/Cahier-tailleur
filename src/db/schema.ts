import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  atelierName: text('atelier_name').notNull().default(''),
  atelierLogo: text('atelier_logo').notNull().default(''),
  atelierPhone: text('atelier_phone').notNull().default(''),
  atelierEmail: text('atelier_email').notNull().default(''),
  atelierAddress: text('atelier_address').notNull().default(''),
  lang: text('lang').notNull().default('fr'),
  trialStartedAt: timestamp('trial_started_at').defaultNow().notNull(),
  subscriptionPlan: text('subscription_plan'),
  subscriptionExpiresAt: timestamp('subscription_expires_at'),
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
  date: text('date').notNull(), // YYYY-MM-DD
  livre: boolean('livre').notNull().default(false),
  m: jsonb('m').$type<Record<string, string>>().notNull().default({}),
  autres: text('autres').notNull().default(''),
  photo: text('photo').notNull().default(''),
  dernierMontant: integer('dernier_montant'),
  dernierDate: text('dernier_date'),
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
  status: text('status').notNull().default('confirmed_demo'),
  periodStart: timestamp('period_start').notNull(),
  periodEnd: timestamp('period_end').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  orders: many(orders),
  payments: many(payments),
  subscriptionPayments: many(subscriptionPayments),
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
