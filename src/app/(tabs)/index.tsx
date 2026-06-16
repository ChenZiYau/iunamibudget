import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TransactionRow } from '@/components/transaction-row';
import { Colors } from '@/constants/theme';
import { useFinances } from '@/hooks/use-finances';
import { useProfile } from '@/hooks/use-profile';
import { useTransactions } from '@/hooks/use-transactions';
import { formatMoney } from '@/lib/money';

export default function Home() {
  const { profile } = useProfile();
  const currency = profile?.currency ?? 'USD';
  const finances = useFinances(profile?.startingBalance ?? 0);
  const { data: recent } = useTransactions(8);

  const greeting = profile?.name ? `Hi, ${profile.name}` : 'Your money';

  return (
    <View style={styles.container}>
      <SafeAreaView edges={['top']} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <Text style={styles.greeting}>{greeting}</Text>

          {/* Balance card */}
          <Animated.View entering={FadeInDown.duration(400)} style={styles.balanceCard}>
            <Text style={styles.balanceLabel}>Current balance</Text>
            <Text style={styles.balanceValue}>{formatMoney(finances.balance, currency)}</Text>
            <View style={styles.monthRow}>
              <View style={styles.monthItem}>
                <Text style={styles.monthLabel}>In</Text>
                <Text style={[styles.monthValue, { color: Colors.dark.income }]}>
                  {formatMoney(finances.monthIncome, currency)}
                </Text>
              </View>
              <View style={styles.monthDivider} />
              <View style={styles.monthItem}>
                <Text style={styles.monthLabel}>Out</Text>
                <Text style={[styles.monthValue, { color: Colors.dark.expense }]}>
                  {formatMoney(finances.monthExpense, currency)}
                </Text>
              </View>
              <View style={styles.monthDivider} />
              <View style={styles.monthItem}>
                <Text style={styles.monthLabel}>Net</Text>
                <Text style={styles.monthValue}>
                  {formatMoney(finances.monthNet, currency, { signed: true })}
                </Text>
              </View>
            </View>
          </Animated.View>

          {/* Recent */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent</Text>
            {recent.length > 0 && (
              <Pressable onPress={() => router.push('/transactions')}>
                <Text style={styles.seeAll}>See all</Text>
              </Pressable>
            )}
          </View>

          {recent.length === 0 ? (
            <Animated.View entering={FadeInDown.delay(150)} style={styles.empty}>
              <Text style={styles.emptyEmoji}>👋</Text>
              <Text style={styles.emptyTitle}>No transactions yet</Text>
              <Text style={styles.emptyBody}>
                Tap the bar below and type something like{'\n'}
                <Text style={styles.mono}>coffee 4.50</Text> to log your first one.
              </Text>
            </Animated.View>
          ) : (
            <View style={styles.list}>
              {recent.map((row) => (
                <TransactionRow
                  key={row.id}
                  row={row}
                  currency={currency}
                  onPress={() => router.push(`/transaction/${row.id}`)}
                />
              ))}
            </View>
          )}
        </ScrollView>

        {/* Persistent quick-add bar + camera */}
        <View style={styles.dock}>
          <Pressable
            style={({ pressed }) => [styles.quickBar, pressed && styles.pressed]}
            onPress={() => router.push('/add')}>
            <Ionicons name="flash" size={18} color={Colors.dark.accent} />
            <Text style={styles.quickBarText}>Quick add — type it in a second</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.cameraBtn, pressed && styles.pressed]}
            onPress={() => router.push('/receipt')}>
            <Ionicons name="camera" size={22} color="#fff" />
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.dark.background },
  flex: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingBottom: 120 },
  greeting: { fontSize: 16, color: Colors.dark.textSecondary, marginTop: 8, marginBottom: 16 },
  balanceCard: {
    backgroundColor: Colors.dark.backgroundElement,
    borderRadius: 24,
    padding: 22,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  balanceLabel: { fontSize: 14, color: Colors.dark.textSecondary },
  balanceValue: { fontSize: 42, fontWeight: '800', color: Colors.dark.text, marginTop: 4 },
  monthRow: { flexDirection: 'row', marginTop: 20, alignItems: 'center' },
  monthItem: { flex: 1, gap: 4 },
  monthLabel: { fontSize: 12, color: Colors.dark.textSecondary, textTransform: 'uppercase' },
  monthValue: { fontSize: 16, fontWeight: '700', color: Colors.dark.text },
  monthDivider: { width: 1, height: 32, backgroundColor: Colors.dark.border, marginHorizontal: 12 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 28,
    marginBottom: 4,
  },
  sectionTitle: { fontSize: 20, fontWeight: '800', color: Colors.dark.text },
  seeAll: { fontSize: 14, fontWeight: '600', color: Colors.dark.accent },
  list: { marginTop: 4 },
  empty: { alignItems: 'center', paddingVertical: 48, gap: 8 },
  emptyEmoji: { fontSize: 40 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: Colors.dark.text },
  emptyBody: { fontSize: 14, color: Colors.dark.textSecondary, textAlign: 'center', lineHeight: 21 },
  mono: { color: Colors.dark.accent, fontWeight: '700' },
  dock: {
    position: 'absolute',
    left: 20,
    right: 20,
    bottom: 24,
    flexDirection: 'row',
    gap: 12,
  },
  quickBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.dark.backgroundElement,
    borderRadius: 18,
    paddingHorizontal: 18,
    height: 56,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  quickBarText: { color: Colors.dark.textSecondary, fontSize: 15, fontWeight: '600' },
  cameraBtn: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: Colors.dark.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.85 },
});
