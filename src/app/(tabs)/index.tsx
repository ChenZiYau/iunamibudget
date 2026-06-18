import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BudgetBar } from '@/components/budget-bar';
import { HeatmapCalendar } from '@/components/heatmap-calendar';
import { SafeToSpendCard } from '@/components/safe-to-spend-card';
import { SpendRing } from '@/components/spend-ring';
import { TransactionRow } from '@/components/transaction-row';
import { TrendChart } from '@/components/trend-chart';
import { Colors } from '@/constants/theme';
import { useBudgetProgress, useMonthSpendByCategory } from '@/hooks/use-budgets';
import { useFinances } from '@/hooks/use-finances';
import { useHomeLayout } from '@/hooks/use-home-layout';
import { useProfile } from '@/hooks/use-profile';
import { useTransactions } from '@/hooks/use-transactions';
import { startOfDay, startOfMonth } from '@/lib/date';
import type { WidgetId } from '@/lib/home-layout';
import { formatMoney } from '@/lib/money';

export default function Home() {
  const { profile } = useProfile();
  const currency = profile?.currency ?? 'USD';
  const finances = useFinances(profile?.startingBalance ?? 0);
  const { data: recent } = useTransactions(8);
  const { data: spend, total: spendTotal } = useMonthSpendByCategory();
  const budgetProgress = useBudgetProgress();
  const { layout } = useHomeLayout();
  // Compact overview: only the categories that actually have a budget set.
  const budgeted = budgetProgress.filter((b) => b.budget != null).slice(0, 3);

  const greeting = profile?.name ? `Hi, ${profile.name}` : 'Your money';

  // Each widget's content, keyed by its stable id. Widgets still read their
  // data from the shared selectors above; this map only decides what a visible
  // widget renders. `null` = nothing meaningful to show right now.
  const widgets: Record<WidgetId, ReactNode> = {
    balance: (
      <View style={styles.balanceCard}>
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
      </View>
    ),

    'safe-to-spend': <SafeToSpendCard currency={currency} />,

    ring:
      spendTotal > 0 ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>This month</Text>
          <View style={styles.ringWrap}>
            <SpendRing data={spend} total={spendTotal} currency={currency} />
          </View>
        </View>
      ) : null,

    budgets:
      budgeted.length > 0 ? (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.sectionTitle}>Budgets</Text>
            <Pressable onPress={() => router.push('/budgets')}>
              <Text style={styles.seeAll}>See all</Text>
            </Pressable>
          </View>
          <View style={styles.budgetList}>
            {budgeted.map(({ category, budget, spent, remaining, ratio, over }) => (
              <View key={category.id} style={styles.budgetItem}>
                <View style={styles.budgetTop}>
                  <Text style={styles.budgetName}>
                    {category.icon} {category.name}
                  </Text>
                  <Text style={[styles.budgetMeta, over > 0 && styles.budgetOver]}>
                    {over > 0
                      ? `${formatMoney(over, currency)} over`
                      : `${formatMoney(remaining, currency)} left`}
                  </Text>
                </View>
                <BudgetBar ratio={ratio} />
                <Text style={styles.budgetSub}>
                  {formatMoney(spent, currency)} of {formatMoney(budget ?? 0, currency)}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ) : null,

    heatmap: (
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Spending heatmap</Text>
        <HeatmapCalendar
          month={startOfMonth(new Date())}
          currency={currency}
          onSelectDay={(dateMs) =>
            router.push(`/day/${startOfDay(new Date(dateMs)).getTime()}`)
          }
        />
      </View>
    ),

    trend: (
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Spending trend</Text>
        <TrendChart currency={currency} />
      </View>
    ),

    recent: (
      <View>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent</Text>
          {recent.length > 0 && (
            <Pressable onPress={() => router.push('/transactions')}>
              <Text style={styles.seeAll}>See all</Text>
            </Pressable>
          )}
        </View>
        {recent.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>👋</Text>
            <Text style={styles.emptyTitle}>No transactions yet</Text>
            <Text style={styles.emptyBody}>
              Tap the bar below and type something like{'\n'}
              <Text style={styles.mono}>coffee 4.50</Text> to log your first one.
            </Text>
          </View>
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
      </View>
    ),
  };

  const visible = layout.filter((w) => w.visible && widgets[w.id] != null);

  return (
    <View style={styles.container}>
      <SafeAreaView edges={['top']} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.topRow}>
            <Text style={styles.greeting}>{greeting}</Text>
            <View style={styles.topActions}>
              <Pressable
                onPress={() => router.push('/customize-home')}
                hitSlop={10}
                style={({ pressed }) => [styles.editBtn, pressed && styles.pressed]}>
                <Ionicons name="options-outline" size={18} color={Colors.dark.textSecondary} />
                <Text style={styles.editText}>Customize</Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/settings')}
                hitSlop={10}
                style={({ pressed }) => [pressed && styles.pressed]}>
                <Ionicons name="settings-outline" size={18} color={Colors.dark.textSecondary} />
              </Pressable>
            </View>
          </View>

          {visible.map((w, i) => (
            <Animated.View
              key={w.id}
              entering={FadeInDown.duration(350)}
              style={i === 0 ? undefined : styles.widgetGap}>
              {widgets[w.id]}
            </Animated.View>
          ))}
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
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    marginBottom: 16,
  },
  greeting: { fontSize: 16, color: Colors.dark.textSecondary },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  editBtn: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  editText: { fontSize: 14, fontWeight: '600', color: Colors.dark.textSecondary },
  widgetGap: { marginTop: 16 },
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
  card: {
    backgroundColor: Colors.dark.backgroundElement,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    gap: 12,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  ringWrap: { alignItems: 'center', paddingTop: 4 },
  budgetList: { gap: 16 },
  budgetItem: { gap: 6 },
  budgetTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  budgetName: { fontSize: 15, fontWeight: '700', color: Colors.dark.text },
  budgetMeta: { fontSize: 13, fontWeight: '700', color: Colors.dark.textSecondary },
  budgetOver: { color: Colors.dark.expense },
  budgetSub: { fontSize: 12, color: Colors.dark.textSecondary },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
