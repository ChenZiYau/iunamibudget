import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';

import { Colors } from '@/constants/theme';
import type { CategorySpend } from '@/hooks/use-budgets';
import { formatMoney } from '@/lib/money';

type Props = {
  data: CategorySpend[];
  total: number; // cents
  currency: string;
  size?: number;
  showLegend?: boolean;
};

/**
 * This-month spend-by-category donut (spec §9), drawn with react-native-svg —
 * each slice is a category's share of total expense, coloured by the category.
 * The centre shows the month total. No heavy chart dependency.
 */
export function SpendRing({ data, total, currency, size = 180, showLegend = true }: Props) {
  const stroke = 22;
  const radius = (size - stroke) / 2;
  const center = size / 2;
  const circumference = 2 * Math.PI * radius;

  let offset = 0;

  return (
    <View style={styles.container}>
      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size}>
          <G rotation={-90} origin={`${center}, ${center}`}>
            {total <= 0 ? (
              <Circle
                cx={center}
                cy={center}
                r={radius}
                stroke={Colors.dark.backgroundSelected}
                strokeWidth={stroke}
                fill="none"
              />
            ) : (
              data.map((slice) => {
                const fraction = slice.spent / total;
                const dash = fraction * circumference;
                const circle = (
                  <Circle
                    key={slice.categoryId ?? slice.name}
                    cx={center}
                    cy={center}
                    r={radius}
                    stroke={slice.color}
                    strokeWidth={stroke}
                    fill="none"
                    strokeDasharray={`${dash} ${circumference - dash}`}
                    strokeDashoffset={-offset}
                  />
                );
                offset += dash;
                return circle;
              })
            )}
          </G>
        </Svg>
        {/* Centre total overlay */}
        <View style={[StyleSheet.absoluteFill, styles.centre]}>
          <Text style={styles.centreLabel}>This month</Text>
          <Text style={styles.centreValue}>{formatMoney(total, currency)}</Text>
        </View>
      </View>

      {showLegend && total > 0 && (
        <View style={styles.legend}>
          {data.map((slice) => (
            <View key={slice.categoryId ?? slice.name} style={styles.legendRow}>
              <View style={[styles.dot, { backgroundColor: slice.color }]} />
              <Text style={styles.legendName} numberOfLines={1}>
                {slice.icon} {slice.name}
              </Text>
              <Text style={styles.legendValue}>
                {Math.round((slice.spent / total) * 100)}%
              </Text>
              <Text style={styles.legendAmount}>{formatMoney(slice.spent, currency)}</Text>
            </View>
          ))}
        </View>
      )}

      {total <= 0 && <Text style={styles.empty}>No spending this month yet.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', gap: 16 },
  centre: { alignItems: 'center', justifyContent: 'center' },
  centreLabel: { fontSize: 12, color: Colors.dark.textSecondary },
  centreValue: { fontSize: 22, fontWeight: '800', color: Colors.dark.text, marginTop: 2 },
  legend: { alignSelf: 'stretch', gap: 10 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  legendName: { flex: 1, fontSize: 14, color: Colors.dark.text, fontWeight: '600' },
  legendValue: { fontSize: 13, color: Colors.dark.textSecondary, width: 40, textAlign: 'right' },
  legendAmount: {
    fontSize: 14,
    color: Colors.dark.text,
    fontWeight: '700',
    width: 80,
    textAlign: 'right',
  },
  empty: { fontSize: 14, color: Colors.dark.textSecondary },
});
