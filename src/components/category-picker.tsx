import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { Colors } from '@/constants/theme';
import type { Category, TxType } from '@/db/schema';

type Props = {
  categories: Category[];
  type: TxType;
  selectedId: number | null;
  onSelect: (id: number) => void;
};

/** Horizontal emoji category chips, filtered to the active type. */
export function CategoryPicker({ categories, type, selectedId, onSelect }: Props) {
  const list = categories.filter((c) => c.type === type);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      keyboardShouldPersistTaps="handled">
      {list.map((c) => {
        const selected = c.id === selectedId;
        return (
          <Pressable
            key={c.id}
            onPress={() => onSelect(c.id)}
            style={({ pressed }) => [
              styles.chip,
              selected && { borderColor: c.color, backgroundColor: `${c.color}22` },
              pressed && styles.pressed,
            ]}>
            <Text style={styles.icon}>{c.icon}</Text>
            <Text style={[styles.name, selected && { color: Colors.dark.text }]}>
              {c.name}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: 8, paddingVertical: 4, paddingRight: 16 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: Colors.dark.border,
    backgroundColor: Colors.dark.backgroundElement,
  },
  pressed: { opacity: 0.8 },
  icon: { fontSize: 16 },
  name: { fontSize: 14, fontWeight: '600', color: Colors.dark.textSecondary },
});
