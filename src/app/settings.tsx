/**
 * Settings — AI receipt reading toggle + Groq usage readout.
 *
 * The toggle persists to the `settings` table (reactive via `useAiReceiptEnabled`).
 * The usage readout reflects the rolling per-day window enforced in
 * `groq-usage.ts`. The API key itself is never shown — we only report whether
 * one is configured (via `hasGroqApiKey`, the single config module).
 */
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Accent, Colors } from '@/constants/theme';
import { setAiReceiptEnabled } from '@/db/settings';
import { useAiReceiptEnabled, useGroqUsage } from '@/hooks/use-settings';
import { hasGroqApiKey } from '@/lib/groq-config';

export default function Settings() {
  const { enabled } = useAiReceiptEnabled();
  const usage = useGroqUsage();
  const keyConfigured = hasGroqApiKey();

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Text style={styles.title}>Settings</Text>
        <Text style={styles.close} onPress={() => router.back()}>
          Done
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.sectionLabel}>RECEIPTS</Text>

        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text style={styles.rowLabel}>AI receipt reading (Groq)</Text>
              <Text style={styles.rowDesc}>
                Read items, prices and per-item categories from a photo. Falls back to
                manual entry when off, over the limit, or unreadable.
              </Text>
            </View>
            <Switch
              value={enabled}
              onValueChange={(v) => void setAiReceiptEnabled(v)}
              trackColor={{ false: Colors.dark.backgroundSelected, true: Accent }}
              thumbColor="#fff"
            />
          </View>

          {!keyConfigured && (
            <View style={styles.warnRow}>
              <Ionicons name="warning-outline" size={16} color="#E5A53B" />
              <Text style={styles.warnText}>
                No Groq API key found — set EXPO_PUBLIC_GROQ_API_KEY in .env to enable.
              </Text>
            </View>
          )}
        </View>

        <Text style={styles.sectionLabel}>USAGE TODAY</Text>
        <View style={styles.card}>
          <View style={styles.statRow}>
            <Text style={styles.statLabel}>Requests</Text>
            <Text style={styles.statValue}>
              {usage.dayCount} / {usage.reqPerDay}
            </Text>
          </View>
          <View style={styles.statRow}>
            <Text style={styles.statLabel}>Tokens</Text>
            <Text style={styles.statValue}>
              {usage.dayTokens.toLocaleString()} / {usage.tokensPerDay.toLocaleString()}
            </Text>
          </View>
          <View style={styles.statRow}>
            <Text style={styles.statLabel}>This minute</Text>
            <Text style={styles.statValue}>
              {usage.minuteCount} / {usage.reqPerMin}
            </Text>
          </View>
          {usage.cooldownUntil > Date.now() && (
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Cooling down</Text>
              <Text style={[styles.statValue, { color: Colors.dark.expense }]}>
                {Math.ceil((usage.cooldownUntil - Date.now()) / 1000)}s
              </Text>
            </View>
          )}
        </View>

        <Text style={styles.foot}>
          Caps are set below Groq&apos;s free tier. At a cap, receipts are entered manually
          instead of calling Groq.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.dark.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  title: { fontSize: 22, fontWeight: '800', color: Colors.dark.text },
  close: { fontSize: 16, fontWeight: '700', color: Colors.dark.accent },
  scroll: { paddingHorizontal: 20, paddingBottom: 40 },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.dark.textSecondary,
    letterSpacing: 1,
    marginTop: 18,
    marginBottom: 8,
  },
  card: {
    backgroundColor: Colors.dark.backgroundElement,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    padding: 16,
    gap: 12,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  rowText: { flex: 1, gap: 3 },
  rowLabel: { fontSize: 16, fontWeight: '700', color: Colors.dark.text },
  rowDesc: { fontSize: 13, color: Colors.dark.textSecondary, lineHeight: 18 },
  warnRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  warnText: { flex: 1, fontSize: 12, color: '#E5A53B', lineHeight: 17 },
  statRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statLabel: { fontSize: 14, color: Colors.dark.textSecondary },
  statValue: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.dark.text,
    fontVariant: ['tabular-nums'],
  },
  foot: {
    fontSize: 12,
    color: Colors.dark.textSecondary,
    marginTop: 14,
    lineHeight: 18,
  },
});
