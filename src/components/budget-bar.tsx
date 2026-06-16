import { StyleSheet, View } from 'react-native';

import { Colors } from '@/constants/theme';

/**
 * Progress bar whose colour shifts with fill (spec §9):
 *  - under ~80%  → accent
 *  - ~80–100%    → amber (approaching the limit)
 *  - over 100%   → red (over budget)
 */
export function barColor(ratio: number): string {
  if (ratio > 1) return Colors.dark.expense;
  if (ratio >= 0.8) return '#F4C152';
  return Colors.dark.accent;
}

type Props = {
  ratio: number; // spent / budget
  height?: number;
};

export function BudgetBar({ ratio, height = 8 }: Props) {
  const pct = Math.max(0, Math.min(ratio, 1)) * 100;
  return (
    <View style={[styles.track, { height, borderRadius: height / 2 }]}>
      <View
        style={[
          styles.fill,
          { width: `${pct}%`, backgroundColor: barColor(ratio), borderRadius: height / 2 },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    backgroundColor: Colors.dark.backgroundSelected,
    overflow: 'hidden',
  },
  fill: { height: '100%' },
});
