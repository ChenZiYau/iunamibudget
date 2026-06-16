import type { Category, CategoryHint, TxType } from '@/db/schema';

/**
 * Built-in keyword hints mapped by category NAME (matched against the user's
 * actual categories, so renamed/custom categories still work). This is the
 * free, on-device "category guess" — reinforced over time by learned
 * `category_hints` rows from user corrections (spec §6.3).
 */
const KEYWORDS: Record<string, string[]> = {
  Groceries: [
    'grocery', 'groceries', 'supermarket', 'tesco', 'aldi', 'lidl', 'asda',
    'sainsburys', 'walmart', 'costco', 'kroger', 'milk', 'bread', 'eggs',
  ],
  Dining: [
    'coffee', 'latte', 'cafe', 'restaurant', 'lunch', 'dinner', 'breakfast',
    'brunch', 'mcdonalds', 'starbucks', 'pizza', 'burger', 'takeaway',
    'takeout', 'dining', 'snack', 'drinks', 'bar', 'pub', 'beer', 'kfc',
  ],
  Transport: [
    'uber', 'lyft', 'taxi', 'cab', 'bus', 'train', 'tube', 'metro', 'fuel',
    'gas', 'petrol', 'parking', 'transport', 'flight', 'fare', 'toll',
  ],
  Shopping: [
    'amazon', 'clothes', 'clothing', 'shoes', 'shopping', 'mall', 'gift',
    'present', 'electronics', 'ebay',
  ],
  Household: [
    'ikea', 'furniture', 'household', 'cleaning', 'detergent', 'shampoo',
    'soap', 'hardware', 'diy',
  ],
  Bills: [
    'rent', 'electricity', 'water', 'internet', 'wifi', 'phone', 'bill',
    'utilities', 'insurance', 'subscription', 'mortgage', 'council',
  ],
  Health: [
    'pharmacy', 'doctor', 'gym', 'medicine', 'health', 'dentist', 'hospital',
    'clinic', 'prescription',
  ],
  Entertainment: [
    'movie', 'cinema', 'game', 'games', 'concert', 'entertainment', 'netflix',
    'spotify', 'cinema', 'tickets', 'streaming',
  ],
  Salary: ['salary', 'paycheck', 'payroll', 'wage', 'wages', 'income', 'pay'],
  Gifts: ['gift', 'present', 'bonus'],
  'Other Income': ['refund', 'deposit', 'freelance', 'dividend', 'interest', 'sold', 'reimbursement'],
};

export const INCOME_KEYWORDS = new Set([
  'salary', 'paycheck', 'payroll', 'wage', 'wages', 'income', 'bonus',
  'refund', 'deposit', 'freelance', 'dividend', 'interest', 'received',
  'sold', 'reimbursement', 'payout', 'cashback',
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1);
}

export function detectType(tokens: string[]): TxType {
  return tokens.some((t) => INCOME_KEYWORDS.has(t)) ? 'income' : 'expense';
}

/**
 * Guess the best category for the given tokens, constrained to `type`.
 * Learned hints win over built-in keywords (they carry user intent).
 * Returns null when nothing matches (caller falls back to Uncategorized).
 */
export function guessCategory(
  tokens: string[],
  categories: Category[],
  hints: CategoryHint[],
  type: TxType,
): number | null {
  const tokenSet = new Set(tokens);
  const eligible = categories.filter((c) => c.type === type);
  if (eligible.length === 0) return null;

  // 1. Learned hints: highest total weight among matching tokens.
  const hintScore = new Map<number, number>();
  for (const h of hints) {
    if (tokenSet.has(h.token)) {
      hintScore.set(h.categoryId, (hintScore.get(h.categoryId) ?? 0) + h.weight);
    }
  }
  let bestHint: number | null = null;
  let bestHintScore = 0;
  for (const [catId, score] of hintScore) {
    const cat = eligible.find((c) => c.id === catId);
    if (cat && score > bestHintScore) {
      bestHint = catId;
      bestHintScore = score;
    }
  }
  if (bestHint != null) return bestHint;

  // 2. Built-in keyword map, matched by category name.
  for (const cat of eligible) {
    const keywords = KEYWORDS[cat.name];
    if (keywords && keywords.some((k) => tokenSet.has(k))) {
      return cat.id;
    }
  }

  // 3. Direct match against the category name itself ("transport 12").
  for (const cat of eligible) {
    if (tokenSet.has(cat.name.toLowerCase())) return cat.id;
  }

  return null;
}
