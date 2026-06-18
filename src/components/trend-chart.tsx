/**
 * Spending trend chart (Insights Prompt 2).
 *
 * A pure view over the shared `useSpendTrend(range)` selector — it does NOT
 * query the DB or cache anything. Bars are drawn with react-native-svg (no
 * chart library). The Weekly/Monthly toggle re-queries the selector and
 * redraws; the current period is highlighted. Because the selector is
 * reactive, any new/edited/deleted transaction (or scanned receipt) moves the
 * relevant bar automatically, with no refresh.
 */
import { Fragment, useMemo, useState } from 'react';
import {
  type LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';

import { Accent, Colors } from '@/constants/theme';
import { useSpendTrend, type TrendRange } from '@/hooks/use-insights';
import { currencySymbol, formatMoney } from '@/lib/money';

/** Toggle options → the range passed to the shared selector. */
const RANGES: { key: 'week' | 'month'; label: string; range: TrendRange }[] = [
  { key: 'week', label: 'Weekly', range: { unit: 'week', count: 8 } },
  { key: 'month', label: 'Monthly', range: { unit: 'month', count: 6 } },
];

const CHART_HEIGHT = 180;
const PAD = { top: 12, right: 8, bottom: 22, left: 44 };
/** Horizontal gridlines / y-axis ticks, as fractions of the axis max. */
const GRID_LEVELS = [0, 0.5, 1];

/** Compact money for the y-axis, e.g. 123400 → "$1.2k", 4500 → "$45". */
function axisLabel(cents: number, currency: string): string {
  const v = cents / 100;
  const sym = currencySymbol(currency);
  if (v >= 1000) return `${sym}${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k`;
  return `${sym}${Math.round(v)}`;
}

export function TrendChart({ currency }: { currency: string }) {
  const [unit, setUnit] = useState<'week' | 'month'>('week');
  const active = RANGES.find((r) => r.key === unit) ?? RANGES[0];
  const points = useSpendTrend(active.range);

  // SVG needs concrete pixel widths; measure the container once it lays out.
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  const { maxCents, totalCents } = useMemo(() => {
    let maxCents = 0;
    let totalCents = 0;
    for (const p of points) {
      maxCents = Math.max(maxCents, p.spentCents);
      totalCents += p.spentCents;
    }
    return { maxCents, totalCents };
  }, [points]);

  const current = points[points.length - 1];
  const innerW = Math.max(0, width - PAD.left - PAD.right);
  const innerH = CHART_HEIGHT - PAD.top - PAD.bottom;
  const slot = points.length > 0 ? innerW / points.length : 0;
  const barW = slot * 0.56;
  const axisMax = maxCents > 0 ? maxCents : 1;

  return (
    <View>
      <View style={styles.toggle}>
        {RANGES.map((r) => {
          const selected = r.key === unit;
          return (
            <Pressable
              key={r.key}
              onPress={() => setUnit(r.key)}
              style={({ pressed }) => [
                styles.toggleBtn,
                selected && styles.toggleBtnActive,
                pressed && styles.pressed,
              ]}>
              <Text style={[styles.toggleText, selected && styles.toggleTextActive]}>
                {r.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.readout}>
        <Text style={styles.readoutLabel}>
          {unit === 'week' ? 'This week' : 'This month'}
        </Text>
        <Text style={styles.readoutValue}>
          {formatMoney(current?.spentCents ?? 0, currency)}
        </Text>
      </View>

      <View onLayout={onLayout} style={styles.chartArea}>
        {totalCents === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>
              Not enough spending yet to chart a trend.
            </Text>
            <Text style={styles.emptySub}>
              Bars fill in here as you add transactions across {unit}s.
            </Text>
          </View>
        ) : width > 0 ? (
          <Svg width={width} height={CHART_HEIGHT}>
            {GRID_LEVELS.map((g) => {
              const y = PAD.top + innerH * (1 - g);
              return (
                <Fragment key={`grid-${g}`}>
                  <Line
                    x1={PAD.left}
                    y1={y}
                    x2={width - PAD.right}
                    y2={y}
                    stroke={Colors.dark.border}
                    strokeWidth={1}
                  />
                  <SvgText
                    x={PAD.left - 6}
                    y={y + 3}
                    fontSize={9}
                    fill={Colors.dark.textSecondary}
                    textAnchor="end">
                    {axisLabel(Math.round(axisMax * g), currency)}
                  </SvgText>
                </Fragment>
              );
            })}

            {points.map((p, i) => {
              const h = (p.spentCents / axisMax) * innerH;
              const x = PAD.left + i * slot + (slot - barW) / 2;
              const y = PAD.top + innerH - h;
              const isCurrent = i === points.length - 1;
              return (
                <Fragment key={p.periodStartMs}>
                  <Rect
                    x={x}
                    y={y}
                    width={barW}
                    height={p.spentCents > 0 ? Math.max(h, 2) : 0}
                    rx={3}
                    fill={isCurrent ? Accent : Colors.dark.accentSoft}
                  />
                  <SvgText
                    x={x + barW / 2}
                    y={CHART_HEIGHT - 7}
                    fontSize={9}
                    fill={isCurrent ? Colors.dark.text : Colors.dark.textSecondary}
                    textAnchor="middle">
                    {p.periodLabel}
                  </SvgText>
                </Fragment>
              );
            })}
          </Svg>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  toggle: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    backgroundColor: Colors.dark.background,
    borderRadius: 10,
    padding: 3,
    gap: 3,
    marginBottom: 14,
  },
  toggleBtn: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8 },
  toggleBtnActive: { backgroundColor: Colors.dark.backgroundSelected },
  pressed: { opacity: 0.6 },
  toggleText: { fontSize: 13, fontWeight: '600', color: Colors.dark.textSecondary },
  toggleTextActive: { color: Colors.dark.text },
  readout: { marginBottom: 8 },
  readoutLabel: { fontSize: 12, color: Colors.dark.textSecondary },
  readoutValue: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.dark.text,
    marginTop: 2,
  },
  chartArea: { height: CHART_HEIGHT },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6 },
  emptyText: { fontSize: 15, fontWeight: '700', color: Colors.dark.text },
  emptySub: {
    fontSize: 13,
    color: Colors.dark.textSecondary,
    textAlign: 'center',
    paddingHorizontal: 24,
    lineHeight: 19,
  },
});
