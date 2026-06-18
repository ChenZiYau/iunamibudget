import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { HeatmapCalendar } from '@/components/heatmap-calendar';
import { TrendChart } from '@/components/trend-chart';
import { Colors } from '@/constants/theme';
import { useProfile } from '@/hooks/use-profile';
import { startOfDay, startOfMonth } from '@/lib/date';

/** True when `month` is the current calendar month (so "next" is disabled). */
function isCurrentMonth(month: Date): boolean {
  const now = new Date();
  return month.getFullYear() === now.getFullYear() && month.getMonth() === now.getMonth();
}

export default function Insights() {
  const { profile } = useProfile();
  const currency = profile?.currency ?? 'USD';

  // Anchor on the first of the month so paging is stable across renders.
  const [month, setMonth] = useState(() => startOfMonth(new Date()));

  const shiftMonth = (delta: number) =>
    setMonth((m) => new Date(m.getFullYear(), m.getMonth() + delta, 1));

  const atCurrent = isCurrentMonth(month);
  const monthLabel = month.toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  return (
    <View style={styles.container}>
      <SafeAreaView edges={['top']} style={styles.flex}>
        <View style={styles.header}>
          <Text style={styles.heading}>Insights</Text>
        </View>

        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}>
          <View style={styles.card}>
            <View style={styles.monthBar}>
              <Pressable
                hitSlop={10}
                onPress={() => shiftMonth(-1)}
                style={({ pressed }) => [styles.navBtn, pressed && styles.pressed]}>
                <Ionicons name="chevron-back" size={20} color={Colors.dark.text} />
              </Pressable>
              <Text style={styles.monthLabel}>{monthLabel}</Text>
              <Pressable
                hitSlop={10}
                disabled={atCurrent}
                onPress={() => shiftMonth(1)}
                style={({ pressed }) => [
                  styles.navBtn,
                  atCurrent && styles.navBtnDisabled,
                  pressed && styles.pressed,
                ]}>
                <Ionicons name="chevron-forward" size={20} color={Colors.dark.text} />
              </Pressable>
            </View>

            <Text style={styles.subtitle}>Spending by day — darker means more spent.</Text>

            <HeatmapCalendar
              month={month}
              currency={currency}
              onSelectDay={(dateMs) =>
                router.push(`/day/${startOfDay(new Date(dateMs)).getTime()}`)
              }
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Spending trend</Text>
            <Text style={styles.subtitle}>Are you trending up or down over time?</Text>
            <TrendChart currency={currency} />
          </View>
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
  scroll: { paddingHorizontal: 20, paddingBottom: 40, gap: 16 },
  card: {
    backgroundColor: Colors.dark.backgroundElement,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.dark.text,
    marginBottom: 2,
  },
  monthBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  navBtn: { padding: 4, borderRadius: 8 },
  navBtnDisabled: { opacity: 0.25 },
  pressed: { opacity: 0.6 },
  monthLabel: { fontSize: 17, fontWeight: '700', color: Colors.dark.text },
  subtitle: {
    fontSize: 13,
    color: Colors.dark.textSecondary,
    marginBottom: 16,
  },
});
