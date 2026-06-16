import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { db } from '@/db/client';
import { profile } from '@/db/schema';

/** The single profile row (null until onboarding completes). */
export function useProfile() {
  const { data, error, updatedAt } = useLiveQuery(
    db.select().from(profile).limit(1),
  );
  return { profile: data?.[0] ?? null, error, ready: updatedAt !== undefined };
}
