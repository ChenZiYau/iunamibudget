import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { db } from '@/db/client';
import { categoryHints } from '@/db/schema';

/** Learned categorization hints, reactively (used by the NL parser). */
export function useHints() {
  return useLiveQuery(db.select().from(categoryHints));
}
