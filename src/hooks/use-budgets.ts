import { and, eq, gte, isNotNull, lt, sql } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo } from 'react';

import { db } from '@/db/client';
import { budgets, categories, transactions, type Category } from '@/db/schema';
import { useCategories } from '@/hooks/use-categories';
import { monthRange } from '@/lib/date';

/** This month's expense per category (derived; never stored). */
export type CategorySpend = {
  categoryId: number | null;
  name: string;
  icon: string;
  color: string;
  spent: number; // cents
};

/**
 * Live this-month spend grouped by category. Uses the same calendar-month
 * range as the Slice 1 summary so the ring total matches month "Out".
 */
export function useMonthSpendByCategory(): { data: CategorySpend[]; total: number } {
  const { start, end } = useMemo(() => monthRange(new Date()), []);

  const rows = useLiveQuery(
    db
      .select({
        categoryId: transactions.categoryId,
        name: categories.name,
        icon: categories.icon,
        color: categories.color,
        spent: sql<number>`coalesce(sum(${transactions.amount}), 0)`,
      })
      .from(transactions)
      .leftJoin(categories, eq(transactions.categoryId, categories.id))
      .where(
        and(
          eq(transactions.type, 'expense'),
          gte(transactions.date, start),
          lt(transactions.date, end),
        ),
      )
      .groupBy(transactions.categoryId),
  );

  return useMemo(() => {
    const data: CategorySpend[] = (rows.data ?? [])
      .map((r) => ({
        categoryId: r.categoryId,
        name: r.name ?? 'Uncategorized',
        icon: r.icon ?? '❓',
        color: r.color ?? '#8A93A6',
        spent: r.spent,
      }))
      .filter((r) => r.spent > 0)
      .sort((a, b) => b.spent - a.spent);
    const total = data.reduce((sum, r) => sum + r.spent, 0);
    return { data, total };
  }, [rows.data]);
}

/** Per-category monthly budget rows (categoryId always set). */
export function useBudgets() {
  return useLiveQuery(
    db
      .select({ categoryId: budgets.categoryId, amount: budgets.amount })
      .from(budgets)
      .where(and(isNotNull(budgets.categoryId), eq(budgets.period, 'monthly'))),
  );
}

export type BudgetProgress = {
  category: Category;
  /** Monthly target in cents, or null when the category is un-budgeted. */
  budget: number | null;
  spent: number; // cents, this month
  remaining: number; // budget - spent (only meaningful when budget != null)
  ratio: number; // spent / budget, 0 when un-budgeted
  over: number; // max(0, spent - budget)
};

/**
 * Combines expense categories + their monthly budgets + this-month spend into
 * a live progress list. Budgeted categories sort first (most-spent ratio on
 * top); un-budgeted ones follow.
 */
export function useBudgetProgress(): BudgetProgress[] {
  const { data: cats } = useCategories();
  const { data: budgetRows } = useBudgets();
  const { data: spendRows } = useMonthSpendByCategory();

  return useMemo(() => {
    const budgetByCat = new Map<number, number>();
    for (const b of budgetRows ?? []) {
      if (b.categoryId != null) budgetByCat.set(b.categoryId, b.amount);
    }
    const spentByCat = new Map<number, number>();
    for (const s of spendRows) {
      if (s.categoryId != null) spentByCat.set(s.categoryId, s.spent);
    }

    const list: BudgetProgress[] = cats
      .filter((c) => c.type === 'expense')
      .map((category) => {
        const budget = budgetByCat.get(category.id) ?? null;
        const spent = spentByCat.get(category.id) ?? 0;
        const remaining = budget != null ? budget - spent : 0;
        const ratio = budget != null && budget > 0 ? spent / budget : 0;
        const over = budget != null ? Math.max(0, spent - budget) : 0;
        return { category, budget, spent, remaining, ratio, over };
      });

    // Budgeted first (fullest bars on top), then un-budgeted alphabetically.
    return list.sort((a, b) => {
      if ((a.budget != null) !== (b.budget != null)) return a.budget != null ? -1 : 1;
      if (a.budget != null && b.budget != null) return b.ratio - a.ratio;
      return a.category.name.localeCompare(b.category.name);
    });
  }, [cats, budgetRows, spendRows]);
}
