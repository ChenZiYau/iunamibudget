import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BudgetBar } from '@/components/budget-bar';
import { Colors } from '@/constants/theme';
import { useBudgetProgress } from '@/hooks/use-budgets';
import { useProfile } from '@/hooks/use-profile';
import { formatMoney } from '@/lib/money';

export default function Budgets() {
  const { profile } = useProfile();
  const currency = profile?.currency ?? 'USD';
  const progress = useBudgetProgress();

  return (
    <View style={styles.container}>
      <SafeAreaView edges={['top']} style={styles.flex}>
        <View style={styles.header}>
          <Text style={styles.heading}>Budgets</Text>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <Text style={styles.caption}>
            Set a monthly limit per category. Spent updates live and resets each month.
          </Text>

          {progress.map(({ category, budget, spent, remaining, ratio, over }) => (
            <Pressable
              key={category.id}
              onPress={() => router.push(`/budget/${category.id}`)}
              style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
              <View style={styles.cardTop}>
                <View style={[styles.iconWrap, { backgroundColor: `${category.color}22` }]}>
                  <Text style={styles.icon}>{category.icon}</Text>
                </View>
                <View style={styles.titleCol}>
                  <Text style={styles.name}>{category.name}</Text>
                  {budget == null ? (
                    <Text style={styles.unbudgeted}>No budget set</Text>
                  ) : (
                    <Text style={styles.spentLine}>
                      {formatMoney(spent, currency)} of {formatMoney(budget, currency)}
                    </Text>
                  )}
                </View>
                {budget == null ? (
                  <View style={styles.setBtn}>
                    <Text style={styles.setBtnText}>Set budget</Text>
                  </View>
                ) : (
                  <Text style={[styles.remaining, over > 0 && styles.over]}>
                    {over > 0
                      ? `${formatMoney(over, currency)} over`
                      : `${formatMoney(remaining, currency)} left`}
                  </Text>
                )}
              </View>

              {budget != null && (
                <View style={styles.barWrap}>
                  <BudgetBar ratio={ratio} />
                </View>
              )}
            </Pressable>
          ))}

          {progress.length === 0 && (
            <View style={styles.empty}>
              <Ionicons name="wallet-outline" size={40} color={Colors.dark.textSecondary} />
              <Text style={styles.emptyText}>Add expense categories to start budgeting.</Text>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.dark.background },
  flex: { flex: 1 },
  header: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 8 },
  heading: { fontSize: 28, fontWeight: '800', color: Colors.dark.text },
  scroll: { paddingHorizontal: 20, paddingBottom: 40, gap: 10 },
  caption: { fontSize: 14, color: Colors.dark.textSecondary, marginBottom: 6, lineHeight: 20 },
  card: {
    backgroundColor: Colors.dark.backgroundElement,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    gap: 12,
  },
  pressed: { opacity: 0.7 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconWrap: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 18 },
  titleCol: { flex: 1, gap: 2 },
  name: { fontSize: 16, fontWeight: '700', color: Colors.dark.text },
  spentLine: { fontSize: 13, color: Colors.dark.textSecondary },
  unbudgeted: { fontSize: 13, color: Colors.dark.textSecondary },
  remaining: { fontSize: 13, fontWeight: '700', color: Colors.dark.textSecondary },
  over: { color: Colors.dark.expense },
  setBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: Colors.dark.accentSoft,
  },
  setBtnText: { color: Colors.dark.accent, fontSize: 13, fontWeight: '700' },
  barWrap: { marginTop: 2 },
  empty: { alignItems: 'center', paddingVertical: 60, gap: 12 },
  emptyText: { fontSize: 15, color: Colors.dark.textSecondary, textAlign: 'center' },
});
