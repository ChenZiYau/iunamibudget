import { router } from 'expo-router';
import { useMemo } from 'react';
import { SectionList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SwipeableTransactionRow } from '@/components/swipeable-transaction-row';
import { Colors } from '@/constants/theme';
import { deleteTransaction } from '@/db/transactions';
import { useProfile } from '@/hooks/use-profile';
import { useTransactions, type TransactionRow } from '@/hooks/use-transactions';
import { dayKey, formatDayHeader } from '@/lib/date';

export default function Transactions() {
  const { profile } = useProfile();
  const currency = profile?.currency ?? 'USD';
  const { data } = useTransactions();

  const sections = useMemo(() => {
    const map = new Map<string, { title: string; data: TransactionRow[] }>();
    for (const row of data) {
      const key = dayKey(row.date);
      if (!map.has(key)) map.set(key, { title: formatDayHeader(row.date), data: [] });
      map.get(key)!.data.push(row);
    }
    return [...map.values()];
  }, [data]);

  return (
    <View style={styles.container}>
      <SafeAreaView edges={['top']} style={styles.flex}>
        <Text style={styles.heading}>Transactions</Text>
        {sections.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>Nothing here yet.</Text>
          </View>
        ) : (
          <SectionList
            sections={sections}
            keyExtractor={(item) => String(item.id)}
            stickySectionHeadersEnabled={false}
            contentContainerStyle={styles.list}
            renderSectionHeader={({ section }) => (
              <Text style={styles.sectionHeader}>{section.title}</Text>
            )}
            renderItem={({ item }) => (
              <SwipeableTransactionRow
                row={item}
                currency={currency}
                onPress={() => router.push(`/transaction/${item.id}`)}
                onDelete={() => deleteTransaction(item.id)}
              />
            )}
          />
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.dark.background },
  flex: { flex: 1 },
  heading: {
    fontSize: 28,
    fontWeight: '800',
    color: Colors.dark.text,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 8,
  },
  list: { paddingHorizontal: 20, paddingBottom: 40 },
  sectionHeader: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.dark.textSecondary,
    textTransform: 'uppercase',
    marginTop: 18,
    marginBottom: 4,
  },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontSize: 16, color: Colors.dark.textSecondary },
});
