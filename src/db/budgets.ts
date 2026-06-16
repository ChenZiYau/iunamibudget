import { and, eq } from 'drizzle-orm';

import { db } from '@/db/client';
import { budgets } from '@/db/schema';
import { monthRange } from '@/lib/date';

/**
 * Budgets are per-category and monthly (spec §9, Slice 3). We never store
 * "spent" — that's always derived via SUM over transactions. Here we only
 * persist the monthly target amount for a category.
 */

/** Set or update a category's monthly budget (upsert keyed by category). */
export async function setBudget(categoryId: number, amountCents: number) {
  const existing = await db
    .select({ id: budgets.id })
    .from(budgets)
    .where(and(eq(budgets.categoryId, categoryId), eq(budgets.period, 'monthly')));

  if (existing.length > 0) {
    await db.update(budgets).set({ amount: amountCents }).where(eq(budgets.id, existing[0].id));
  } else {
    await db.insert(budgets).values({
      categoryId,
      amount: amountCents,
      period: 'monthly',
      // Anchor to the current month start; monthly budgets apply to the live month.
      startDate: monthRange().start,
    });
  }
}

/** Remove a category's monthly budget entirely (back to "un-budgeted"). */
export async function clearBudget(categoryId: number) {
  await db
    .delete(budgets)
    .where(and(eq(budgets.categoryId, categoryId), eq(budgets.period, 'monthly')));
}
