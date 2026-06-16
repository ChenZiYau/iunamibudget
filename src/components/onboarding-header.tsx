import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors } from '@/constants/theme';

const TOTAL_STEPS = 3;

/** Back chevron + progress dots shared across onboarding steps. */
export function OnboardingHeader({ step }: { step: number }) {
  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => router.back()}
        hitSlop={12}
        style={({ pressed }) => pressed && styles.pressed}>
        <Text style={styles.back}>‹</Text>
      </Pressable>
      <View style={styles.dots}>
        {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
          <View key={i} style={[styles.dot, i === step && styles.dotActive]} />
        ))}
      </View>
      <View style={styles.spacer} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', height: 44 },
  back: { fontSize: 34, lineHeight: 36, color: Colors.dark.text, width: 32 },
  pressed: { opacity: 0.5 },
  dots: { flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 8 },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.dark.backgroundSelected,
  },
  dotActive: { backgroundColor: Colors.dark.accent, width: 20 },
  spacer: { width: 32 },
});
