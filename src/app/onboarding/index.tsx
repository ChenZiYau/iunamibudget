import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Colors } from '@/constants/theme';

export default function Welcome() {
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.hero}>
        <Animated.View entering={FadeIn.duration(500)} style={styles.badge}>
          <Text style={styles.badgeText}>₿</Text>
        </Animated.View>
        <Animated.Text entering={FadeInDown.delay(150).duration(500)} style={styles.title}>
          Money, logged in a second.
        </Animated.Text>
        <Animated.Text entering={FadeInDown.delay(300).duration(500)} style={styles.subtitle}>
          Type it, snap it, done. A budgeting app that doesn&apos;t make you fill
          out a form.
        </Animated.Text>
      </View>

      <Animated.View entering={FadeInDown.delay(450).duration(500)} style={styles.footer}>
        <Button label="Get started" onPress={() => router.push('/onboarding/about')} />
        <Text style={styles.fineprint}>
          No account needed. Your data stays on your device.
        </Text>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark.background,
    paddingHorizontal: 24,
    justifyContent: 'space-between',
  },
  hero: { flex: 1, justifyContent: 'center', gap: 20 },
  badge: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: Colors.dark.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 38, color: '#fff', fontWeight: '800' },
  title: { fontSize: 40, lineHeight: 46, fontWeight: '800', color: Colors.dark.text },
  subtitle: { fontSize: 17, lineHeight: 25, color: Colors.dark.textSecondary },
  footer: { paddingBottom: 16, gap: 14 },
  fineprint: { textAlign: 'center', color: Colors.dark.textSecondary, fontSize: 13 },
});
