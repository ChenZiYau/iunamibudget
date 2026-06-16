# Budget App — Slice 1 (Foundation + Natural-Language Entry)

An offline-first, manual budgeting app whose wedge is **effortless capture**.
This is **Slice 1** of the build roadmap: a usable app you'd actually open.

> Stack: Expo SDK 56 · React Native 0.85 · TypeScript · Expo Router (file-based)
> · Drizzle ORM over `expo-sqlite` · `react-native-reanimated`. Dark theme,
> `#6C63FF` accent. No account, no backend, no API keys.

## What's in Slice 1

- **Onboarding** (no account, ~3 screens): welcome → about you (name + age
  range) → reasons → starting balance. Email is intentionally dropped from the
  UI (kept as a nullable column for future sync). Writes one `profile` row.
- **Natural-language quick-add** (the headline): type `coffee 4.50`,
  `groceries 80 tesco`, `salary 2000` → an on-device heuristic parser extracts
  amount, type, category, note and date into an editable preview. No model.
- **Learned categorization**: confirming a category reinforces `category_hints`,
  so the parser gets smarter at your wording over time.
- **Home**: current balance, this-month in/out/net, recent transactions, a
  persistent quick-add dock.
- **Transactions**: grouped by day, tap to edit, swipe to delete.
- **Categories**: emoji + colour defaults seeded on first run; add/delete custom.

Balances and month totals are **derived** from `transactions` via SUM queries —
never persisted (single source of truth).

## Running it

```bash
npm install
npm start            # then press i / a, or scan with Expo Go
```

## Database / Drizzle

Schema lives in `src/db/schema.ts` (money as integer cents, dates as epoch ms).
Migrations are generated SQL bundled for the on-device SQLite migrator.

```bash
npm run db:generate  # after editing the schema, regenerates drizzle/*.sql
```

Migrations + the first-run category seed run in `src/db/provider.tsx` before the
UI mounts.

## Project layout

```
src/
  app/                 Expo Router routes
    _layout.tsx        root: GestureHandler + DB provider + Stack
    (tabs)/            Home · Transactions · Categories (gated on profile)
    onboarding/        welcome -> about -> reasons -> balance
    add.tsx            natural-language quick-add (modal)
    transaction/[id]   edit / delete (modal)
  db/                  client, schema, migrations runner, seed, mutations
  lib/                 nl-parser, categorize, money, date helpers
  hooks/               useLiveQuery-backed reactive data hooks
  components/          shared UI (entry form, rows, pickers, buttons)
```

## Not in Slice 1 (next slices)

Receipt scanner + Groq AI tier (Slice 2), budgets + ring chart (Slice 3),
polish pass (Slice 4). The schema already defines `receipts` / `receipt_items`
so no migration is needed when Slice 2 lands.
