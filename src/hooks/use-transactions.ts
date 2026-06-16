import { desc, eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { db } from '@/db/client';
import { categories, transactions, type TxType } from '@/db/schema';

export type TransactionRow = {
  id: number;
  amount: number;
  type: TxType;
  note: string | null;
  date: Date;
  categoryId: number | null;
  categoryName: string | null;
  categoryIcon: string | null;
  categoryColor: string | null;
};

/** Transactions newest-first, joined to their category. */
export function useTransactions(limit?: number) {
  const query = db
    .select({
      id: transactions.id,
      amount: transactions.amount,
      type: transactions.type,
      note: transactions.note,
      date: transactions.date,
      categoryId: transactions.categoryId,
      categoryName: categories.name,
      categoryIcon: categories.icon,
      categoryColor: categories.color,
    })
    .from(transactions)
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .orderBy(desc(transactions.date), desc(transactions.id))
    .limit(limit ?? -1);

  return useLiveQuery(query);
}
