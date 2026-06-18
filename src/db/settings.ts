import { eq } from 'drizzle-orm';

import { db } from '@/db/client';
import { settings } from '@/db/schema';
import { AI_RECEIPT_ENABLED_KEY } from '@/lib/groq-config';
import { HOME_WIDGETS_KEY, type WidgetPref } from '@/lib/home-layout';

/** Upsert a local preference. Value is JSON-encoded by the caller. */
export async function setSetting(key: string, value: string) {
  await db
    .insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: settings.key, set: { value } });
}

/** Read a raw preference value, or null when unset. */
export async function getSetting(key: string): Promise<string | null> {
  const rows = await db
    .select({ value: settings.value })
    .from(settings)
    .where(eq(settings.key, key));
  return rows[0]?.value ?? null;
}

/** Toggle the AI receipt tier on/off. */
export async function setAiReceiptEnabled(enabled: boolean) {
  await setSetting(AI_RECEIPT_ENABLED_KEY, enabled ? 'true' : 'false');
}

/** Persist the Home widget layout (order + visibility). */
export async function saveHomeLayout(layout: WidgetPref[]) {
  await setSetting(HOME_WIDGETS_KEY, JSON.stringify(layout));
}
