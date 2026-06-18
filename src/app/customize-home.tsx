/**
 * Customize Home (Insights Prompt 4).
 *
 * Show/hide and reorder the Home widgets. Controls ONLY visibility and order —
 * widgets still source their data from the shared selectors. Changes persist to
 * the `settings` table immediately (so they survive a restart) and Home, which
 * reads the same reactive `useHomeLayout`, updates live.
 */
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Accent, Colors } from '@/constants/theme';
import { saveHomeLayout } from '@/db/settings';
import { useHomeLayout } from '@/hooks/use-home-layout';
import { WIDGET_META, type WidgetPref } from '@/lib/home-layout';

const META = new Map(WIDGET_META.map((w) => [w.id, w]));

export default function CustomizeHome() {
  const { layout, ready } = useHomeLayout();

  // Local working copy, seeded once from the persisted layout. We persist on
  // every edit; the screen stays the source of truth while it's open.
  const [working, setWorking] = useState<WidgetPref[] | null>(null);
  useEffect(() => {
    if (ready && working === null) setWorking(layout);
  }, [ready, working, layout]);

  const commit = (next: WidgetPref[]) => {
    setWorking(next);
    void saveHomeLayout(next);
  };

  const toggle = (id: WidgetPref['id']) => {
    if (!working) return;
    commit(working.map((w) => (w.id === id ? { ...w, visible: !w.visible } : w)));
  };

  const move = (index: number, delta: number) => {
    if (!working) return;
    const to = index + delta;
    if (to < 0 || to >= working.length) return;
    const next = [...working];
    [next[index], next[to]] = [next[to], next[index]];
    commit(next);
  };

  const items = working ?? [];

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Customize Home</Text>
          <Text style={styles.subtitle}>Choose what shows and in what order.</Text>
        </View>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.close}>Done</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
        {items.map((w, i) => {
          const meta = META.get(w.id);
          if (!meta) return null;
          return (
            <View key={w.id} style={[styles.row, !w.visible && styles.rowHidden]}>
              <View style={styles.reorder}>
                <Pressable
                  onPress={() => move(i, -1)}
                  disabled={i === 0}
                  hitSlop={8}
                  style={({ pressed }) => [pressed && styles.pressed]}>
                  <Ionicons
                    name="chevron-up"
                    size={20}
                    color={i === 0 ? Colors.dark.border : Colors.dark.textSecondary}
                  />
                </Pressable>
                <Pressable
                  onPress={() => move(i, 1)}
                  disabled={i === items.length - 1}
                  hitSlop={8}
                  style={({ pressed }) => [pressed && styles.pressed]}>
                  <Ionicons
                    name="chevron-down"
                    size={20}
                    color={
                      i === items.length - 1 ? Colors.dark.border : Colors.dark.textSecondary
                    }
                  />
                </Pressable>
              </View>

              <View style={styles.rowText}>
                <Text style={styles.rowLabel}>{meta.label}</Text>
                <Text style={styles.rowDesc} numberOfLines={1}>
                  {meta.description}
                </Text>
              </View>

              <Switch
                value={w.visible}
                onValueChange={() => toggle(w.id)}
                trackColor={{ false: Colors.dark.backgroundSelected, true: Accent }}
                thumbColor="#fff"
              />
            </View>
          );
        })}

        <Text style={styles.foot}>
          Hidden widgets keep their data — turn one back on and it’s up to date.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.dark.background },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  title: { fontSize: 22, fontWeight: '800', color: Colors.dark.text },
  subtitle: { fontSize: 14, color: Colors.dark.textSecondary, marginTop: 2 },
  close: { fontSize: 16, fontWeight: '700', color: Colors.dark.accent },
  list: { paddingHorizontal: 20, paddingBottom: 40, gap: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: Colors.dark.backgroundElement,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  rowHidden: { opacity: 0.55 },
  reorder: { alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.5 },
  rowText: { flex: 1, gap: 2 },
  rowLabel: { fontSize: 16, fontWeight: '700', color: Colors.dark.text },
  rowDesc: { fontSize: 12, color: Colors.dark.textSecondary },
  foot: {
    fontSize: 12,
    color: Colors.dark.textSecondary,
    textAlign: 'center',
    paddingHorizontal: 20,
    marginTop: 8,
    lineHeight: 18,
  },
});
