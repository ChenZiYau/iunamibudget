/**
 * Day detail — transactions for a single day (Insights Prompt 1).
 *
 * Reached by tapping a heatmap cell. `date` is the day's local-midnight epoch
 * ms. Reads the live transactions query and filters to that day, so it stays
 * in sync with edits/deletes; reuses the existing swipeable transaction row.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SwipeableTransactionRow } from '@/components/swipeable-transaction-row';
import { Colors } from '@/constants/theme';
import { deleteTransaction } from '@/db/transactions';
import { useProfile } from '@/hooks/use-profile';
import { useTransactions } from '@/hooks/use-transactions';
import { isSameDay } from '@/lib/date';
import { formatMoney } from '@/lib/money';

export default function DayDetail() {
  const { date } = useLocalSearchParams<{ date: string }>();
  const day = useMemo(() => new Date(Number(date)), [date]);

  const { profile } = useProfile();
  const currency = profile?.currency ?? 'USD';
  const { data } = useTransactions();

  const rows = useMemo(
    () => data.filter((t) => isSameDay(t.date, day)),
    [data, day],
  );

  const spent = useMemo(
    () => rows.filter((r) => r.type === 'expense').reduce((s, r) => s + r.amount, 0),
    [rows],
  );

  const title = day.toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <View style={styles.titleCol}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{formatMoney(spent, currency)} spent</Text>
        </View>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.close}>✕</Text>
        </Pressable>
      </View>

      {rows.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>No transactions on this day.</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {rows.map((item) => (
            <SwipeableTransactionRow
              key={item.id}
              row={item}
              currency={currency}
              onPress={() => router.push(`/transaction/${item.id}`)}
              onDelete={() => deleteTransaction(item.id)}
            />
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.dark.background },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  titleCol: { gap: 2 },
  title: { fontSize: 22, fontWeight: '800', color: Colors.dark.text },
  subtitle: { fontSize: 14, color: Colors.dark.textSecondary },
  close: { fontSize: 20, color: Colors.dark.textSecondary, fontWeight: '700' },
  list: { paddingHorizontal: 20, paddingBottom: 40 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontSize: 16, color: Colors.dark.textSecondary },
});
