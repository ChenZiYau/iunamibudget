import { router } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OnboardingHeader } from '@/components/onboarding-header';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Colors } from '@/constants/theme';
import { useOnboarding, type AgeRange } from '@/state/onboarding';

const AGE_RANGES: AgeRange[] = ['<18', '18-24', '25-34', '35-44', '45+'];

export default function About() {
  const { name, ageRange, set } = useOnboarding();
  const [localName, setLocalName] = useState(name);

  const next = () => {
    set({ name: localName.trim() });
    router.push('/onboarding/reasons');
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <OnboardingHeader step={0} />
        </View>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>About you</Text>
          <Text style={styles.subtitle}>Just enough to make it feel like yours.</Text>

          <Text style={styles.label}>Name</Text>
          <TextInput
            value={localName}
            onChangeText={setLocalName}
            placeholder="What should we call you?"
            placeholderTextColor={Colors.dark.textSecondary}
            style={styles.input}
            returnKeyType="done"
            autoCapitalize="words"
          />

          <Text style={styles.label}>Age range</Text>
          <View style={styles.chips}>
            {AGE_RANGES.map((r) => (
              <Chip
                key={r}
                label={r}
                selected={ageRange === r}
                onPress={() => set({ ageRange: ageRange === r ? null : r })}
              />
            ))}
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <Button label="Continue" onPress={next} />
          <Button label="Skip" variant="ghost" onPress={next} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.dark.background },
  flex: { flex: 1 },
  header: { paddingHorizontal: 16 },
  content: { paddingHorizontal: 24, paddingTop: 16, gap: 12 },
  title: { fontSize: 30, fontWeight: '800', color: Colors.dark.text },
  subtitle: { fontSize: 16, color: Colors.dark.textSecondary, marginBottom: 12 },
  label: { fontSize: 14, fontWeight: '700', color: Colors.dark.textSecondary, marginTop: 8 },
  input: {
    backgroundColor: Colors.dark.backgroundElement,
    borderRadius: 14,
    paddingHorizontal: 16,
    height: 52,
    color: Colors.dark.text,
    fontSize: 16,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  footer: { paddingHorizontal: 24, paddingBottom: 12, gap: 8 },
});
