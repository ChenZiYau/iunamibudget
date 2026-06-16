import { and, eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Colors } from '@/constants/theme';
import { db } from '@/db/client';
import { budgets } from '@/db/schema';
import { clearBudget, setBudget } from '@/db/budgets';
import { useCategories } from '@/hooks/use-categories';
import { useProfile } from '@/hooks/use-profile';
import { centsToInput, currencySymbol, toCents } from '@/lib/money';

export default function EditBudget() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const categoryId = Number(id);
  const { data: categories } = useCategories();
  const category = categories.find((c) => c.id === categoryId);

  const { profile } = useProfile();
  const currency = profile?.currency ?? 'USD';

  const { data: existing } = useLiveQuery(
    db
      .select({ amount: budgets.amount })
      .from(budgets)
      .where(and(eq(budgets.categoryId, categoryId), eq(budgets.period, 'monthly'))),
  );
  const existingAmount = existing?.[0]?.amount ?? null;

  const [amount, setAmount] = useState('');
  const [seeded, setSeeded] = useState(false);

  // Prefill once the existing budget (if any) loads.
  useEffect(() => {
    if (!seeded && existing !== undefined) {
      if (existingAmount != null) setAmount(centsToInput(existingAmount));
      setSeeded(true);
    }
  }, [seeded, existing, existingAmount]);

  const cents = toCents(amount);

  const onSave = async () => {
    if (cents <= 0) return;
    await setBudget(categoryId, cents);
    router.back();
  };

  const onClear = async () => {
    await clearBudget(categoryId);
    router.back();
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <Text style={styles.title}>Monthly budget</Text>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Text style={styles.close}>✕</Text>
          </Pressable>
        </View>

        <View style={styles.content}>
          {category && (
            <View style={styles.catRow}>
              <View style={[styles.iconWrap, { backgroundColor: `${category.color}22` }]}>
                <Text style={styles.icon}>{category.icon}</Text>
              </View>
              <Text style={styles.catName}>{category.name}</Text>
            </View>
          )}

          <Text style={styles.label}>Limit per month</Text>
          <View style={styles.amountRow}>
            <Text style={styles.symbol}>{currencySymbol(currency)}</Text>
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
          <Button label="Save budget" onPress={onSave} disabled={cents <= 0} />
          {existingAmount != null && (
            <Pressable onPress={onClear} style={styles.clearBtn}>
              <Text style={styles.clearText}>Remove budget</Text>
            </Pressable>
          )}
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
  content: { flex: 1, paddingHorizontal: 24, paddingTop: 16, gap: 16 },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconWrap: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 20 },
  catName: { fontSize: 20, fontWeight: '800', color: Colors.dark.text },
  label: { fontSize: 13, fontWeight: '700', color: Colors.dark.textSecondary, marginTop: 8 },
  amountRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  symbol: { fontSize: 40, fontWeight: '700', color: Colors.dark.textSecondary, marginRight: 4 },
  amountInput: {
    fontSize: 52,
    fontWeight: '800',
    color: Colors.dark.text,
    minWidth: 140,
    textAlign: 'center',
  },
  footer: { paddingHorizontal: 24, paddingBottom: 12, gap: 8 },
  clearBtn: { alignItems: 'center', paddingVertical: 12 },
  clearText: { color: Colors.dark.expense, fontSize: 15, fontWeight: '700' },
});
