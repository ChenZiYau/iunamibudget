# IMPLEMENTATION.md — As-Built Inventory

> Read-only inventory of what is actually in this repo, verified by reading the
> code. Where behaviour differs from intent or comments, the code wins. Every
> claim cites the file(s) it is based on.
>
> **Note on the spec:** `budget-app-spec.md` is **not present in the repo** (only
> `AGENTS.md` and `CLAUDE.md` exist at root). The code references "spec §N" in
> comments; Section 7 reconciles against those references, not a live file.

---

## 1. Overview

- **App:** `budget-app` (`package.json`, `app.json`) — an offline-first, on-device manual budgeting app.
- **Stack / versions** (`package.json`):
  - Expo SDK `^54.0.35`, React Native `0.81.5`, React `19.1.0`
  - Expo Router `~6.0.24` (file-based, `typedRoutes` + `reactCompiler` experiments on — `app.json`)
  - Drizzle ORM `^0.45.2` over `expo-sqlite ~16.0.10` (drizzle-kit `^0.31.10`)
  - `react-native-svg 15.12.1` (charts), `react-native-reanimated ~4.1.1`, `react-native-gesture-handler ~2.28.0`
  - TypeScript `~6.0.3`, **strict mode on** (`tsconfig.json`)
- **Target platforms:** iOS, Android, web (`react-native-web`), per `app.json` + `package.json` scripts.
- **Run commands** (`package.json` scripts): `npm start` (`expo start`), `npm run ios`, `npm run android`, `npm run web`. Tooling: `npm run typecheck`, `npm run lint`, `npm run db:generate`.
- **Expo Go vs dev build:** This branch **runs in Expo Go**. `app.json` `plugins` are only `expo-router`, `expo-splash-screen`, `expo-sqlite`, `expo-image-picker` — **no native OCR module**. `src/lib/ocr.ts` is a deliberate stub that throws, with a comment that real ML Kit OCR lives on the `checkpoint-sdk56-slice2` dev-build branch. So no custom native module is required to run *this* code.

---

## 2. Data model as built

From `src/db/schema.ts` (Drizzle `sqlite-core`). **Money = integer cents** everywhere; **dates = epoch milliseconds** stored via Drizzle `mode: 'timestamp_ms'`, surfaced as JS `Date` in app code (schema header comment + usage in `src/lib/date.ts`, `src/db/transactions.ts`).

### Tables (8)

| Table | Column (DB name) | Type / mode | Notes |
|---|---|---|---|
| **profile** | `id` | integer PK autoincrement | single row |
| | `name` | text (nullable) | |
| | `email` | text (nullable) | **defined but intentionally always `null`** — dropped from onboarding UI (`profile.ts` sets `email: null`) |
| | `ageRange` (`age_range`) | text (nullable) | |
| | `reasons` | text (nullable) | JSON-encoded string array |
| | `currency` | text NOT NULL default `'USD'` | |
| | `startingBalance` (`starting_balance`) | integer NOT NULL default 0 | cents |
| | `onboardedAt` (`onboarded_at`) | integer timestamp_ms (nullable) | |
| **categories** | `id` | integer PK autoincrement | |
| | `name`,`icon`,`color` | text NOT NULL | |
| | `type` | text NOT NULL (`'income'`/`'expense'`) | |
| | `createdAt` (`created_at`) | integer timestamp_ms NOT NULL default now | not displayed |
| **transactions** | `id` | integer PK autoincrement | **single source of truth** |
| | `amount` | integer NOT NULL | cents, always positive |
| | `type` | text NOT NULL | `'income'`/`'expense'` |
| | `categoryId` (`category_id`) | integer FK→categories.id (nullable) | |
| | `note` | text (nullable) | |
| | `date` | integer timestamp_ms NOT NULL | |
| | `receiptId` (`receipt_id`) | integer FK→receipts.id (nullable) | written for receipt txns; **never read back in UI** |
| | `createdAt` | integer timestamp_ms NOT NULL | not displayed |
| **budgets** | `id` | integer PK autoincrement | |
| | `categoryId` (`category_id`) | integer FK (nullable) | comment says `null` = overall budget, **but no code ever creates a null-category budget** |
| | `amount` | integer NOT NULL | cents |
| | `period` | text NOT NULL default `'monthly'` | only `'monthly'` used |
| | `startDate` (`start_date`) | integer timestamp_ms NOT NULL | **written by `setBudget`, never read by any query** |
| | `createdAt` | integer timestamp_ms NOT NULL | |
| **receipts** | `id`,`merchant`,`date`,`printedTotal`,`computedTotal`,`imageUri`,`createdAt` | see schema | **write-only table** — saved by `saveReceipt`, no screen reads it |
| **receipt_items** | `id`,`receiptId`(FK NOT NULL),`name`,`price`(cents),`categoryId`(FK) | see schema | **write-only** — no screen reads it |
| **category_hints** | `id`,`token`,`categoryId`(FK NOT NULL),`weight`(default 1) | + unique index `(token, categoryId)` | learned categorization |
| **settings** | `key` (text PK), `value` (text NOT NULL, JSON) | key/value | added for Home layout (migration `0001_eminent_domino.sql`) |

### Migrations
`drizzle/` has `0000_dizzy_loa.sql` (initial 7 tables) and `0001_eminent_domino.sql` (settings table). Both registered in `drizzle/migrations.js` and `drizzle/meta/_journal.json`; run at startup by `src/db/provider.tsx` via `useMigrations`, followed by an idempotent category seed (`src/db/seed.ts`).

### Columns defined but unused / under-used
- `profile.email` — always `null`.
- `budgets.startDate` — persisted, never queried (budgets resolve by `period='monthly'` only → a budget set last month still applies now; no per-month budget history).
- `budgets.categoryId = null` ("overall budget") — never created by any code path.
- `receipts.*`, `receipt_items.*`, `transactions.receiptId` — written but never surfaced (no receipt history / detail screen).
- Various `createdAt` columns — stored, not displayed.

---

## 3. Feature inventory

Status legend: ✅ complete · 🟡 partial · 🔩 stubbed · ❌ not built

| Feature | File(s) | Tables read/written | Key queries / selectors | Status | Notes / deviations |
|---|---|---|---|---|---|
| Onboarding (welcome→about→reasons→balance) | `src/app/onboarding/*`, `src/state/onboarding.tsx`, `src/db/profile.ts` | writes `profile` | `completeOnboarding` insert | ✅ | Email dropped from UI by design. Currency hardcoded `'USD'` at write (`profile.ts`); UI shows `$` (`balance.tsx`). |
| Profile gating / splash | `src/app/(tabs)/_layout.tsx`, `src/db/provider.tsx`, `src/hooks/use-profile.ts` | reads `profile` | `useProfile` (live) | ✅ | No-profile → redirect to onboarding. |
| Natural-language quick-add | `src/app/add.tsx`, `src/lib/nl-parser.ts`, `src/lib/categorize.ts`, `src/components/entry-form.tsx` | writes `transactions`, `category_hints` | `parseEntry`, `guessCategory`, `createTransaction` | ✅ | On-device heuristic, no model. Parses amount/type/category/relative date; editable preview. Reinforces hints on save. |
| Transaction list (grouped by day) | `src/app/(tabs)/transactions.tsx`, `src/components/swipeable-transaction-row.tsx` | reads `transactions`⋈`categories` | `useTransactions` (live) | ✅ | Swipe-to-delete; tap → edit. |
| Edit / delete transaction | `src/app/transaction/[id].tsx`, `src/db/transactions.ts` | read/update/delete `transactions` (+ `category_hints` on update) | `updateTransaction`, `deleteTransaction` | ✅ | Modal. |
| Categories (add / delete) | `src/app/(tabs)/categories.tsx`, `src/db/categories.ts`, `src/data/default-categories.ts` | read/write `categories` | `useCategories` (live) | ✅ | Delete leaves transactions' `category_id` dangling → shown as "Uncategorized". No edit/rename. 13 seeded defaults. |
| Receipt scanner | `src/app/receipt.tsx`, `src/lib/receipt-parser.ts`, `src/lib/ocr.ts`, `src/lib/image-store.ts`, `src/db/receipts.ts` | writes `receipts`,`receipt_items`,`transactions`,`category_hints` | `saveReceipt` (DB txn), `parseReceipt` | 🟡 | **OCR is stubbed** (`ocr.ts` throws) → flow always falls back to **manual entry** of the visual receipt. Capture/library/manual all reach the same editable review screen with item rows + printed-vs-computed reconciliation. Saves exactly **one** expense transaction. Receipt rows are written but never read back. |
| Per-category monthly budgets | `src/app/(tabs)/budgets.tsx`, `src/app/budget/[id].tsx`, `src/db/budgets.ts`, `src/hooks/use-budgets.ts`, `src/components/budget-bar.tsx` | read/write `budgets`; read `transactions` | `useBudgetProgress`, `setBudget`/`clearBudget` | ✅ | Spent derived live; "left/over" + bar. Monthly only. |
| Category ring chart | `src/components/spend-ring.tsx`, `src/hooks/use-budgets.ts` | reads `transactions`⋈`categories` | `useMonthSpendByCategory` (live) | ✅ | SVG donut, this-month expenses. On Home (when spend>0). |
| Insights tab (host) | `src/app/(tabs)/insights.tsx` | — | — | ✅ | Month pager; hosts heatmap + trend cards. |
| Heatmap calendar | `src/components/heatmap-calendar.tsx`, `src/app/day/[date].tsx` | reads via selector; day screen reads `transactions` | `useDailySpend` (live) | ✅ | 5-bucket shading vs month max; legend; empty state; tap day → `day/[date]` filtered list (reuses swipeable row). |
| Spending trend chart | `src/components/trend-chart.tsx` | reads via selector | `useSpendTrend` (live) | ✅ | SVG bars; Weekly(8)/Monthly(6) toggle; current period highlighted; y/x axis labels; empty state. |
| Safe-to-spend | `src/components/safe-to-spend-card.tsx` | reads via selectors | `useSafeToSpend`, `useBudgetStatus` (live) | ✅ | Tone comfortable/low(amber)/over(red); no-budget → prompt linking to `/budgets`. Home widget. |
| Home customization | `src/app/customize-home.tsx`, `src/hooks/use-home-layout.ts`, `src/lib/home-layout.ts`, `src/db/settings.ts` | read/write `settings` | `useHomeLayout` (live), `saveHomeLayout` | ✅ | Show/hide switches + **up/down reorder** (not drag — see §7). 7 widgets; persists to `settings`; survives restart. |
| Home dashboard | `src/app/(tabs)/index.tsx`, `src/hooks/use-finances.ts` | reads `transactions` (+ derived) | `useFinances`, `useHomeLayout`, etc. | ✅ | Renders visible widgets in saved order; balance + month in/out/net; quick-add dock + camera. |
| Insights debug screen | `src/app/insights-debug.tsx` | reads selectors; writes `transactions` (test buttons) | all insights selectors | 🟡 | Throwaway dev screen at `/insights-debug`, not linked from any nav. Still present in the tree. |

---

## 4. Data flow & linkage map

**Single source of truth = `transactions`.** Balance, month totals, ring, budgets-spent, heatmap, trend, and safe-to-spend are all **SUM/GROUP BY derivations** over `transactions` via `useLiveQuery`. No screen stores or caches its own copy of spend/balance figures. Verified across `use-finances.ts`, `use-budgets.ts`, `use-insights.ts`.

**(a) Add a typed transaction** (`add.tsx` → `createTransaction`, `src/db/transactions.ts`)
- Writes: 1 row in `transactions`; if a category is chosen, upserts `category_hints` (weights) via `reinforceHints`.
- Re-derives automatically (all live): `useFinances` (balance, month in/out/net), `useTransactions` (list + day screen), `useMonthSpendByCategory`/ring, `useBudgetProgress`/`useBudgetStatus`/bars, `useDailySpend`/heatmap, `useSpendTrend`/trend, `useSafeToSpend`. `useHints` updates the parser.

**(b) Scan/enter a receipt** (`receipt.tsx` → `saveReceipt`, `src/db/receipts.ts`)
- Writes in one DB transaction: 1 `receipts` row, N `receipt_items` rows, **1 `transactions` row** (`type='expense'`, `amount = computed items total`, `receiptId` link). Then `reinforceHints` on the merchant.
- Re-derives: identical to (a) — every figure flows from the single inserted `transactions` row. The `receipts`/`receipt_items` rows are **not** read by anything (dead-end writes).
- ⚠️ Linkage note: the displayed amount derives from `transactions.amount`, which is set to the **computed** items total, not the printed total — if the user leaves them mismatched, the saved transaction uses the computed sum.

**(c) Set a budget** (`budget/[id].tsx` → `setBudget`, `src/db/budgets.ts`)
- Writes: upserts 1 `budgets` row (category, amount, `period='monthly'`, `startDate=month start`). No spend stored.
- Re-derives: `useBudgetProgress` (Budgets tab + Home budgets card), `useBudgetStatus`/`useSafeToSpend` (safe-to-spend), all live.

**Bypass / linkage risks**
- No screen bypasses `transactions` for money figures. ✅ single source of truth holds.
- The **`day/[date]` screen** filters `useTransactions()` in JS (`isSameDay`) rather than reading `useDailySpend` — fine (it needs the rows, not the totals) and still fully reactive, but it is a second query path over the same source.
- `receipts`/`receipt_items` are an isolated write-only branch — not a correctness risk, but the data is currently unreachable from the UI.

---

## 5. Insights data layer

`src/hooks/use-insights.ts` — one shared module, **all selectors reactive** via `useLiveQuery` (backed by `enableChangeListener: true` in `src/db/client.ts`); update on any write with no restart. Conventions: cents, epoch-ms, current calendar month in local tz.

| Selector | Returns | Reactive |
|---|---|---|
| `useMonthTotals(month)` | `{ incomeCents, expenseCents, netCents }` | ✅ |
| `useSpendByCategory(month)` | `[{ categoryId, name, icon, color, spentCents }]` (expenses, desc) | ✅ |
| `useDailySpend(month)` | `[{ dateMs, spentCents }]`, every day incl. zeros (JS-bucketed for local tz) | ✅ |
| `useSpendTrend({unit,count})` | `[{ periodLabel, periodStartMs, spentCents }]` by week/month | ✅ |
| `useBudgetStatus(month)` | `[{ categoryId, name, icon, color, budgetCents, spentCents, remainingCents }]` | ✅ |
| `useSafeToSpend(month)` | `{ hasBudgets:false }` or `{ hasBudgets:true, totalRemainingCents, daysLeft, perDayCents }` | ✅ |

Other reactive hooks (pre-existing, same pattern): `useFinances`, `useTransactions`, `useCategories`, `useHints`, `useBudgetProgress`/`useMonthSpendByCategory`/`useBudgets` (`use-budgets.ts`), `useHomeLayout`.

> Overlap note: `useSpendByCategory` (use-insights) and `useMonthSpendByCategory` (use-budgets) compute the same thing in two places; both are correct and live, but it's duplicated logic.

---

## 6. Known gaps, TODOs, placeholders

- 🔩 **OCR is a stub** (`src/lib/ocr.ts` throws). The "Scan receipt" path never extracts text on this branch — it silently falls back to manual entry. The processing spinner ("Reading your receipt…") is shown briefly even though no OCR runs.
- 🟡 **Receipts are write-only.** No receipt history/detail screen; `receipts`, `receipt_items`, and `transactions.receiptId` are never read back.
- 🟡 **Debug screen shipped in-tree.** `src/app/insights-debug.tsx` (route `/insights-debug`) is a throwaway test harness with buttons that insert/delete transactions; unlinked but present.
- ⚠️ **"You can change it later" is unfulfilled.** Onboarding (`balance.tsx`) and budgets caption promise editing starting balance/profile later, but there is **no settings/profile-edit screen**. Starting balance can't be changed after onboarding.
- ⚠️ **Currency is effectively fixed to USD.** Written as `'USD'` (`profile.ts`); onboarding shows a `$` symbol only; no currency picker. `formatMoney`/`currencySymbol` support others, but nothing sets them.
- ⚠️ **`budgets.startDate` ignored.** Budgets have no month scoping in queries, so a budget persists across months (no historical budget per month).
- ⚠️ **Android `RECORD_AUDIO` permission** is declared in `app.json` but nothing in the code uses audio — likely template leftover.
- ℹ️ **Home reorder is buttons, not drag** (deliberate — see §7).

---

## 7. Deviations from `budget-app-spec.md`

The spec file is absent, so this compares against the spec sections cited in code comments and the feature intent.

**Matches intent:**
- Single source of truth = `transactions`; all money derived, never persisted (spec §6) — holds across the app.
- Money in integer cents, dates in epoch ms (spec §6) — holds.
- On-device, no network/API anywhere (no fetch/API keys in code) — holds.
- NL quick-add with learned categorization (spec §4/§6.3) — implemented.
- Receipt → single expense transaction, free tier, one category for the whole receipt (spec §5.4) — implemented.
- Per-category monthly budgets with live spent (spec §9) — implemented.

**Differences / deviations:**
1. **OCR not bundled here** — the receipt scanner's headline capability is stubbed on this (Expo Go) branch; real OCR is documented as living on a separate dev-build branch. Net: receipt entry is effectively manual.
2. **Insights selector signature differs from the Prompt-0 wording** — spec/prompt described `useSpendTrend('weekly'|'monthly')`; the built selector takes `{ unit, count }` (`use-insights.ts`). Consumers use the real signature.
3. **Home customization uses up/down reorder, not drag-to-reorder** — the spec's UI example said drag; implemented as accessible up/down controls + switches to avoid adding a reorder library under the SDK-54/dev-build constraints. Acceptance ("reordering persists") is met.
4. **Home customization covers 7 widgets** (adds the existing `budgets` card) vs the six listed in the prompt — superset, ordering/visibility only.
5. **Receipt data not surfaced** — spec implies receipts are stored; they are, but with no read-back UI.
6. **No profile/settings editing** despite UI copy promising it; **currency fixed to USD**.
7. **Extra in-tree debug screen** (`insights-debug.tsx`) not part of any spec'd surface.

---

*Generated as a read-only inventory. No source files were modified.*
