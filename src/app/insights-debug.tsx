/**
 * THROWAWAY debug screen for Insights Prompt 0 — delete before shipping.
 *
 * Not linked from the tab bar; reach it manually at `/insights-debug`. It
 * dumps every shared insights selector for the current month and lets you add
 * / delete a test expense to prove reactivity: tap "Add $12.34", and every
 * value below updates with no refresh; tap "Delete" and they revert.
 */
import { desc } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors } from '@/constants/theme';
import { db } from '@/db/client';
import { receiptItems, receipts, transactions } from '@/db/schema';
import { createTransaction, deleteTransaction } from '@/db/transactions';
import {
  useBudgetStatus,
  useDailySpend,
  useMonthTotals,
  useSafeToSpend,
  useSpendByCategory,
  useSpendTrend,
} from '@/hooks/use-insights';
import { formatMoney } from '@/lib/money';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

export default function InsightsDebug() {
  const [busy, setBusy] = useState(false);

  const totals = useMonthTotals();
  const byCategory = useSpendByCategory();
  const daily = useDailySpend();
  const trendWeekly = useSpendTrend({ unit: 'week', count: 6 });
  const trendMonthly = useSpendTrend({ unit: 'month', count: 6 });
  const status = useBudgetStatus();
  const safe = useSafeToSpend();

  // Most-recent transaction, so the delete button targets our test row.
  const latest = useLiveQuery(
    db.select().from(transactions).orderBy(desc(transactions.id)).limit(1),
  );
  const latestId = latest.data?.[0]?.id;

  // --- Raw row dump (Receipt-balance debug; Step 1 of the debug prompt) ------
  const rawTx = useLiveQuery(
    db
      .select({
        id: transactions.id,
        amount: transactions.amount,
        type: transactions.type,
        categoryId: transactions.categoryId,
        date: transactions.date,
        receiptId: transactions.receiptId,
      })
      .from(transactions)
      .orderBy(desc(transactions.createdAt))
      .limit(10),
  );
  const rawReceipts = useLiveQuery(
    db
      .select({
        id: receipts.id,
        merchant: receipts.merchant,
        printedTotal: receipts.printedTotal,
        computedTotal: receipts.computedTotal,
        imageUri: receipts.imageUri,
      })
      .from(receipts)
      .orderBy(desc(receipts.createdAt))
      .limit(5),
  );
  const rawItems = useLiveQuery(
    db
      .select({
        id: receiptItems.id,
        receiptId: receiptItems.receiptId,
        name: receiptItems.name,
        price: receiptItems.price,
        categoryId: receiptItems.categoryId,
      })
      .from(receiptItems)
      .orderBy(desc(receiptItems.receiptId))
      .limit(20),
  );

  const daysWithSpend = daily.filter((d) => d.spentCents > 0);

  return (
    <View style={styles.container}>
      <SafeAreaView edges={['top']} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <Text style={styles.heading}>Insights debug</Text>

          <View style={styles.row}>
            <Pressable
              disabled={busy}
              style={({ pressed }) => [styles.btn, pressed && styles.pressed]}
              onPress={async () => {
                setBusy(true);
                await createTransaction({
                  amount: 1234,
                  type: 'expense',
                  categoryId: null,
                  note: 'insights debug test',
                  date: new Date(),
                });
                setBusy(false);
              }}>
              <Text style={styles.btnText}>Add $12.34</Text>
            </Pressable>
            <Pressable
              disabled={busy || latestId == null}
              style={({ pressed }) => [
                styles.btn,
                styles.btnDanger,
                (busy || latestId == null) && styles.disabled,
                pressed && styles.pressed,
              ]}
              onPress={async () => {
                if (latestId == null) return;
                setBusy(true);
                await deleteTransaction(latestId);
                setBusy(false);
              }}>
              <Text style={styles.btnText}>Delete latest (#{latestId ?? '—'})</Text>
            </Pressable>
          </View>

          <Section title={`RAW transactions (${rawTx.data?.length ?? 0}) — id·amount·TYPE·cat·date·receiptId`}>
            {(rawTx.data ?? []).map((t) => (
              <Text key={t.id} style={styles.line}>
                #{t.id} {formatMoney(t.amount)} type={String(t.type)} cat=
                {String(t.categoryId)} {new Date(t.date).toISOString().slice(0, 10)} rcpt=
                {String(t.receiptId)}
              </Text>
            ))}
          </Section>

          <Section title={`RAW receipts (${rawReceipts.data?.length ?? 0})`}>
            {(rawReceipts.data ?? []).map((r) => (
              <Text key={r.id} style={styles.line}>
                #{r.id} {r.merchant ?? '(none)'} printed=
                {r.printedTotal != null ? formatMoney(r.printedTotal) : '—'} computed=
                {r.computedTotal != null ? formatMoney(r.computedTotal) : '—'} img=
                {r.imageUri ? 'yes' : 'no'}
              </Text>
            ))}
          </Section>

          <Section title={`RAW receipt_items (${rawItems.data?.length ?? 0})`}>
            {(rawItems.data ?? []).map((it) => (
              <Text key={it.id} style={styles.line}>
                #{it.id} rcpt={it.receiptId} {it.name} {formatMoney(it.price)} cat=
                {String(it.categoryId)}
              </Text>
            ))}
          </Section>

          <Section title="useMonthTotals">
            <Text style={styles.line}>income: {formatMoney(totals.incomeCents)}</Text>
            <Text style={styles.line}>expense: {formatMoney(totals.expenseCents)}</Text>
            <Text style={styles.line}>net: {formatMoney(totals.netCents)}</Text>
          </Section>

          <Section title={`useSpendByCategory (${byCategory.length})`}>
            {byCategory.map((c) => (
              <Text key={`${c.categoryId}`} style={styles.line}>
                {c.icon} {c.name}: {formatMoney(c.spentCents)}
              </Text>
            ))}
          </Section>

          <Section title={`useDailySpend (${daily.length} days, ${daysWithSpend.length} with spend)`}>
            {daysWithSpend.map((d) => (
              <Text key={d.dateMs} style={styles.line}>
                {new Date(d.dateMs).toLocaleDateString()}: {formatMoney(d.spentCents)}
              </Text>
            ))}
          </Section>

          <Section title="useSpendTrend weekly (6)">
            {trendWeekly.map((p) => (
              <Text key={p.periodStartMs} style={styles.line}>
                {p.periodLabel}: {formatMoney(p.spentCents)}
              </Text>
            ))}
          </Section>

          <Section title="useSpendTrend monthly (6)">
            {trendMonthly.map((p) => (
              <Text key={p.periodStartMs} style={styles.line}>
                {p.periodLabel}: {formatMoney(p.spentCents)}
              </Text>
            ))}
          </Section>

          <Section title={`useBudgetStatus (${status.length})`}>
            {status.map((b) => (
              <Text key={b.categoryId} style={styles.line}>
                {b.icon} {b.name}: {formatMoney(b.spentCents)} / {formatMoney(b.budgetCents)} →{' '}
                {formatMoney(b.remainingCents)} left
              </Text>
            ))}
          </Section>

          <Section title="useSafeToSpend">
            {safe.hasBudgets ? (
              <>
                <Text style={styles.line}>remaining: {formatMoney(safe.totalRemainingCents)}</Text>
                <Text style={styles.line}>daysLeft: {safe.daysLeft}</Text>
                <Text style={styles.line}>perDay: {formatMoney(safe.perDayCents)}</Text>
              </>
            ) : (
              <Text style={styles.line}>hasBudgets: false (set a budget to see this)</Text>
            )}
          </Section>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.dark.background },
  flex: { flex: 1 },
  scroll: { padding: 20, gap: 16 },
  heading: { fontSize: 24, fontWeight: '800', color: Colors.dark.text },
  row: { flexDirection: 'row', gap: 10 },
  btn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: Colors.dark.accentSoft,
  },
  btnDanger: { backgroundColor: `${Colors.dark.expense}22` },
  btnText: { color: Colors.dark.text, fontWeight: '700' },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.7 },
  section: {
    backgroundColor: Colors.dark.backgroundElement,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    gap: 4,
  },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: Colors.dark.accent, marginBottom: 4 },
  line: { fontSize: 13, color: Colors.dark.textSecondary, fontVariant: ['tabular-nums'] },
});
