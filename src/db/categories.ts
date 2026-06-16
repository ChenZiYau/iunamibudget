import { eq } from 'drizzle-orm';

import { db } from '@/db/client';
import { categories, type TxType } from '@/db/schema';

export type CategoryInput = {
  name: string;
  icon: string;
  color: string;
  type: TxType;
};

export async function createCategory(input: CategoryInput) {
  await db.insert(categories).values(input);
}

export async function deleteCategory(id: number) {
  // Transactions keep their (now-dangling) category_id; the UI shows them as
  // Uncategorized. Receipts/budgets reference is left intact for slice 2/3.
  await db.delete(categories).where(eq(categories.id, id));
}
