import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OnboardingHeader } from '@/components/onboarding-header';
import { Button } from '@/components/ui/button';
import { Colors } from '@/constants/theme';
import { useOnboarding } from '@/state/onboarding';

const REASONS = [
  { key: 'track', label: 'Track daily spending', icon: '📊' },
  { key: 'budget', label: 'Stick to a budget', icon: '🎯' },
  { key: 'goal', label: 'Save for a goal', icon: '🏆' },
  { key: 'understand', label: 'Understand where my money goes', icon: '🔍' },
  { key: 'cut', label: 'Cut unnecessary spending', icon: '✂️' },
];

export default function Reasons() {
  const { reasons, set } = useOnboarding();

  const toggle = (key: string) =>
    set({
      reasons: reasons.includes(key)
        ? reasons.filter((r) => r !== key)
        : [...reasons, key],
    });

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <OnboardingHeader step={1} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Why are you here?</Text>
        <Text style={styles.subtitle}>Pick any that fit. We&apos;ll tune the app to match.</Text>

        <View style={styles.list}>
          {REASONS.map((r) => {
            const selected = reasons.includes(r.key);
            return (
              <Pressable
                key={r.key}
                onPress={() => toggle(r.key)}
                style={({ pressed }) => [
                  styles.row,
                  selected && styles.rowSelected,
                  pressed && styles.pressed,
                ]}>
                <Text style={styles.rowIcon}>{r.icon}</Text>
                <Text style={[styles.rowLabel, selected && styles.rowLabelSelected]}>
                  {r.label}
                </Text>
                <View style={[styles.check, selected && styles.checkOn]}>
                  {selected && <Text style={styles.checkMark}>✓</Text>}
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Button label="Continue" onPress={() => router.push('/onboarding/balance')} />
        <Button
          label="Skip"
          variant="ghost"
          onPress={() => router.push('/onboarding/balance')}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.dark.background },
  header: { paddingHorizontal: 16 },
  content: { paddingHorizontal: 24, paddingTop: 16, gap: 8 },
  title: { fontSize: 30, fontWeight: '800', color: Colors.dark.text },
  subtitle: { fontSize: 16, color: Colors.dark.textSecondary, marginBottom: 16 },
  list: { gap: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: Colors.dark.backgroundElement,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  rowSelected: { borderColor: Colors.dark.accent, backgroundColor: Colors.dark.accentSoft },
  pressed: { opacity: 0.85 },
  rowIcon: { fontSize: 22 },
  rowLabel: { flex: 1, fontSize: 16, fontWeight: '600', color: Colors.dark.text },
  rowLabelSelected: { color: Colors.dark.text },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: Colors.dark.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: Colors.dark.accent, borderColor: Colors.dark.accent },
  checkMark: { color: '#fff', fontSize: 13, fontWeight: '900' },
  footer: { paddingHorizontal: 24, paddingBottom: 12, gap: 8 },
});
