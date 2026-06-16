import type { Category, CategoryHint, TxType } from '@/db/schema';
import { detectType, guessCategory, tokenize } from '@/lib/categorize';
import { toCents } from '@/lib/money';

export type ParsedEntry = {
  amountCents: number;
  type: TxType;
  note: string;
  date: Date;
  categoryId: number | null;
};

type ParseContext = {
  categories: Category[];
  hints: CategoryHint[];
  now?: Date;
};

const NUMBER_RE = /[£$€¥₹]?\s?\d{1,3}(?:[,\s]\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?/g;

/** Pull the amount token out, returning cents + the text with it removed. */
function extractAmount(text: string): { cents: number; rest: string } {
  const matches = [...text.matchAll(NUMBER_RE)].map((m) => ({
    raw: m[0],
    index: m.index ?? 0,
  }));
  if (matches.length === 0) return { cents: 0, rest: text };

  // Prefer a token carrying a currency symbol, then one with decimals,
  // otherwise the last number in the line.
  const withSymbol = matches.find((m) => /[£$€¥₹]/.test(m.raw));
  const withDecimal = matches.find((m) => /\.\d/.test(m.raw));
  const chosen = withSymbol ?? withDecimal ?? matches[matches.length - 1];

  const cents = toCents(chosen.raw);
  const rest =
    text.slice(0, chosen.index) + text.slice(chosen.index + chosen.raw.length);
  return { cents, rest };
}

/** Resolve simple relative dates and strip them from the note text. */
function extractDate(text: string, now: Date): { date: Date; rest: string } {
  let rest = text;
  let date = now;

  const daysAgo = rest.match(/(\d+)\s+days?\s+ago/i);
  if (daysAgo) {
    const d = new Date(now);
    d.setDate(d.getDate() - Number.parseInt(daysAgo[1], 10));
    date = d;
    rest = rest.replace(daysAgo[0], ' ');
    return { date, rest };
  }

  const replacements: [RegExp, number][] = [
    [/\b(yesterday|yday)\b/i, -1],
    [/\b(today|tonight)\b/i, 0],
    [/\b(tomorrow)\b/i, 1],
  ];
  for (const [re, offset] of replacements) {
    if (re.test(rest)) {
      const d = new Date(now);
      d.setDate(d.getDate() + offset);
      date = d;
      rest = rest.replace(re, ' ');
      break;
    }
  }
  return { date, rest };
}

function cleanNote(text: string): string {
  const note = text.replace(/[£$€¥₹+]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!note) return '';
  return note.charAt(0).toUpperCase() + note.slice(1);
}

/**
 * The headline: parse one free-text line into a structured, editable entry.
 * Pure + on-device — no model required (spec §4 quick-add).
 */
export function parseEntry(input: string, ctx: ParseContext): ParsedEntry {
  const now = ctx.now ?? new Date();
  const trimmed = input.trim();

  // Explicit sign prefix overrides keyword-based type detection.
  let forcedType: TxType | null = null;
  let working = trimmed;
  if (working.startsWith('+')) {
    forcedType = 'income';
    working = working.slice(1);
  } else if (working.startsWith('-')) {
    forcedType = 'expense';
    working = working.slice(1);
  }

  const { cents, rest: afterAmount } = extractAmount(working);
  const { date, rest: afterDate } = extractDate(afterAmount, now);

  const tokens = tokenize(afterDate);
  const type = forcedType ?? detectType(tokens);
  const categoryId = guessCategory(tokens, ctx.categories, ctx.hints, type);

  return {
    amountCents: cents,
    type,
    note: cleanNote(afterDate),
    date,
    categoryId,
  };
}
