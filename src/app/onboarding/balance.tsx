import { router } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OnboardingHeader } from '@/components/onboarding-header';
import { Button } from '@/components/ui/button';
import { Colors } from '@/constants/theme';
import { completeOnboarding } from '@/db/profile';
import { currencySymbol, toCents } from '@/lib/money';
import { useOnboarding } from '@/state/onboarding';

export default function Balance() {
  const { name, ageRange, reasons, set } = useOnboarding();
  const [amount, setAmount] = useState('');
  const [saving, setSaving] = useState(false);

  const finish = async (withBalance: boolean) => {
    if (saving) return;
    setSaving(true);
    const cents = withBalance ? toCents(amount) : 0;
    set({ startingBalanceCents: cents });
    try {
      await completeOnboarding({
        name: name.trim() || null,
        ageRange,
        reasons,
        startingBalance: cents,
      });
      router.replace('/');
    } catch (e) {
      setSaving(false);
      throw e;
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <OnboardingHeader step={2} />
        </View>
        <View style={styles.content}>
          <Text style={styles.title}>How much do you have right now?</Text>
          <Text style={styles.subtitle}>
            We&apos;ll use this as your starting balance. You can change it later.
          </Text>

          <View style={styles.amountRow}>
            <Text style={styles.symbol}>{currencySymbol('USD')}</Text>
            <TextInput
              value={amount}
              onChangeText={setAmount}
              placeholder="0.00"
              placeholderTextColor={Colors.dark.backgroundSelected}
              keyboardType="decimal-pad"
              style={styles.amountInput}
              autoFocus
            />
          </View>
        </View>

        <View style={styles.footer}>
          <Button
            label="Finish setup"
            onPress={() => finish(true)}
            loading={saving}
            disabled={toCents(amount) === 0}
          />
          <Button label="Skip, set up later" variant="ghost" onPress={() => finish(false)} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.dark.background },
  flex: { flex: 1 },
  header: { paddingHorizontal: 16 },
  content: { flex: 1, paddingHorizontal: 24, paddingTop: 16, justifyContent: 'center', gap: 12 },
  title: { fontSize: 30, fontWeight: '800', color: Colors.dark.text },
  subtitle: { fontSize: 16, color: Colors.dark.textSecondary },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
  },
  symbol: { fontSize: 44, fontWeight: '700', color: Colors.dark.textSecondary, marginRight: 4 },
  amountInput: {
    fontSize: 56,
    fontWeight: '800',
    color: Colors.dark.text,
    minWidth: 160,
    textAlign: 'center',
  },
  footer: { paddingHorizontal: 24, paddingBottom: 12, gap: 8 },
});
