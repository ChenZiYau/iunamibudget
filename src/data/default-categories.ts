import type { NewCategory } from '@/db/schema';

/**
 * Seeded on first launch. Each has an emoji icon + accent-friendly colour.
 * `Uncategorized` is kept as a guaranteed fallback (AI tier / parser misses).
 */
export const DEFAULT_CATEGORIES: Omit<NewCategory, 'createdAt'>[] = [
  // Expense
  { name: 'Groceries', icon: '🛒', color: '#4ECB71', type: 'expense' },
  { name: 'Dining', icon: '☕', color: '#FF8A5B', type: 'expense' },
  { name: 'Transport', icon: '🚗', color: '#4D9DE0', type: 'expense' },
  { name: 'Shopping', icon: '🛍️', color: '#E15FED', type: 'expense' },
  { name: 'Household', icon: '🏠', color: '#9B8CFF', type: 'expense' },
  { name: 'Bills', icon: '🧾', color: '#F4C152', type: 'expense' },
  { name: 'Health', icon: '💊', color: '#FF6B81', type: 'expense' },
  { name: 'Entertainment', icon: '🎬', color: '#5BC0BE', type: 'expense' },
  { name: 'Other', icon: '📦', color: '#8A93A6', type: 'expense' },
  { name: 'Uncategorized', icon: '❓', color: '#6B7280', type: 'expense' },
  // Income
  { name: 'Salary', icon: '💰', color: '#2ECC71', type: 'income' },
  { name: 'Gifts', icon: '🎁', color: '#F78FB3', type: 'income' },
  { name: 'Other Income', icon: '➕', color: '#7ED957', type: 'income' },
];

export const FALLBACK_EXPENSE_CATEGORY = 'Uncategorized';
export const FALLBACK_INCOME_CATEGORY = 'Other Income';

/**
 * Resolve the catch-all category for a type when the parser / user picks none.
 * Falls back to the named default, then any category of that type.
 */
export function fallbackCategory<T extends { id: number; name: string; type: 'income' | 'expense' }>(
  categories: T[],
  type: 'income' | 'expense',
): T | undefined {
  const wanted = type === 'income' ? FALLBACK_INCOME_CATEGORY : FALLBACK_EXPENSE_CATEGORY;
  return (
    categories.find((c) => c.type === type && c.name === wanted) ??
    categories.find((c) => c.type === type)
  );
}
