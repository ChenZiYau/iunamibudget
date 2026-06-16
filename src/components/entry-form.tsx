import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { CategoryPicker } from '@/components/category-picker';
import { Colors } from '@/constants/theme';
import type { Category, TxType } from '@/db/schema';
import { isSameDay } from '@/lib/date';
import { currencySymbol } from '@/lib/money';

export type EntryDraft = {
  amountText: string;
  type: TxType;
  note: string;
  categoryId: number | null;
  date: Date;
};

type Props = {
  draft: EntryDraft;
  categories: Category[];
  currency: string;
  onChange: (patch: Partial<EntryDraft>) => void;
};

export function EntryForm({ draft, categories, currency, onChange }: Props) {
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);

  const setType = (type: TxType) => {
    const cat = categories.find((c) => c.id === draft.categoryId);
    onChange({ type, categoryId: cat && cat.type === type ? cat.id : null });
  };

  return (
    <View style={styles.container}>
      {/* Type segmented control */}
      <View style={styles.segment}>
        {(['expense', 'income'] as TxType[]).map((t) => (
          <Pressable
            key={t}
            onPress={() => setType(t)}
            style={[styles.segmentItem, draft.type === t && styles.segmentItemActive]}>
            <Text style={[styles.segmentLabel, draft.type === t && styles.segmentLabelActive]}>
              {t === 'expense' ? 'Expense' : 'Income'}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Amount */}
      <View style={styles.amountRow}>
        <Text style={styles.symbol}>{currencySymbol(currency)}</Text>
        <TextInput
          value={draft.amountText}
          onChangeText={(amountText) => onChange({ amountText })}
          placeholder="0.00"
          placeholderTextColor={Colors.dark.backgroundSelected}
          keyboardType="decimal-pad"
          style={styles.amountInput}
        />
      </View>

      {/* Note */}
      <TextInput
        value={draft.note}
        onChangeText={(note) => onChange({ note })}
        placeholder="Add a note"
        placeholderTextColor={Colors.dark.textSecondary}
        style={styles.note}
      />

      {/* Category */}
      <Text style={styles.label}>Category</Text>
      <CategoryPicker
        categories={categories}
        type={draft.type}
        selectedId={draft.categoryId}
        onSelect={(categoryId) => onChange({ categoryId })}
      />

      {/* Date */}
      <Text style={styles.label}>When</Text>
      <View style={styles.dateRow}>
        <Pressable
          onPress={() => onChange({ date: now })}
          style={[styles.dateChip, isSameDay(draft.date, now) && styles.dateChipActive]}>
          <Text style={[styles.dateText, isSameDay(draft.date, now) && styles.dateTextActive]}>
            Today
          </Text>
        </Pressable>
        <Pressable
          onPress={() => onChange({ date: yesterday })}
          style={[styles.dateChip, isSameDay(draft.date, yesterday) && styles.dateChipActive]}>
          <Text
            style={[styles.dateText, isSameDay(draft.date, yesterday) && styles.dateTextActive]}>
            Yesterday
          </Text>
        </Pressable>
        {!isSameDay(draft.date, now) && !isSameDay(draft.date, yesterday) && (
          <View style={[styles.dateChip, styles.dateChipActive]}>
            <Text style={styles.dateTextActive}>
              {draft.date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 16 },
  segment: {
    flexDirection: 'row',
    backgroundColor: Colors.dark.backgroundElement,
    borderRadius: 14,
    padding: 4,
  },
  segmentItem: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  segmentItemActive: { backgroundColor: Colors.dark.accent },
  segmentLabel: { fontSize: 15, fontWeight: '700', color: Colors.dark.textSecondary },
  segmentLabelActive: { color: '#fff' },
  amountRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 8 },
  symbol: { fontSize: 34, fontWeight: '700', color: Colors.dark.textSecondary, marginRight: 2 },
  amountInput: {
    fontSize: 48,
    fontWeight: '800',
    color: Colors.dark.text,
    minWidth: 120,
    textAlign: 'center',
  },
  note: {
    backgroundColor: Colors.dark.backgroundElement,
    borderRadius: 14,
    paddingHorizontal: 16,
    height: 50,
    color: Colors.dark.text,
    fontSize: 16,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  label: { fontSize: 13, fontWeight: '700', color: Colors.dark.textSecondary },
  dateRow: { flexDirection: 'row', gap: 8 },
  dateChip: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    backgroundColor: Colors.dark.backgroundElement,
  },
  dateChipActive: { backgroundColor: Colors.dark.accent, borderColor: Colors.dark.accent },
  dateText: { fontSize: 14, fontWeight: '600', color: Colors.dark.textSecondary },
  dateTextActive: { color: '#fff' },
});
