import { eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo } from 'react';

import { db } from '@/db/client';
import { settings } from '@/db/schema';
import { AI_RECEIPT_ENABLED_KEY } from '@/lib/groq-config';
import { GROQ_USAGE_KEY, summarize, type UsageSummary } from '@/lib/groq-usage';

/** Reactive read of a single `settings` row value. */
function useSettingValue(key: string): { value: string | null; ready: boolean } {
  const { data, updatedAt } = useLiveQuery(
    db.select({ value: settings.value }).from(settings).where(eq(settings.key, key)).limit(1),
  );
  return { value: data?.[0]?.value ?? null, ready: updatedAt !== undefined };
}

/** AI receipt tier on/off. Defaults ON for personal use when unset. */
export function useAiReceiptEnabled(): { enabled: boolean; ready: boolean } {
  const { value, ready } = useSettingValue(AI_RECEIPT_ENABLED_KEY);
  return { enabled: value == null ? true : value === 'true', ready };
}

/** Reactive Groq usage summary for the settings readout. */
export function useGroqUsage(): UsageSummary {
  const { value } = useSettingValue(GROQ_USAGE_KEY);
  // Recompute (and roll windows) whenever the stored value changes.
  return useMemo(() => summarize(value), [value]);
}
