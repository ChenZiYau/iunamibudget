/**
 * Headless verification of the REAL Groq receipt-reading path (Part A).
 *
 *   npm run verify-receipt -- <image-path> [<image-path> ...]
 *   npm run verify-receipt                 # no args → connectivity/auth check only
 *
 * This imports the SAME `readReceipt` the app uses (src/lib/groq.ts) — no mock,
 * no reimplementation. It reads the image off disk → base64 → calls Groq with
 * the real key from .env → prints the parsed receipt. The category list is the
 * app's seeded expense categories (src/data/default-categories.ts), matching
 * what the app passes at runtime.
 */
import fs from 'node:fs';
import path from 'node:path';

import { DEFAULT_CATEGORIES } from '../src/data/default-categories';
import { GroqError, readReceipt } from '../src/lib/groq';
import { GROQ_BASE_URL, GROQ_VISION_MODEL, getGroqApiKey } from '../src/lib/groq-config';
import { formatMoney } from '../src/lib/money';

/** Minimal .env loader (Node doesn't read .env the way Expo's bundler does). */
function loadEnv(): void {
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.match(/^\s*([\w.-]+)\s*=\s*(.*?)\s*$/);
    if (!m) continue;
    let val = m[2];
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(m[1] in process.env)) process.env[m[1]] = val;
  }
}

function mimeFor(p: string): string {
  return /\.png$/i.test(p) ? 'image/png' : 'image/jpeg';
}

const EXPENSE_CATEGORY_NAMES = DEFAULT_CATEGORIES.filter((c) => c.type === 'expense').map(
  (c) => c.name,
);

/** GET /models — proves the key authenticates and the configured model exists. */
async function connectivityCheck(): Promise<void> {
  const key = getGroqApiKey();
  console.log(`\n🔌 Connectivity / auth check (no receipt)`);
  console.log(`   key loaded: ${key ? `yes (…${key.slice(-4)})` : 'NO'}`);
  console.log(`   model:      ${GROQ_VISION_MODEL}`);
  if (!key) {
    console.log('   ❌ No key — set EXPO_PUBLIC_GROQ_API_KEY in .env');
    process.exitCode = 1;
    return;
  }
  try {
    const res = await fetch(`${GROQ_BASE_URL}/models`, {
      headers: { Authorization: `Bearer ${key}` },
    });
    console.log(`   GET /models -> HTTP ${res.status}`);
    if (!res.ok) {
      console.log('   ❌ Auth/connectivity failed');
      process.exitCode = 1;
      return;
    }
    const data = (await res.json()) as { data?: { id: string }[] };
    const ids = (data.data ?? []).map((m) => m.id);
    const present = ids.includes(GROQ_VISION_MODEL);
    console.log(`   model available: ${present ? '✅ yes' : '⚠️ NOT listed'}`);
    if (!present) {
      console.log(`   (vision models seen: ${ids.filter((i) => /llama-4|vision|scout|maverick/i.test(i)).join(', ') || 'none'})`);
    }
  } catch (e) {
    console.log(`   ❌ Network error: ${(e as Error).message}`);
    process.exitCode = 1;
  }
}

async function readOne(imagePath: string): Promise<void> {
  console.log(`\n${'='.repeat(64)}\n📄 ${imagePath}`);
  if (!fs.existsSync(imagePath)) {
    console.log('   ❌ file not found');
    process.exitCode = 1;
    return;
  }
  const base64 = fs.readFileSync(imagePath).toString('base64');
  const sizeKb = Math.round((base64.length * 3) / 4 / 1024);
  console.log(`   image: ${sizeKb} KB (base64 ${base64.length} chars), mime ${mimeFor(imagePath)}`);

  const started = Date.now();
  try {
    const { result, usageTokens, rate } = await readReceipt(
      { kind: 'image', base64, mimeType: mimeFor(imagePath) },
      { categoryNames: EXPENSE_CATEGORY_NAMES },
    );
    const ms = Date.now() - started;

    console.log(`   ✅ read in ${ms} ms · ${usageTokens} tokens` +
      (rate.remainingRequests != null ? ` · ${rate.remainingRequests} req left` : ''));
    console.log(`   merchant:      ${result.merchant ?? '(none)'}`);
    console.log(
      `   date:          ${result.dateMs != null ? new Date(result.dateMs).toISOString().slice(0, 10) : '(none)'}`,
    );
    console.log(`   printed_total: ${result.printedTotalCents != null ? formatMoney(result.printedTotalCents) : '(none)'}`);
    console.log(`   items (${result.items.length}):`);
    let sum = 0;
    const known = new Set(EXPENSE_CATEGORY_NAMES.map((n) => n.toLowerCase()));
    for (const it of result.items) {
      sum += it.priceCents;
      const valid = known.has(it.category.toLowerCase()) || it.category.toLowerCase() === 'uncategorized';
      const flag = valid ? '' : '  ⚠️ category not in list';
      console.log(
        `      • ${it.name.padEnd(28).slice(0, 28)} ${formatMoney(it.priceCents).padStart(10)}   [${it.category}]${flag}`,
      );
    }
    console.log(`   computed sum:  ${formatMoney(sum)}`);
    if (result.printedTotalCents != null) {
      const diff = sum - result.printedTotalCents;
      console.log(`   reconciles:    ${diff === 0 ? '✅ exact' : `⚠️ off by ${formatMoney(Math.abs(diff))}`}`);
    }
  } catch (e) {
    if (e instanceof GroqError) {
      console.log(
        `   ❌ GroqError[${e.kind}]${e.status ? ` HTTP ${e.status}` : ''}: ${e.message}` +
          (e.retryAfterSec ? ` (retry-after ${e.retryAfterSec}s)` : ''),
      );
      if (e.detail) {
        console.log('   ── raw Groq body / model content (verbatim) ──');
        console.log(e.detail);
        console.log('   ──────────────────────────────────────────────');
      }
    } else {
      console.log(`   ❌ ${(e as Error).name}: ${(e as Error).message}`);
      if ((e as Error).stack) console.log((e as Error).stack);
    }
    process.exitCode = 1;
  }
}

async function main(): Promise<void> {
  loadEnv();
  const args = process.argv.slice(2);
  console.log(`Groq receipt verification — model ${GROQ_VISION_MODEL}`);
  console.log(`categories passed: [${EXPENSE_CATEGORY_NAMES.join(', ')}]`);

  if (args.length === 0) {
    await connectivityCheck();
    console.log(
      '\nℹ️  No image given. Add receipts to assets/test-receipts/ and run:\n   npm run verify-receipt -- assets/test-receipts/clean.jpg',
    );
    return;
  }
  for (const a of args) await readOne(a);
}

void main();
