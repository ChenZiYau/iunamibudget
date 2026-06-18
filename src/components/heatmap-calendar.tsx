/**
 * Spending heatmap calendar (Insights Prompt 1).
 *
 * A pure view over the shared `useDailySpend(month)` selector — it does NOT
 * query the DB or cache anything. Each day cell is shaded by that day's spend
 * relative to the month's busiest day, so a new transaction / scanned receipt
 * landing on a day re-shades it automatically (the selector is reactive).
 */
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Accent, Colors } from '@/constants/theme';
import { useDailySpend } from '@/hooks/use-insights';
import { isSameDay, startOfWeek } from '@/lib/date';
import { formatMoney } from '@/lib/money';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Accent opacity per intensity bucket (index 0 = no spend). */
const LEVEL_ALPHA = [0, 0.16, 0.36, 0.6, 0.85];

/** Map a day's spend to a 0–4 bucket relative to the month's max daily spend. */
function bucketFor(spentCents: number, maxCents: number): number {
  if (spentCents <= 0 || maxCents <= 0) return 0;
  const ratio = spentCents / maxCents;
  // Four non-empty buckets; the busiest day(s) land in the top bucket.
  return Math.min(4, Math.ceil(ratio * 4));
}

function levelColor(level: number): string {
  if (level <= 0) return Colors.dark.backgroundElement;
  return `rgba(108, 99, 255, ${LEVEL_ALPHA[level]})`;
}

type Props = {
  month: Date;
  currency: string;
  onSelectDay: (dateMs: number) => void;
};

export function HeatmapCalendar({ month, currency, onSelectDay }: Props) {
  const days = useDailySpend(month);

  const { weeks, maxCents, totalCents } = useMemo(() => {
    const maxCents = days.reduce((m, d) => Math.max(m, d.spentCents), 0);
    const totalCents = days.reduce((s, d) => s + d.spentCents, 0);

    // Pad the first week with leading blanks so day 1 sits under its weekday
    // (Monday-first, matching the rest of the app's week math).
    const first = days[0] ? new Date(days[0].dateMs) : startOfWeek(month);
    const leadingBlanks = Math.round(
      (first.getTime() - startOfWeek(first).getTime()) / 86_400_000,
    );

    const cells: ({ dateMs: number; spentCents: number } | null)[] = [
      ...Array<null>(leadingBlanks).fill(null),
      ...days,
    ];
    while (cells.length % 7 !== 0) cells.push(null);

    const weeks: (typeof cells)[] = [];
    for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

    return { weeks, maxCents, totalCents };
  }, [days, month]);

  const today = new Date();

  if (totalCents === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyEmoji}>🗓️</Text>
        <Text style={styles.emptyText}>No spending recorded this month.</Text>
        <Text style={styles.emptySub}>
          Days you spend on will shade in here as you add transactions.
        </Text>
      </View>
    );
  }

  return (
    <View>
      <View style={styles.weekRow}>
        {WEEKDAYS.map((w) => (
          <Text key={w} style={styles.weekdayLabel}>
            {w}
          </Text>
        ))}
      </View>

      {weeks.map((week, wi) => (
        <View key={wi} style={styles.weekRow}>
          {week.map((cell, di) => {
            if (!cell) return <View key={di} style={styles.cell} />;
            const date = new Date(cell.dateMs);
            const level = bucketFor(cell.spentCents, maxCents);
            const isToday = isSameDay(date, today);
            const hasSpend = cell.spentCents > 0;
            return (
              <Pressable
                key={di}
                onPress={() => onSelectDay(cell.dateMs)}
                style={({ pressed }) => [
                  styles.cell,
                  styles.dayCell,
                  { backgroundColor: levelColor(level) },
                  isToday && styles.today,
                  pressed && styles.pressed,
                ]}>
                <Text style={[styles.dayNum, level >= 3 && styles.dayNumStrong]}>
                  {date.getDate()}
                </Text>
                {hasSpend && (
                  <View
                    style={[styles.dot, level >= 3 ? styles.dotStrong : styles.dotSoft]}
                  />
                )}
              </Pressable>
            );
          })}
        </View>
      ))}

      <Legend maxCents={maxCents} currency={currency} />
    </View>
  );
}

function Legend({ maxCents, currency }: { maxCents: number; currency: string }) {
  return (
    <View style={styles.legend}>
      <Text style={styles.legendLabel}>Less</Text>
      {LEVEL_ALPHA.map((_, level) => (
        <View
          key={level}
          style={[styles.legendSwatch, { backgroundColor: levelColor(level) }]}
        />
      ))}
      <Text style={styles.legendLabel}>More</Text>
      <Text style={styles.legendMax}>· up to {formatMoney(maxCents, currency)}/day</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  weekRow: { flexDirection: 'row', gap: 6, marginBottom: 6 },
  weekdayLabel: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: Colors.dark.textSecondary,
  },
  cell: { flex: 1, aspectRatio: 1 },
  dayCell: {
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  today: { borderWidth: 1.5, borderColor: Accent },
  pressed: { opacity: 0.6 },
  dayNum: { fontSize: 13, fontWeight: '600', color: Colors.dark.textSecondary },
  dayNumStrong: { color: '#fff' },
  dot: { width: 4, height: 4, borderRadius: 2 },
  dotSoft: { backgroundColor: Accent },
  dotStrong: { backgroundColor: '#fff' },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
    flexWrap: 'wrap',
  },
  legendLabel: { fontSize: 11, color: Colors.dark.textSecondary },
  legendSwatch: { width: 16, height: 16, borderRadius: 4 },
  legendMax: { fontSize: 11, color: Colors.dark.textSecondary, marginLeft: 4 },
  empty: { alignItems: 'center', paddingVertical: 48, gap: 8 },
  emptyEmoji: { fontSize: 40 },
  emptyText: { fontSize: 16, fontWeight: '700', color: Colors.dark.text },
  emptySub: {
    fontSize: 13,
    color: Colors.dark.textSecondary,
    textAlign: 'center',
    paddingHorizontal: 24,
    lineHeight: 19,
  },
});
