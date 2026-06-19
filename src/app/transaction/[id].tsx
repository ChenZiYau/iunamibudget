import { eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EntryForm, type EntryDraft } from '@/components/entry-form';
import { ReceiptDetail } from '@/components/receipt-detail';
import { Button } from '@/components/ui/button';
import { Colors } from '@/constants/theme';
import { fallbackCategory } from '@/data/default-categories';
import { db } from '@/db/client';
import { transactions } from '@/db/schema';
import { deleteTransaction, updateTransaction } from '@/db/transactions';
import { useCategories } from '@/hooks/use-categories';
import { useProfile } from '@/hooks/use-profile';
import { centsToInput, toCents } from '@/lib/money';

export default function EditTransaction() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const txId = Number(id);
  const { data: categories } = useCategories();
  const { profile } = useProfile();
  const currency = profile?.currency ?? 'USD';

  const { data: rows } = useLiveQuery(
    db.select().from(transactions).where(eq(transactions.id, txId)),
  );
  const tx = rows?.[0];

  const [draft, setDraft] = useState<EntryDraft | null>(null);
  const [saving, setSaving] = useState(false);

  // Seed the form once the transaction loads.
  useEffect(() => {
    if (tx && !draft) {
      setDraft({
        amountText: centsToInput(tx.amount),
        type: tx.type,
        note: tx.note ?? '',
        categoryId: tx.categoryId,
        date: tx.date,
      });
    }
  }, [tx, draft]);

  const patch = (p: Partial<EntryDraft>) => setDraft((d) => (d ? { ...d, ...p } : d));

  const onSave = async () => {
    if (!draft) return;
    const cents = toCents(draft.amountText);
    if (cents <= 0) return;
    setSaving(true);
    const categoryId =
      draft.categoryId ?? fallbackCategory(categories, draft.type)?.id ?? null;
    try {
      await updateTransaction(txId, {
        amount: cents,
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

  const onDelete = () => {
    Alert.alert('Delete transaction?', "This can't be undone.", [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteTransaction(txId);
          router.back();
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={styles.header}>
          <Text style={styles.title}>Edit</Text>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Text style={styles.close}>✕</Text>
          </Pressable>
        </View>

        {draft ? (
          <>
            <ScrollView
              contentContainerStyle={styles.content}
              keyboardShouldPersistTaps="handled">
              <EntryForm
                draft={draft}
                categories={categories}
                currency={currency}
                onChange={patch}
              />
              {tx?.receiptId != null && (
                <ReceiptDetail receiptId={tx.receiptId} currency={currency} />
              )}
              <Pressable onPress={onDelete} style={styles.deleteBtn}>
                <Text style={styles.deleteText}>Delete transaction</Text>
              </Pressable>
            </ScrollView>
            <View style={styles.footer}>
              <Button
                label="Save changes"
                onPress={onSave}
                loading={saving}
                disabled={toCents(draft.amountText) <= 0}
              />
            </View>
          </>
        ) : (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>Transaction not found.</Text>
          </View>
        )}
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
  content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24, gap: 20 },
  deleteBtn: { alignItems: 'center', paddingVertical: 12 },
  deleteText: { color: Colors.dark.expense, fontSize: 15, fontWeight: '700' },
  footer: { paddingHorizontal: 20, paddingBottom: 12 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: Colors.dark.textSecondary, fontSize: 16 },
});
