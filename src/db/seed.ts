import { sql } from 'drizzle-orm';

import { DEFAULT_CATEGORIES } from '@/data/default-categories';
import { db } from '@/db/client';
import { categories } from '@/db/schema';

/** Insert the default categories once, on first launch (idempotent). */
export async function seedDefaultCategories() {
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)` })
    .from(categories);

  if (count > 0) return;

  await db.insert(categories).values(DEFAULT_CATEGORIES);
}
