/**
 * "Safe to spend" widget (Insights Prompt 3).
 *
 * A pure view over the shared `useSafeToSpend` / `useBudgetStatus` selectors —
 * it does NOT query the DB or cache anything. Shows the month's budgeted
 * remaining and a per-day guardrail, tinted by how tight things are. Because
 * the selectors are reactive, logging an expense in a budgeted category shrinks
 * the number immediately and deleting it recovers it, with no refresh. Rolls
 * into a new month automatically (the selectors key off the current month).
 *
 * `useBudgetStatus` is read only to derive the total budget, so the tone can
 * shift comfortable → low as the remaining fraction drops.
 */
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors } from '@/constants/theme';
import { useBudgetStatus, useSafeToSpend } from '@/hooks/use-insights';
import { formatMoney } from '@/lib/money';

/** Amber for the "getting tight" state (not in the base theme palette). */
const AMBER = '#E5A53B';
/** Below this fraction of total budget remaining, warn (amber). */
const LOW_RATIO = 0.2;

export function SafeToSpendCard({ currency }: { currency: string }) {
  const safe = useSafeToSpend();
  const status = useBudgetStatus();

  const totalBudgetCents = useMemo(
    () => status.reduce((s, b) => s + b.budgetCents, 0),
    [status],
  );

  // No budgets → prompt to set them rather than show a meaningless number.
  if (!safe.hasBudgets) {
    return (
      <Pressable
        onPress={() => router.push('/budgets')}
        style={({ pressed }) => [
          styles.card,
          styles.promptCard,
          pressed && styles.pressed,
        ]}>
        <Text style={styles.title}>Safe to spend</Text>
        <Text style={styles.promptBody}>
          Set a budget and we&apos;ll show how much you can still spend this month
          without going over.
        </Text>
        <View style={styles.promptCta}>
          <Text style={styles.promptCtaText}>Set budgets</Text>
          <Ionicons name="arrow-forward" size={16} color={Colors.dark.accent} />
        </View>
      </Pressable>
    );
  }

  const { totalRemainingCents, daysLeft, perDayCents } = safe;
  const over = totalRemainingCents < 0;
  const ratio = totalBudgetCents > 0 ? totalRemainingCents / totalBudgetCents : 0;
  const color = over
    ? Colors.dark.expense
    : ratio < LOW_RATIO
      ? AMBER
      : Colors.dark.accent;

  return (
    <View style={[styles.card, { borderColor: `${color}66` }]}>
      <Text style={styles.title}>Safe to spend</Text>
      <Text style={[styles.amount, { color }]}>
        {formatMoney(totalRemainingCents, currency)}
      </Text>
      {over ? (
        <Text style={[styles.sub, { color }]}>
          over budget — ease off for the rest of the month
        </Text>
      ) : (
        <Text style={styles.sub}>
          ~{formatMoney(perDayCents, currency)}/day for the next {daysLeft}{' '}
          {daysLeft === 1 ? 'day' : 'days'}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.dark.backgroundElement,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    gap: 4,
  },
  promptCard: { gap: 12 },
  pressed: { opacity: 0.85 },
  title: { fontSize: 14, color: Colors.dark.textSecondary },
  amount: { fontSize: 38, fontWeight: '800', marginTop: 2 },
  sub: { fontSize: 14, color: Colors.dark.textSecondary, fontWeight: '600' },
  promptBody: { fontSize: 14, color: Colors.dark.textSecondary, lineHeight: 21 },
  promptCta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  promptCtaText: { fontSize: 15, fontWeight: '700', color: Colors.dark.accent },
});
