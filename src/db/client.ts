import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync } from 'expo-sqlite';

import * as schema from '@/db/schema';

/**
 * Single local SQLite database — the source of truth (spec §1).
 * `enableChangeListener` lets `useLiveQuery` reactively re-run on writes.
 */
export const expoDb = openDatabaseSync('budget.db', {
  enableChangeListener: true,
});

export const db = drizzle(expoDb, { schema });

export type DB = typeof db;
