import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Colors } from '@/constants/theme';
import { createCategory, deleteCategory } from '@/db/categories';
import type { TxType } from '@/db/schema';
import { useCategories } from '@/hooks/use-categories';

const SWATCHES = [
  '#6C63FF', '#4ECB71', '#FF8A5B', '#4D9DE0', '#E15FED',
  '#F4C152', '#FF6B81', '#5BC0BE', '#9B8CFF', '#8A93A6',
];

export default function Categories() {
  const { data: categories } = useCategories();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('🏷️');
  const [color, setColor] = useState(SWATCHES[0]);
  const [type, setType] = useState<TxType>('expense');

  const reset = () => {
    setName('');
    setIcon('🏷️');
    setColor(SWATCHES[0]);
    setType('expense');
    setAdding(false);
  };

  const save = async () => {
    if (!name.trim()) return;
    await createCategory({ name: name.trim(), icon: icon.trim() || '🏷️', color, type });
    reset();
  };

  const confirmDelete = (id: number, label: string) => {
    Alert.alert('Delete category?', `"${label}" will be removed.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteCategory(id) },
    ]);
  };

  const expense = categories.filter((c) => c.type === 'expense');
  const income = categories.filter((c) => c.type === 'income');

  const renderGroup = (title: string, list: typeof categories) => (
    <>
      <Text style={styles.groupTitle}>{title}</Text>
      <View style={styles.group}>
        {list.map((c) => (
          <View key={c.id} style={styles.row}>
            <View style={[styles.iconWrap, { backgroundColor: `${c.color}22` }]}>
              <Text style={styles.icon}>{c.icon}</Text>
            </View>
            <Text style={styles.name}>{c.name}</Text>
            <Pressable onPress={() => confirmDelete(c.id, c.name)} hitSlop={10}>
              <Ionicons name="trash-outline" size={20} color={Colors.dark.textSecondary} />
            </Pressable>
          </View>
        ))}
      </View>
    </>
  );

  return (
    <View style={styles.container}>
      <SafeAreaView edges={['top']} style={styles.flex}>
        <View style={styles.header}>
          <Text style={styles.heading}>Categories</Text>
          {!adding && (
            <Pressable onPress={() => setAdding(true)} hitSlop={10}>
              <Ionicons name="add-circle" size={30} color={Colors.dark.accent} />
            </Pressable>
          )}
        </View>

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {adding && (
            <View style={styles.addCard}>
              <View style={styles.addTop}>
                <TextInput
                  value={icon}
                  onChangeText={setIcon}
                  style={styles.iconInput}
                  maxLength={2}
                />
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="Category name"
                  placeholderTextColor={Colors.dark.textSecondary}
                  style={styles.nameInput}
                  autoFocus
                />
              </View>

              <View style={styles.segment}>
                {(['expense', 'income'] as TxType[]).map((t) => (
                  <Pressable
                    key={t}
                    onPress={() => setType(t)}
                    style={[styles.segmentItem, type === t && styles.segmentItemActive]}>
                    <Text style={[styles.segmentLabel, type === t && styles.segmentLabelActive]}>
                      {t === 'expense' ? 'Expense' : 'Income'}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <View style={styles.swatches}>
                {SWATCHES.map((s) => (
                  <Pressable
                    key={s}
                    onPress={() => setColor(s)}
                    style={[
                      styles.swatch,
                      { backgroundColor: s },
                      color === s && styles.swatchActive,
                    ]}
                  />
                ))}
              </View>

              <View style={styles.addActions}>
                <Button label="Cancel" variant="ghost" onPress={reset} style={styles.flexBtn} />
                <Button label="Add" onPress={save} disabled={!name.trim()} style={styles.flexBtn} />
              </View>
            </View>
          )}

          {renderGroup('Expense', expense)}
          {renderGroup('Income', income)}
        </ScrollView>
      </SafeAreaView>
    </View>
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
    paddingTop: 8,
    paddingBottom: 8,
  },
  heading: { fontSize: 28, fontWeight: '800', color: Colors.dark.text },
  scroll: { paddingHorizontal: 20, paddingBottom: 40 },
  groupTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.dark.textSecondary,
    textTransform: 'uppercase',
    marginTop: 20,
    marginBottom: 8,
  },
  group: { gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: Colors.dark.backgroundElement,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: { fontSize: 18 },
  name: { flex: 1, fontSize: 16, fontWeight: '600', color: Colors.dark.text },
  addCard: {
    backgroundColor: Colors.dark.backgroundElement,
    borderRadius: 18,
    padding: 16,
    gap: 14,
    borderWidth: 1,
    borderColor: Colors.dark.accent,
    marginTop: 12,
  },
  addTop: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  iconInput: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: Colors.dark.background,
    textAlign: 'center',
    fontSize: 24,
    color: Colors.dark.text,
  },
  nameInput: {
    flex: 1,
    height: 52,
    borderRadius: 14,
    backgroundColor: Colors.dark.background,
    paddingHorizontal: 14,
    fontSize: 16,
    color: Colors.dark.text,
  },
  segment: { flexDirection: 'row', backgroundColor: Colors.dark.background, borderRadius: 12, padding: 4 },
  segmentItem: { flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: 'center' },
  segmentItemActive: { backgroundColor: Colors.dark.accent },
  segmentLabel: { fontSize: 14, fontWeight: '700', color: Colors.dark.textSecondary },
  segmentLabelActive: { color: '#fff' },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  swatch: { width: 32, height: 32, borderRadius: 16 },
  swatchActive: { borderWidth: 3, borderColor: '#fff' },
  addActions: { flexDirection: 'row', gap: 12 },
  flexBtn: { flex: 1 },
});
