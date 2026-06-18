import { sql } from 'drizzle-orm';
import { integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

/**
 * Conventions (see spec §6):
 *  - Money is stored as INTEGER minor units (cents) to avoid float errors.
 *  - Dates are stored as epoch milliseconds via Drizzle's `timestamp_ms`
 *    mode, which surfaces them as JS `Date` objects in app code.
 *  - Balances and budget-spent are DERIVED from `transactions` (SUM queries),
 *    never persisted.
 */

export type TxType = 'income' | 'expense';

/** Single local row, populated during onboarding. */
export const profile = sqliteTable('profile', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name'),
  // Dropped from the v1 onboarding UI, but kept nullable for future cloud sync.
  email: text('email'),
  ageRange: text('age_range'),
  // JSON-encoded array of selected onboarding reasons.
  reasons: text('reasons'),
  currency: text('currency').notNull().default('USD'),
  startingBalance: integer('starting_balance').notNull().default(0),
  onboardedAt: integer('onboarded_at', { mode: 'timestamp_ms' }),
});

export const categories = sqliteTable('categories', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  icon: text('icon').notNull(),
  color: text('color').notNull(),
  type: text('type').$type<TxType>().notNull(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export const transactions = sqliteTable('transactions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  amount: integer('amount').notNull(), // cents, always positive
  type: text('type').$type<TxType>().notNull(),
  categoryId: integer('category_id').references(() => categories.id),
  note: text('note'),
  date: integer('date', { mode: 'timestamp_ms' }).notNull(),
  receiptId: integer('receipt_id').references(() => receipts.id),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export const budgets = sqliteTable('budgets', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  // null = overall budget across all categories.
  categoryId: integer('category_id').references(() => categories.id),
  amount: integer('amount').notNull(), // cents
  period: text('period').notNull().default('monthly'),
  startDate: integer('start_date', { mode: 'timestamp_ms' }).notNull(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

/** Receipt scanner (slice 2). Defined now so no later migration is needed. */
export const receipts = sqliteTable('receipts', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  merchant: text('merchant'),
  date: integer('date', { mode: 'timestamp_ms' }),
  printedTotal: integer('printed_total'), // cents
  computedTotal: integer('computed_total'), // cents
  imageUri: text('image_uri'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export const receiptItems = sqliteTable('receipt_items', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  receiptId: integer('receipt_id')
    .notNull()
    .references(() => receipts.id),
  name: text('name').notNull(),
  price: integer('price').notNull(), // cents
  categoryId: integer('category_id').references(() => categories.id),
});

/**
 * Local key/value preferences (e.g. Home widget layout). Kept in SQLite so the
 * single source of truth stays one place and reads can be reactive.
 */
export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(), // JSON-encoded
});

/** Learned categorization: token -> category, reinforced by user corrections. */
export const categoryHints = sqliteTable(
  'category_hints',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    token: text('token').notNull(),
    categoryId: integer('category_id')
      .notNull()
      .references(() => categories.id),
    weight: integer('weight').notNull().default(1),
  },
  (t) => ({
    tokenCategoryUnq: uniqueIndex('category_hints_token_category_unq').on(
      t.token,
      t.categoryId,
    ),
  }),
);

export type Profile = typeof profile.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;
export type Transaction = typeof transactions.$inferSelect;
export type NewTransaction = typeof transactions.$inferInsert;
export type Budget = typeof budgets.$inferSelect;
export type CategoryHint = typeof categoryHints.$inferSelect;
export type Setting = typeof settings.$inferSelect;
