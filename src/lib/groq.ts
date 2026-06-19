/**
 * Groq client for the AI receipt tier (spec §5.5).
 *
 * `readReceipt(input)` reads a receipt and returns per-item name / price /
 * category plus merchant / date / printed total as STRICT JSON. Today the input
 * is a base64 image sent to Groq's vision model (no dependency on the stubbed
 * on-device OCR); the `ReadReceiptInput` union leaves a seam to later swap in an
 * OCR-text path without rewriting callers.
 *
 * The API key is obtained only via `groq-config`, and never logged or placed in
 * an error message.
 */
import {
  GROQ_BASE_URL,
  GROQ_VISION_MODEL,
  getGroqApiKey,
} from '@/lib/groq-config';
import { toCents } from '@/lib/money';

/** One parsed line item. `category` is a NAME from the user's list (or "Uncategorized"). */
export type ReceiptReadItem = { name: string; priceCents: number; category: string };

export type ReceiptReadResult = {
  merchant: string | null;
  dateMs: number | null;
  printedTotalCents: number | null;
  items: ReceiptReadItem[];
};

/** Image now; `text` (OCR lines) is the future cheaper path — accepted but not yet sent. */
export type ReadReceiptInput =
  | { kind: 'image'; base64: string; mimeType?: string }
  | { kind: 'text'; lines: string[] };

/** Authoritative remaining quota, read from Groq's `x-ratelimit-*` headers. */
export type RateSnapshot = {
  remainingRequests: number | null;
  remainingTokens: number | null;
};

export type ReadReceiptResponse = {
  result: ReceiptReadResult;
  usageTokens: number;
  rate: RateSnapshot;
};

export type GroqErrorKind = 'no-key' | 'rate-limited' | 'http' | 'parse' | 'network';

/** Typed failure so the receipt flow can fall back honestly (and back off on 429). */
export class GroqError extends Error {
  kind: GroqErrorKind;
  retryAfterSec?: number;
  status?: number;
  /** Raw HTTP body or raw model content — the un-swallowed truth, for debugging. */
  detail?: string;
  constructor(
    kind: GroqErrorKind,
    message: string,
    opts: { retryAfterSec?: number; status?: number; detail?: string } = {},
  ) {
    super(message);
    this.name = 'GroqError';
    this.kind = kind;
    this.retryAfterSec = opts.retryAfterSec;
    this.status = opts.status;
    this.detail = opts.detail;
  }
}

function systemPrompt(categoryNames: string[]): string {
  const list = categoryNames.join(', ');
  return [
    'You read a photo of a shopping receipt and return STRICT JSON only.',
    'Resolve cryptic/abbreviated line items into clear names (e.g. "MLK 2% 1GAL" -> "Milk 2% 1 gal").',
    'For each item assign exactly ONE category from this list, matched by its exact name:',
    `[${list}]`,
    'If no listed category fits an item, use "Uncategorized". Never invent a category that is not in the list.',
    'Return ONLY a JSON object (no prose, no markdown, no code fences) with this shape:',
    '{',
    '  "merchant": string|null,',
    '  "date": string|null,            // ISO date like "2026-06-15", or null if unreadable',
    '  "printed_total": number|null,   // the grand total printed on the receipt, decimal',
    '  "items": [ { "name": string, "price": number, "category": string } ]',
    '}',
    'Prices are decimal numbers in the receipt currency (e.g. 4.50). Do not include currency symbols.',
  ].join('\n');
}

/** ISO `YYYY-MM-DD` (lenient) → local-noon epoch ms, or null. */
function parseIsoDateMs(raw: unknown): number | null {
  if (typeof raw !== 'string') return null;
  const m = raw.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return null;
  const y = +m[1];
  const mo = +m[2] - 1;
  const d = +m[3];
  if (mo < 0 || mo > 11 || d < 1 || d > 31) return null;
  const date = new Date(y, mo, d, 12, 0, 0, 0); // noon avoids DST edges
  return Number.isNaN(date.getTime()) ? null : date.getTime();
}

/** Accept a number or numeric string → integer cents, or null. */
function toCentsOrNull(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) return Math.round(raw * 100);
  if (typeof raw === 'string' && raw.trim()) {
    const cents = toCents(raw);
    return cents > 0 ? cents : null;
  }
  return null;
}

/** Strip code fences, parse, and validate the receipt shape. Throws GroqError('parse'). */
export function parseReceiptJson(content: unknown): ReceiptReadResult {
  if (typeof content !== 'string' || !content.trim()) {
    throw new GroqError('parse', 'Empty model response');
  }
  // Remove ```json ... ``` or ``` ... ``` fences if the model added them.
  const cleaned = content
    .replace(/^\s*```(?:json)?/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  let raw: unknown;
  try {
    raw = JSON.parse(cleaned);
  } catch {
    throw new GroqError('parse', 'Model output was not valid JSON');
  }
  if (!raw || typeof raw !== 'object') {
    throw new GroqError('parse', 'Model output was not an object');
  }
  const obj = raw as Record<string, unknown>;

  const rawItems = Array.isArray(obj.items) ? obj.items : [];
  const items: ReceiptReadItem[] = [];
  for (const it of rawItems) {
    if (!it || typeof it !== 'object') continue;
    const row = it as Record<string, unknown>;
    const name = typeof row.name === 'string' ? row.name.trim() : '';
    const priceCents = toCentsOrNull(row.price);
    const category = typeof row.category === 'string' ? row.category.trim() : '';
    if (!name && priceCents == null) continue; // drop empty rows
    items.push({
      name: name || 'Item',
      priceCents: priceCents ?? 0,
      category: category || 'Uncategorized',
    });
  }

  // Valid JSON but no usable items = treat as a failed read → honest fallback.
  if (items.length === 0) {
    throw new GroqError('parse', 'No line items in model response');
  }

  return {
    merchant: typeof obj.merchant === 'string' && obj.merchant.trim() ? obj.merchant.trim() : null,
    dateMs: parseIsoDateMs(obj.date),
    printedTotalCents: toCentsOrNull(obj.printed_total),
    items,
  };
}

function parseRate(headers: Headers): RateSnapshot {
  const num = (h: string): number | null => {
    const v = headers.get(h);
    if (v == null) return null;
    const n = Number.parseFloat(v);
    return Number.isFinite(n) ? n : null;
  };
  return {
    remainingRequests: num('x-ratelimit-remaining-requests'),
    remainingTokens: num('x-ratelimit-remaining-tokens'),
  };
}

/**
 * Send the receipt to Groq and return the strict-JSON result + usage + quota.
 * Throws `GroqError` on any failure; callers fall back to the manual flow.
 */
export async function readReceipt(
  input: ReadReceiptInput,
  ctx: { categoryNames: string[] },
): Promise<ReadReceiptResponse> {
  const key = getGroqApiKey();
  if (!key) throw new GroqError('no-key', 'No Groq API key configured');
  if (input.kind !== 'image') {
    // OCR-text path is reserved for later; not wired yet.
    throw new GroqError('parse', 'Text input not supported yet');
  }

  const mime = input.mimeType ?? 'image/jpeg';
  const dataUri = `data:${mime};base64,${input.base64}`;
  const userContent = [
    { type: 'text', text: 'Read this receipt and return the JSON described.' },
    { type: 'image_url', image_url: { url: dataUri } },
  ];
  const body = {
    model: GROQ_VISION_MODEL,
    temperature: 0,
    response_format: { type: 'json_object' as const },
    messages: [
      { role: 'system', content: systemPrompt(ctx.categoryNames) },
      { role: 'user', content: userContent },
    ],
  };

  // Opt-in payload trace (never logs the key). Set GROQ_DEBUG=1 to inspect the
  // exact vision-message shape that goes out.
  if (process.env.GROQ_DEBUG === '1') {
    console.log('[groq] POST /chat/completions', {
      model: GROQ_VISION_MODEL,
      mime,
      base64Chars: input.base64.length,
      approxImageKb: Math.round((input.base64.length * 3) / 4 / 1024),
      dataUriPrefix: dataUri.slice(0, 32),
      contentTypes: userContent.map((c) => c.type),
    });
  }

  let res: Response;
  try {
    res = await fetch(`${GROQ_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
  } catch (e) {
    throw new GroqError('network', 'Network error contacting Groq', {
      detail: (e as Error)?.message,
    });
  }

  const rate = parseRate(res.headers);
  // Read the body ONCE as text so we can surface it verbatim on any failure.
  const bodyText = await res.text();

  if (res.status === 429) {
    const retryAfter = Number.parseInt(res.headers.get('retry-after') ?? '', 10);
    throw new GroqError('rate-limited', 'Groq rate limit reached', {
      retryAfterSec: Number.isFinite(retryAfter) ? retryAfter : 30,
      status: 429,
      detail: bodyText.slice(0, 4000),
    });
  }
  if (!res.ok) {
    throw new GroqError('http', `Groq request failed (HTTP ${res.status})`, {
      status: res.status,
      detail: bodyText.slice(0, 4000),
    });
  }

  let data: unknown;
  try {
    data = JSON.parse(bodyText);
  } catch {
    throw new GroqError('parse', 'Groq response was not JSON', {
      status: res.status,
      detail: bodyText.slice(0, 4000),
    });
  }

  const content = (data as { choices?: { message?: { content?: unknown } }[] })?.choices?.[0]?.message
    ?.content;
  let result: ReceiptReadResult;
  try {
    result = parseReceiptJson(content);
  } catch (e) {
    // Surface the raw model content the strict parser rejected.
    throw new GroqError('parse', (e as Error).message, {
      status: res.status,
      detail:
        typeof content === 'string'
          ? content.slice(0, 4000)
          : JSON.stringify(content)?.slice(0, 4000),
    });
  }
  const usageTokens =
    Number((data as { usage?: { total_tokens?: unknown } })?.usage?.total_tokens) || 0;

  return { result, usageTokens, rate };
}
