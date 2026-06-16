import { sql } from 'drizzle-orm';

import { db } from '@/db/client';
import { categoryHints } from '@/db/schema';
import { INCOME_KEYWORDS, tokenize } from '@/lib/categorize';

/** Don't learn from pure stop-words / the income markers used for typing. */
const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'paid', 'bought', 'spent', 'and',
  ...INCOME_KEYWORDS,
]);

/**
 * Reinforce learned categorization (spec §6.3): every meaningful token in the
 * note gains weight toward the category the user confirmed. Next time the same
 * token appears, `guessCategory` will prefer this category.
 */
export async function reinforceHints(note: string | null, categoryId: number) {
  if (!note) return;
  const tokens = [...new Set(tokenize(note))].filter(
    (t) => t.length > 2 && !STOPWORDS.has(t) && !/^\d+$/.test(t),
  );
  if (tokens.length === 0) return;

  await db
    .insert(categoryHints)
    .values(tokens.map((token) => ({ token, categoryId, weight: 1 })))
    .onConflictDoUpdate({
      target: [categoryHints.token, categoryHints.categoryId],
      set: { weight: sql`${categoryHints.weight} + 1` },
    });
}
