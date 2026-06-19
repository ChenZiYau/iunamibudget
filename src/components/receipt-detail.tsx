import { Ionicons } from '@expo/vector-icons';
import { eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { Image } from 'expo-image';
import { useMemo, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors } from '@/constants/theme';
import { db } from '@/db/client';
import { receiptItems, receipts } from '@/db/schema';
import { useCategories } from '@/hooks/use-categories';
import { formatMoney } from '@/lib/money';

type Props = {
  receiptId: number;
  currency: string;
};

/**
 * Read-only receipt section shown on the transaction detail screen when a
 * transaction is linked to a scanned receipt. Renders the receipt image
 * (tap → full-screen), the itemized list with category emojis, and a total
 * row with a reconciliation badge against the printed total.
 */
export function ReceiptDetail({ receiptId, currency }: Props) {
  const { data: categories } = useCategories();
  const { data: receiptRows } = useLiveQuery(
    db.select().from(receipts).where(eq(receipts.id, receiptId)),
    [receiptId],
  );
  const { data: items } = useLiveQuery(
    db.select().from(receiptItems).where(eq(receiptItems.receiptId, receiptId)),
    [receiptId],
  );

  const [zoom, setZoom] = useState(false);

  const categoryById = useMemo(() => {
    const m = new Map<number, (typeof categories)[number]>();
    for (const c of categories) m.set(c.id, c);
    return m;
  }, [categories]);

  const receipt = receiptRows?.[0];
  if (!receipt) return null;

  // Reconcile the computed sum of items against the printed total (spec §5.4).
  const computed = items.reduce((sum, it) => sum + it.price, 0);
  const printed = receipt.printedTotal;
  const reconciled = printed == null || printed === computed;

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Receipt</Text>

      {receipt.imageUri ? (
        <>
          <Pressable onPress={() => setZoom(true)}>
            <Image
              source={{ uri: receipt.imageUri }}
              style={styles.thumb}
              contentFit="cover"
            />
            <View style={styles.expandHint}>
              <Ionicons name="expand-outline" size={16} color="#fff" />
            </View>
          </Pressable>

          <Modal
            visible={zoom}
            transparent
            animationType="fade"
            onRequestClose={() => setZoom(false)}>
            <View style={styles.modalBackdrop}>
              <ZoomableImage uri={receipt.imageUri} />
              <CloseButton onPress={() => setZoom(false)} />
            </View>
          </Modal>
        </>
      ) : null}

      <View style={styles.itemsCard}>
        {items.length === 0 ? (
          <Text style={styles.emptyItems}>No line items recorded.</Text>
        ) : (
          items.map((it) => {
            const cat = it.categoryId != null ? categoryById.get(it.categoryId) : undefined;
            return (
              <View key={it.id} style={styles.itemRow}>
                <Text style={styles.itemEmoji}>{cat?.icon ?? '🧾'}</Text>
                <Text style={styles.itemName} numberOfLines={1}>
                  {it.name}
                </Text>
                <Text style={styles.itemPrice}>{formatMoney(it.price, currency)}</Text>
              </View>
            );
          })
        )}
      </View>

      <View style={styles.totalRow}>
        <Text style={styles.totalLabel}>TOTAL</Text>
        <Text style={styles.totalValue}>{formatMoney(computed, currency)}</Text>
      </View>

      <View style={[styles.badge, reconciled ? styles.badgeOk : styles.badgeWarn]}>
        <Ionicons
          name={reconciled ? 'checkmark-circle' : 'warning'}
          size={18}
          color={reconciled ? Colors.dark.income : '#F4C152'}
        />
        <Text style={styles.badgeText}>
          {printed == null
            ? 'Computed from items'
            : reconciled
              ? 'Matches the printed total'
              : `Off by ${formatMoney(Math.abs(computed - printed), currency)} vs printed total`}
        </Text>
      </View>
    </View>
  );
}

/**
 * Floating close button, kept clear of the status bar / notch. Inside a
 * transparent Modal the safe-area context can report a 0 top inset, so fall
 * back to the Android status-bar height and a sane minimum.
 */
function CloseButton({ onPress }: { onPress: () => void }) {
  const insets = useSafeAreaInsets();
  const top = Math.max(insets.top, StatusBar.currentHeight ?? 0, Platform.OS === 'ios' ? 44 : 24);
  return (
    <Pressable
      onPress={onPress}
      hitSlop={12}
      style={[styles.modalClose, { top: top + 8 }]}>
      <Ionicons name="close" size={26} color="#fff" />
    </Pressable>
  );
}

/** Full-screen pinch-to-zoom image (ScrollView zoom works on iOS & Android). */
function ZoomableImage({ uri }: { uri: string }) {
  const { width, height } = useWindowDimensions();
  return (
    <ScrollView
      style={styles.zoomScroll}
      contentContainerStyle={styles.zoomContent}
      maximumZoomScale={4}
      minimumZoomScale={1}
      centerContent
      showsHorizontalScrollIndicator={false}
      showsVerticalScrollIndicator={false}>
      <Image
        source={{ uri }}
        style={{ width, height: height * 0.85 }}
        contentFit="contain"
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  sectionTitle: { fontSize: 20, fontWeight: '800', color: Colors.dark.text },
  thumb: {
    width: '100%',
    height: 180,
    borderRadius: 16,
    backgroundColor: Colors.dark.backgroundElement,
  },
  expandHint: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemsCard: {
    backgroundColor: Colors.dark.backgroundElement,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    marginTop: 4,
  },
  emptyItems: { color: Colors.dark.textSecondary, fontSize: 14, paddingVertical: 12 },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.dark.border,
  },
  itemEmoji: { fontSize: 18 },
  itemName: { flex: 1, color: Colors.dark.text, fontSize: 15 },
  itemPrice: { color: Colors.dark.text, fontSize: 15, fontWeight: '600' },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
  },
  totalLabel: { fontSize: 16, fontWeight: '800', color: Colors.dark.text, letterSpacing: 1 },
  totalValue: { fontSize: 22, fontWeight: '800', color: Colors.dark.text },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 8,
  },
  badgeOk: { backgroundColor: 'rgba(78, 203, 113, 0.12)' },
  badgeWarn: { backgroundColor: 'rgba(244, 193, 82, 0.14)' },
  badgeText: { flex: 1, color: Colors.dark.text, fontSize: 13, fontWeight: '600' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)' },
  modalClose: {
    position: 'absolute',
    right: 12,
    zIndex: 2,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomScroll: { flex: 1 },
  zoomContent: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
});
