import { eq } from 'drizzle-orm';

import { db } from '@/db/client';
import { reinforceHints } from '@/db/hints';
import { transactions, type TxType } from '@/db/schema';

export type TransactionInput = {
  amount: number; // cents, positive
  type: TxType;
  categoryId: number | null;
  note: string | null;
  date: Date;
};

export async function createTransaction(input: TransactionInput) {
  await db.insert(transactions).values({
    amount: input.amount,
    type: input.type,
    categoryId: input.categoryId,
    note: input.note,
    date: input.date,
  });
  if (input.categoryId != null) {
    await reinforceHints(input.note, input.categoryId);
  }
}

export async function updateTransaction(id: number, input: TransactionInput) {
  await db
    .update(transactions)
    .set({
      amount: input.amount,
      type: input.type,
      categoryId: input.categoryId,
      note: input.note,
      date: input.date,
    })
    .where(eq(transactions.id, id));
  if (input.categoryId != null) {
    await reinforceHints(input.note, input.categoryId);
  }
}

export async function deleteTransaction(id: number) {
  await db.delete(transactions).where(eq(transactions.id, id));
}
