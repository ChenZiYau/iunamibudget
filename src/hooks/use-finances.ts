import { and, gte, lt, sql } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo } from 'react';

import { db } from '@/db/client';
import { transactions } from '@/db/schema';
import { monthRange } from '@/lib/date';

type Totals = { income: number; expense: number };

function emptyTotals(): Totals {
  return { income: 0, expense: 0 };
}

/**
 * Derived money figures — balance and month in/out are SUM queries over
 * `transactions`, never persisted (spec §6). `startingBalance` seeds balance.
 */
export function useFinances(startingBalance: number) {
  // All-time totals (for current balance).
  const allTime = useLiveQuery(
    db
      .select({
        type: transactions.type,
        total: sql<number>`coalesce(sum(${transactions.amount}), 0)`,
      })
      .from(transactions)
      .groupBy(transactions.type),
  );

  // This month's bounds, memoised so the query is stable across renders.
  const { start, end } = useMemo(() => monthRange(new Date()), []);
  const month = useLiveQuery(
    db
      .select({
        type: transactions.type,
        total: sql<number>`coalesce(sum(${transactions.amount}), 0)`,
      })
      .from(transactions)
      .where(and(gte(transactions.date, start), lt(transactions.date, end)))
      .groupBy(transactions.type),
  );

  return useMemo(() => {
    const all = emptyTotals();
    for (const r of allTime.data ?? []) all[r.type] = r.total;

    const mo = emptyTotals();
    for (const r of month.data ?? []) mo[r.type] = r.total;

    return {
      balance: startingBalance + all.income - all.expense,
      monthIncome: mo.income,
      monthExpense: mo.expense,
      monthNet: mo.income - mo.expense,
    };
  }, [allTime.data, month.data, startingBalance]);
}
