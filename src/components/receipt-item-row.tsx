import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Colors } from '@/constants/theme';
import { currencySymbol } from '@/lib/money';

export type EditableItem = {
  id: string;
  name: string;
  priceText: string;
  /** AI-suggested category (display only for now; split-by-category save is later). */
  categoryId?: number | null;
  categoryLabel?: string; // e.g. "☕ Dining"
};

type Props = {
  item: EditableItem;
  currency: string;
  onChangeName: (name: string) => void;
  onChangePrice: (priceText: string) => void;
  onRemove: () => void;
};

/** A single editable receipt line: name + price, with a remove button. */
export function ReceiptItemRow({
  item,
  currency,
  onChangeName,
  onChangePrice,
  onRemove,
}: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.nameCol}>
        <TextInput
          value={item.name}
          onChangeText={onChangeName}
          placeholder="Item"
          placeholderTextColor={Colors.dark.textSecondary}
          style={styles.name}
        />
        {item.categoryLabel ? (
          <Text style={styles.categoryTag} numberOfLines={1}>
            {item.categoryLabel}
          </Text>
        ) : null}
      </View>
      <View style={styles.priceWrap}>
        <Text style={styles.symbol}>{currencySymbol(currency)}</Text>
        <TextInput
          value={item.priceText}
          onChangeText={onChangePrice}
          placeholder="0.00"
          placeholderTextColor={Colors.dark.textSecondary}
          keyboardType="decimal-pad"
          style={styles.price}
        />
      </View>
      <Pressable onPress={onRemove} hitSlop={10} style={styles.remove}>
        <Ionicons name="close-circle" size={22} color={Colors.dark.textSecondary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.dark.border,
  },
  nameCol: { flex: 1 },
  name: {
    color: Colors.dark.text,
    fontSize: 15,
    paddingVertical: 6,
  },
  categoryTag: {
    fontSize: 11,
    color: Colors.dark.textSecondary,
    marginTop: -2,
    marginBottom: 4,
  },
  priceWrap: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  symbol: { color: Colors.dark.textSecondary, fontSize: 15 },
  price: {
    color: Colors.dark.text,
    fontSize: 15,
    fontWeight: '600',
    minWidth: 60,
    textAlign: 'right',
    paddingVertical: 6,
  },
  remove: { paddingLeft: 2 },
});
