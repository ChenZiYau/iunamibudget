/**
 * Shared insights data layer (Insights Prompt 0).
 *
 * The `transactions` table is the single source of truth. Every figure shown
 * anywhere in the app is DERIVED here via SUM/GROUP BY queries and NEVER
 * persisted. All selectors are reactive: they read through Drizzle's
 * `useLiveQuery` (backed by `enableChangeListener` on the SQLite handle), so a
 * typed entry, an edit, a delete, or a scanned receipt that writes a
 * transaction propagates to every consumer with no manual refresh.
 *
 * Conventions (spec §6): money in integer cents, dates in epoch ms, "month" =
 * the calendar month in the device's local timezone.
 */
import { and, asc, eq, gte, isNotNull, lt, sql } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo } from 'react';

import { db } from '@/db/client';
import { budgets, categories, transactions } from '@/db/schema';
import {
  addDays,
  monthRange,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from '@/lib/date';

/** Fallbacks for transactions whose category was deleted / never set. */
const UNCATEGORIZED = { name: 'Uncategorized', icon: '❓', color: '#8A93A6' };

// ---------------------------------------------------------------------------
// useMonthTotals
// ---------------------------------------------------------------------------

export type MonthTotals = {
  incomeCents: number;
  expenseCents: number;
  netCents: number;
};

/** Income / expense / net for the calendar month containing `month`. */
export function useMonthTotals(month: Date = new Date()): MonthTotals {
  const { start, end } = useMemo(() => monthRange(month), [month]);

  const rows = useLiveQuery(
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
    let incomeCents = 0;
    let expenseCents = 0;
    for (const r of rows.data ?? []) {
      if (r.type === 'income') incomeCents = r.total;
      else if (r.type === 'expense') expenseCents = r.total;
    }
    return { incomeCents, expenseCents, netCents: incomeCents - expenseCents };
  }, [rows.data]);
}

// ---------------------------------------------------------------------------
// useSpendByCategory  (expenses only — ring chart & budgets)
// ---------------------------------------------------------------------------

export type CategorySpend = {
  categoryId: number | null;
  name: string;
  icon: string;
  color: string;
  spentCents: number;
};

/** This-month expense grouped by category, descending by spend. */
export function useSpendByCategory(month: Date = new Date()): CategorySpend[] {
  const { start, end } = useMemo(() => monthRange(month), [month]);

  const rows = useLiveQuery(
    db
      .select({
        categoryId: transactions.categoryId,
        name: categories.name,
        icon: categories.icon,
        color: categories.color,
        spentCents: sql<number>`coalesce(sum(${transactions.amount}), 0)`,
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

  return useMemo(
    () =>
      (rows.data ?? [])
        .map((r) => ({
          categoryId: r.categoryId,
          name: r.name ?? UNCATEGORIZED.name,
          icon: r.icon ?? UNCATEGORIZED.icon,
          color: r.color ?? UNCATEGORIZED.color,
          spentCents: r.spentCents,
        }))
        .filter((r) => r.spentCents > 0)
        .sort((a, b) => b.spentCents - a.spentCents),
    [rows.data],
  );
}

// ---------------------------------------------------------------------------
// useDailySpend  (one entry per day of the month — heatmap)
// ---------------------------------------------------------------------------

export type DailySpend = { dateMs: number; spentCents: number };

/**
 * Expense per calendar day for the whole month, including zero-spend days, so
 * the heatmap always has a complete grid. Buckets in JS to honour local-tz day
 * boundaries (SQLite's date funcs are UTC).
 */
export function useDailySpend(month: Date = new Date()): DailySpend[] {
  const { start, end } = useMemo(() => monthRange(month), [month]);

  const rows = useLiveQuery(
    db
      .select({ date: transactions.date, amount: transactions.amount })
      .from(transactions)
      .where(
        and(
          eq(transactions.type, 'expense'),
          gte(transactions.date, start),
          lt(transactions.date, end),
        ),
      ),
  );

  return useMemo(() => {
    const byDay = new Map<number, number>();
    for (const r of rows.data ?? []) {
      const key = startOfDay(r.date).getTime();
      byDay.set(key, (byDay.get(key) ?? 0) + r.amount);
    }

    const days: DailySpend[] = [];
    for (let d = startOfDay(start); d < end; d = addDays(d, 1)) {
      const ms = d.getTime();
      days.push({ dateMs: ms, spentCents: byDay.get(ms) ?? 0 });
    }
    return days;
  }, [rows.data, start, end]);
}

// ---------------------------------------------------------------------------
// useSpendTrend  (spend grouped by week or month — trend chart)
// ---------------------------------------------------------------------------

/** How far back and at what granularity the trend runs. */
export type TrendRange = { unit: 'week' | 'month'; count: number };

export type TrendPoint = {
  periodLabel: string;
  periodStartMs: number;
  spentCents: number;
};

function periodStart(unit: 'week' | 'month', ref: Date): Date {
  return unit === 'week' ? startOfWeek(ref) : startOfMonth(ref);
}

function stepPeriod(unit: 'week' | 'month', ref: Date, delta: number): Date {
  if (unit === 'week') return addDays(ref, delta * 7);
  return new Date(ref.getFullYear(), ref.getMonth() + delta, 1, 0, 0, 0, 0);
}

function trendLabel(unit: 'week' | 'month', d: Date): string {
  if (unit === 'week') {
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  }
  return d.toLocaleDateString(undefined, { month: 'short', year: '2-digit' });
}

/**
 * Expense totalled over the last `count` periods (oldest → newest), one point
 * per period including empty ones. Buckets in JS for local-tz boundaries.
 */
export function useSpendTrend(range: TrendRange): TrendPoint[] {
  const { unit, count } = range;

  // [windowStart, windowEnd) covering the `count` periods ending with the
  // current one. Memoised on the day so the live query stays stable.
  const todayKey = startOfDay(new Date()).getTime();
  const { windowStart, periods } = useMemo(() => {
    const current = periodStart(unit, new Date());
    const starts: Date[] = [];
    for (let i = count - 1; i >= 0; i--) starts.push(stepPeriod(unit, current, -i));
    return { windowStart: starts[0] ?? current, periods: starts };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unit, count, todayKey]);

  const rows = useLiveQuery(
    db
      .select({ date: transactions.date, amount: transactions.amount })
      .from(transactions)
      .where(
        and(eq(transactions.type, 'expense'), gte(transactions.date, windowStart)),
      ),
  );

  return useMemo(() => {
    const byPeriod = new Map<number, number>();
    for (const r of rows.data ?? []) {
      const key = periodStart(unit, r.date).getTime();
      byPeriod.set(key, (byPeriod.get(key) ?? 0) + r.amount);
    }
    return periods.map((d) => ({
      periodLabel: trendLabel(unit, d),
      periodStartMs: d.getTime(),
      spentCents: byPeriod.get(d.getTime()) ?? 0,
    }));
  }, [rows.data, periods, unit]);
}

// ---------------------------------------------------------------------------
// useBudgetStatus  (budgeted categories: budget vs spend — budgets & STS)
// ---------------------------------------------------------------------------

export type BudgetStatus = {
  categoryId: number;
  name: string;
  icon: string;
  color: string;
  budgetCents: number;
  spentCents: number;
  remainingCents: number;
};

/**
 * One row per category that has a monthly budget, with this-month spend and
 * the resulting remaining amount. Categories without a budget are excluded.
 */
export function useBudgetStatus(month: Date = new Date()): BudgetStatus[] {
  const { start, end } = useMemo(() => monthRange(month), [month]);

  const budgetRows = useLiveQuery(
    db
      .select({
        categoryId: budgets.categoryId,
        name: categories.name,
        icon: categories.icon,
        color: categories.color,
        budgetCents: budgets.amount,
      })
      .from(budgets)
      .innerJoin(categories, eq(budgets.categoryId, categories.id))
      .where(and(isNotNull(budgets.categoryId), eq(budgets.period, 'monthly')))
      .orderBy(asc(categories.name)),
  );

  const spendRows = useLiveQuery(
    db
      .select({
        categoryId: transactions.categoryId,
        spentCents: sql<number>`coalesce(sum(${transactions.amount}), 0)`,
      })
      .from(transactions)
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
    const spentByCat = new Map<number, number>();
    for (const s of spendRows.data ?? []) {
      if (s.categoryId != null) spentByCat.set(s.categoryId, s.spentCents);
    }
    return (budgetRows.data ?? [])
      .filter((b): b is typeof b & { categoryId: number } => b.categoryId != null)
      .map((b) => {
        const spentCents = spentByCat.get(b.categoryId) ?? 0;
        return {
          categoryId: b.categoryId,
          name: b.name,
          icon: b.icon,
          color: b.color,
          budgetCents: b.budgetCents,
          spentCents,
          remainingCents: b.budgetCents - spentCents,
        };
      });
  }, [budgetRows.data, spendRows.data]);
}

// ---------------------------------------------------------------------------
// useSafeToSpend  (remaining budget / days left — safe-to-spend)
// ---------------------------------------------------------------------------

export type SafeToSpend =
  | { hasBudgets: false }
  | {
      hasBudgets: true;
      totalRemainingCents: number;
      daysLeft: number;
      perDayCents: number;
    };

/** Days from today through the end of `month`, inclusive (min 1). */
function daysLeftInMonth(month: Date): number {
  const { end } = monthRange(month);
  const today = startOfDay(new Date());
  const monthStart = startOfMonth(month);
  // Anchor to today only when we're inside the target month; otherwise count
  // the whole month (future month) so per-day stays meaningful.
  const anchor = today >= monthStart && today < end ? today : monthStart;
  const ms = end.getTime() - anchor.getTime();
  return Math.max(1, Math.ceil(ms / 86_400_000));
}

/**
 * Total budget remaining across budgeted categories, divided across the days
 * left in the month. Returns `{ hasBudgets: false }` when no budgets exist so
 * the UI can prompt the user instead of showing a meaningless number.
 */
export function useSafeToSpend(month: Date = new Date()): SafeToSpend {
  const status = useBudgetStatus(month);

  return useMemo(() => {
    if (status.length === 0) return { hasBudgets: false };
    const totalRemainingCents = status.reduce((s, b) => s + b.remainingCents, 0);
    const daysLeft = daysLeftInMonth(month);
    return {
      hasBudgets: true,
      totalRemainingCents,
      daysLeft,
      perDayCents: Math.round(totalRemainingCents / daysLeft),
    };
  }, [status, month]);
}
