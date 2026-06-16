import type { Category, CategoryHint } from '@/db/schema';
import { guessCategory, tokenize } from '@/lib/categorize';

/**
 * Free-tier heuristic receipt parser (spec §5.4) — NO AI. Turns raw OCR lines
 * into an editable draft: merchant, date, line items, and a printed total.
 *
 * Receipts vary wildly, so every rule is best-effort: when unsure we leave the
 * field empty/editable rather than guessing or throwing. The UI always allows
 * fully manual correction.
 */

export type ReceiptItemDraft = {
  id: string;
  name: string;
  priceCents: number;
};

export type ReceiptDraft = {
  merchant: string;
  date: Date;
  items: ReceiptItemDraft[];
  /** Printed/grand total read off the receipt, or null if none found. */
  printedTotalCents: number | null;
};

let idCounter = 0;
/** Local-only id for React list keys + row edits (not persisted). */
export function newItemId(): string {
  idCounter += 1;
  return `item-${idCounter}`;
}

/**
 * Matches a price token: optional currency symbol then either
 *  - thousands-grouped with a dot decimal (1,234.56)
 *  - plain dot decimal (4.50)
 *  - European comma decimal (4,50)
 * Always two decimal places — receipt prices effectively always are.
 */
const PRICE_RE = /[£$€¥₹]?\s?(?:\d{1,3}(?:,\d{3})+\.\d{2}|\d+\.\d{2}|\d+,\d{2})/g;

/** A grand/explicit total line. */
const TOTAL_RE = /\b(grand\s*total|total|amount\s*due|balance\s*due|to\s*pay)\b/i;
const SUBTOTAL_RE = /\bsub[-\s]?total\b/i;
/** Priced lines that are NOT line items (and not the grand total). */
const NON_ITEM_RE =
  /\b(sub[-\s]?total|tax|vat|gst|hst|cash|change|card|visa|debit|credit|mastercard|amex|balance|tender(?:ed)?|payment|paid|due|rounding|savings|loyalty|points|refund)\b/i;

/** Convert a raw matched price string to integer cents. */
export function parsePriceCents(raw: string): number {
  let s = raw.replace(/[£$€¥₹\s]/g, '');
  if (/^\d+,\d{2}$/.test(s)) {
    s = s.replace(',', '.'); // European decimal comma, e.g. "4,50"
  } else {
    s = s.replace(/,/g, ''); // strip thousands separators
  }
  const n = Number.parseFloat(s);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

const MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

/** Best-effort date from common receipt formats; falls back to `now`. */
function parseDate(lines: string[], now: Date): Date {
  const text = lines.join(' ');

  // yyyy-mm-dd (ISO)
  const iso = text.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  if (iso) {
    const d = buildDate(+iso[1], +iso[2] - 1, +iso[3]);
    if (d) return d;
  }

  // dd Mon yyyy / Mon dd yyyy
  const named = text.match(
    /\b(\d{1,2})\s*([a-z]{3,9})\.?\s*(\d{2,4})\b|\b([a-z]{3,9})\.?\s*(\d{1,2}),?\s*(\d{2,4})\b/i,
  );
  if (named) {
    const day = named[1] ? +named[1] : +named[5];
    const monStr = (named[2] ?? named[4] ?? '').slice(0, 3).toLowerCase();
    const year = normalizeYear(named[3] ?? named[6]);
    if (monStr in MONTHS) {
      const d = buildDate(year, MONTHS[monStr], day);
      if (d) return d;
    }
  }

  // dd/mm/yyyy or mm/dd/yyyy (default day-first; flip if part 1 can't be a day)
  const numeric = text.match(/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})\b/);
  if (numeric) {
    let day = +numeric[1];
    let month = +numeric[2];
    if (day > 12 && month <= 12) {
      // already day-first, keep
    } else if (month > 12 && day <= 12) {
      [day, month] = [month, day]; // must be mm/dd
    }
    const d = buildDate(normalizeYear(numeric[3]), month - 1, day);
    if (d) return d;
  }

  return now;
}

function normalizeYear(raw: string): number {
  const n = Number.parseInt(raw, 10);
  if (n < 100) return 2000 + n; // "24" -> 2024
  return n;
}

/** Validate components and reject implausible dates (returns null to skip). */
function buildDate(year: number, monthIdx: number, day: number): Date | null {
  if (year < 2000 || year > 2100) return null;
  if (monthIdx < 0 || monthIdx > 11) return null;
  if (day < 1 || day > 31) return null;
  const d = new Date(year, monthIdx, day, 12, 0, 0, 0); // noon avoids DST edges
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

/** Does this line contain real descriptive text (vs. a lone number/symbols)? */
function hasName(name: string): boolean {
  return /[a-z]{2,}/i.test(name);
}

export function parseReceipt(lines: string[], now: Date = new Date()): ReceiptDraft {
  const clean = lines.map((l) => l.trim()).filter(Boolean);

  const items: ReceiptItemDraft[] = [];
  const allPrices: number[] = [];
  let printedTotalCents: number | null = null;

  for (const line of clean) {
    const matches = [...line.matchAll(PRICE_RE)];
    if (matches.length === 0) continue;

    const last = matches[matches.length - 1];
    const price = parsePriceCents(last[0]);
    allPrices.push(price);
    const name = line.slice(0, last.index ?? 0).trim();

    // Explicit total wins. Keep the LAST one seen so a "grand total" printed
    // after a "subtotal" overrides it.
    if (TOTAL_RE.test(line) && !SUBTOTAL_RE.test(line)) {
      printedTotalCents = price;
      continue;
    }
    // Subtotal / tax / payment lines: counted toward fallback, never an item.
    if (NON_ITEM_RE.test(line)) continue;

    if (!hasName(name)) continue; // bare price with no description
    items.push({ id: newItemId(), name, priceCents: price });
  }

  // Fallback printed total: the largest plausible amount on the receipt.
  if (printedTotalCents === null && allPrices.length > 0) {
    printedTotalCents = Math.max(...allPrices);
  }

  // Merchant: first non-empty line with letters that isn't a priced line.
  let merchant = '';
  for (const line of clean) {
    if (PRICE_RE.test(line)) {
      PRICE_RE.lastIndex = 0; // reset global regex state after .test()
      continue;
    }
    PRICE_RE.lastIndex = 0;
    if (/[a-z]{2,}/i.test(line)) {
      merchant = line;
      break;
    }
  }

  return {
    merchant,
    date: parseDate(clean, now),
    items,
    printedTotalCents,
  };
}

/** Sum of item prices — the computed total used for reconciliation. */
export function computeItemsTotal(items: ReceiptItemDraft[]): number {
  return items.reduce((sum, it) => sum + it.priceCents, 0);
}

/**
 * Merchant-level category guess (free tier — ONE category for the whole
 * receipt, never per-item). Reuses the learned `category_hints` + keyword map
 * from Slice 1, then defaults to "Other".
 */
export function guessReceiptCategoryId(
  merchant: string,
  categories: Category[],
  hints: CategoryHint[],
): number | null {
  const tokens = tokenize(merchant);
  const guess = guessCategory(tokens, categories, hints, 'expense');
  if (guess != null) return guess;
  const other = categories.find((c) => c.type === 'expense' && c.name === 'Other');
  return other?.id ?? categories.find((c) => c.type === 'expense')?.id ?? null;
}
