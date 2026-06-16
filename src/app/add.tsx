import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EntryForm, type EntryDraft } from '@/components/entry-form';
import { Button } from '@/components/ui/button';
import { Colors } from '@/constants/theme';
import { fallbackCategory } from '@/data/default-categories';
import { createTransaction } from '@/db/transactions';
import { useCategories } from '@/hooks/use-categories';
import { useHints } from '@/hooks/use-hints';
import { useProfile } from '@/hooks/use-profile';
import { centsToInput, toCents } from '@/lib/money';
import { parseEntry } from '@/lib/nl-parser';

function emptyDraft(): EntryDraft {
  return { amountText: '', type: 'expense', note: '', categoryId: null, date: new Date() };
}

export default function AddScreen() {
  const { data: categories } = useCategories();
  const { data: hints } = useHints();
  const { profile } = useProfile();
  const currency = profile?.currency ?? 'USD';

  const [raw, setRaw] = useState('');
  const [draft, setDraft] = useState<EntryDraft>(emptyDraft);
  const [saving, setSaving] = useState(false);

  // The natural-language line is the source of truth: re-parse on every edit
  // and seed the editable preview below. Manual chip edits persist until the
  // line changes again.
  useEffect(() => {
    if (categories.length === 0) return;
    const parsed = parseEntry(raw, { categories, hints });
    setDraft({
      amountText: parsed.amountCents ? centsToInput(parsed.amountCents) : '',
      type: parsed.type,
      note: parsed.note,
      categoryId: parsed.categoryId,
      date: parsed.date,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raw, categories, hints]);

  const patch = (p: Partial<EntryDraft>) => setDraft((d) => ({ ...d, ...p }));

  const amountCents = toCents(draft.amountText);
  const canSave = amountCents > 0 && !saving;

  const onSave = async () => {
    if (!canSave) return;
    setSaving(true);
    const categoryId =
      draft.categoryId ?? fallbackCategory(categories, draft.type)?.id ?? null;
    try {
      await createTransaction({
        amount: amountCents,
        type: draft.type,
        categoryId,
        note: draft.note.trim() || null,
        date: draft.date,
      });
      router.back();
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
          <Text style={styles.title}>Quick add</Text>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Text style={styles.close}>✕</Text>
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <TextInput
            value={raw}
            onChangeText={setRaw}
            placeholder="coffee 4.50  ·  groceries 80 tesco  ·  salary 2000"
            placeholderTextColor={Colors.dark.textSecondary}
            style={styles.nlInput}
            autoFocus
            returnKeyType="done"
          />
          <Text style={styles.hint}>
            Type it naturally — we&apos;ll sort the amount, category and date.
          </Text>

          <View style={styles.divider} />

          <EntryForm
            draft={draft}
            categories={categories}
            currency={currency}
            onChange={patch}
          />
        </ScrollView>

        <View style={styles.footer}>
          <Button label="Add transaction" onPress={onSave} disabled={!canSave} loading={saving} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.dark.background },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  title: { fontSize: 22, fontWeight: '800', color: Colors.dark.text },
  close: { fontSize: 20, color: Colors.dark.textSecondary, fontWeight: '700' },
  content: { paddingHorizontal: 20, paddingBottom: 24, gap: 8 },
  nlInput: {
    backgroundColor: Colors.dark.backgroundElement,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 16,
    color: Colors.dark.text,
    fontSize: 18,
    borderWidth: 1.5,
    borderColor: Colors.dark.accent,
  },
  hint: { fontSize: 13, color: Colors.dark.textSecondary, paddingHorizontal: 4 },
  divider: { height: 1, backgroundColor: Colors.dark.border, marginVertical: 12 },
  footer: { paddingHorizontal: 20, paddingBottom: 12 },
});
