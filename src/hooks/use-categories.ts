import { asc } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { db } from '@/db/client';
import { categories } from '@/db/schema';

/** All categories, reactively. Ordered income/expense then alphabetically. */
export function useCategories() {
  return useLiveQuery(
    db.select().from(categories).orderBy(asc(categories.type), asc(categories.name)),
  );
}
