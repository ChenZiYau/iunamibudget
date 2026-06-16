import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors } from '@/constants/theme';
import type { TransactionRow as Row } from '@/hooks/use-transactions';
import { formatMoney } from '@/lib/money';

type Props = {
  row: Row;
  currency: string;
  onPress?: () => void;
};

export function TransactionRow({ row, currency, onPress }: Props) {
  const isIncome = row.type === 'income';
  const title = row.note?.trim() || row.categoryName || 'Transaction';
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View
        style={[
          styles.iconWrap,
          { backgroundColor: `${row.categoryColor ?? Colors.dark.backgroundSelected}22` },
        ]}>
        <Text style={styles.icon}>{row.categoryIcon ?? '❓'}</Text>
      </View>
      <View style={styles.middle}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {row.categoryName ?? 'Uncategorized'}
        </Text>
      </View>
      <Text style={[styles.amount, { color: isIncome ? Colors.dark.income : Colors.dark.text }]}>
        {isIncome ? '+' : '−'}
        {formatMoney(row.amount, currency, { symbol: true })}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  pressed: { opacity: 0.6 },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: { fontSize: 20 },
  middle: { flex: 1, gap: 2 },
  title: { fontSize: 16, fontWeight: '600', color: Colors.dark.text },
  subtitle: { fontSize: 13, color: Colors.dark.textSecondary },
  amount: { fontSize: 16, fontWeight: '700' },
});
