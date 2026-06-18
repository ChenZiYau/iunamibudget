import { Ionicons } from '@expo/vector-icons';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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

import { CategoryPicker } from '@/components/category-picker';
import { ReceiptItemRow, type EditableItem } from '@/components/receipt-item-row';
import { Button } from '@/components/ui/button';
import { Colors } from '@/constants/theme';
import type { Category } from '@/db/schema';
import { saveReceipt } from '@/db/receipts';
import { useAiReceiptEnabled } from '@/hooks/use-settings';
import { useCategories } from '@/hooks/use-categories';
import { useHints } from '@/hooks/use-hints';
import { useProfile } from '@/hooks/use-profile';
import { isSameDay } from '@/lib/date';
import { GroqError, readReceipt, type ReceiptReadResult } from '@/lib/groq';
import { hasGroqApiKey } from '@/lib/groq-config';
import { checkUsage, noteRateLimited, recordUsage } from '@/lib/groq-usage';
import { persistReceiptImage } from '@/lib/image-store';
import { centsToInput, currencySymbol, formatMoney, toCents } from '@/lib/money';
import { runOcr } from '@/lib/ocr';
import {
  computeItemsTotal,
  guessReceiptCategoryId,
  newItemId,
  parseReceipt,
} from '@/lib/receipt-parser';

type Phase = 'capture' | 'processing' | 'review';

/** Which path produced the current draft — drives the review banner. */
type Source = 'ai' | 'manual' | null;

function toEditable(name: string, priceCents: number): EditableItem {
  return { id: newItemId(), name, priceText: centsToInput(priceCents) };
}

function mimeForUri(uri: string): string {
  return /\.png$/i.test(uri) ? 'image/png' : 'image/jpeg';
}

export default function ReceiptScreen() {
  const { data: categories } = useCategories();
  const { data: hints } = useHints();
  const { profile } = useProfile();
  const { enabled: aiEnabled } = useAiReceiptEnabled();
  const currency = profile?.currency ?? 'USD';

  const [phase, setPhase] = useState<Phase>('capture');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [merchant, setMerchant] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [date, setDate] = useState(new Date());
  const [items, setItems] = useState<EditableItem[]>([]);
  const [printedTotalText, setPrintedTotalText] = useState('');
  const [saving, setSaving] = useState(false);
  const [source, setSource] = useState<Source>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // --- Capture -------------------------------------------------------------

  const capture = async (source: 'camera' | 'library') => {
    const perm =
      source === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        'Permission needed',
        source === 'camera'
          ? 'Allow camera access to scan a receipt.'
          : 'Allow photo access to import a receipt.',
      );
      return;
    }

    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync({ mediaTypes: 'images', quality: 0.8 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: 'images', quality: 0.8 });

    if (result.canceled || result.assets.length === 0) return;
    await process(result.assets[0].uri);
  };

  /** Apply a Groq AI result to the editable receipt (per-item categories). */
  const applyAiResult = (result: ReceiptReadResult) => {
    const expense = categories.filter((c) => c.type === 'expense');
    const byName = new Map<string, Category>();
    for (const c of expense) byName.set(c.name.toLowerCase(), c);

    const resolved = result.items.map((it) => {
      const cat = byName.get(it.category.toLowerCase()) ?? null;
      const editable: EditableItem = {
        ...toEditable(it.name, it.priceCents),
        categoryId: cat?.id ?? null,
        categoryLabel: cat ? `${cat.icon} ${cat.name}` : '❓ Uncategorized',
      };
      return { editable, catId: cat?.id ?? null };
    });

    // Receipt-level category = the most common item category, else a merchant guess.
    const counts = new Map<number, number>();
    for (const r of resolved) {
      if (r.catId != null) counts.set(r.catId, (counts.get(r.catId) ?? 0) + 1);
    }
    let receiptCat: number | null = null;
    let best = 0;
    for (const [id, n] of counts) {
      if (n > best) {
        best = n;
        receiptCat = id;
      }
    }

    setMerchant(result.merchant ?? '');
    setDate(result.dateMs != null ? new Date(result.dateMs) : new Date());
    setItems(resolved.length > 0 ? resolved.map((r) => r.editable) : [toEditable('', 0)]);
    setPrintedTotalText(
      result.printedTotalCents != null ? centsToInput(result.printedTotalCents) : '',
    );
    setCategoryId(receiptCat ?? guessReceiptCategoryId(result.merchant ?? '', categories, hints));
  };

  /** Free/manual fallback: on-device OCR is stubbed, so this yields a blank receipt. */
  const applyManualFallback = async (stored: string) => {
    let draftMerchant = '';
    let draftDate = new Date();
    let draftItems: EditableItem[] = [];
    let draftPrinted: number | null = null;
    try {
      const lines = await runOcr(stored);
      const parsed = parseReceipt(lines);
      draftMerchant = parsed.merchant;
      draftDate = parsed.date;
      draftItems = parsed.items.map((it) => toEditable(it.name, it.priceCents));
      draftPrinted = parsed.printedTotalCents;
    } catch (e) {
      console.warn('OCR unavailable — manual entry', e);
    }
    setMerchant(draftMerchant);
    setDate(draftDate);
    setItems(draftItems.length > 0 ? draftItems : [toEditable('', 0)]);
    setPrintedTotalText(draftPrinted != null ? centsToInput(draftPrinted) : '');
    setCategoryId(guessReceiptCategoryId(draftMerchant, categories, hints));
  };

  const process = async (sourceUri: string) => {
    setPhase('processing');
    setNotice(null);

    // Persist the image first so we always keep something even if reading fails.
    const stored = await persistReceiptImage(sourceUri);
    setImageUri(stored);

    // AI tier: only when enabled, a key exists, and we're under the usage cap.
    if (aiEnabled && hasGroqApiKey()) {
      const gate = await checkUsage();
      if (gate.ok) {
        try {
          const base64 = await new File(stored).base64();
          const { result, usageTokens, rate } = await readReceipt(
            { kind: 'image', base64, mimeType: mimeForUri(stored) },
            { categoryNames: categories.filter((c) => c.type === 'expense').map((c) => c.name) },
          );
          await recordUsage(usageTokens, rate);
          applyAiResult(result);
          setSource('ai');
          setPhase('review');
          return;
        } catch (e) {
          if (e instanceof GroqError && e.kind === 'rate-limited') {
            await noteRateLimited(e.retryAfterSec ?? 30);
            setNotice('AI limit reached — entered manually.');
          } else {
            setNotice("Couldn't read it with AI — entered manually.");
          }
          // fall through to manual
        }
      } else {
        setNotice('AI limit reached — entered manually.');
      }
    }

    await applyManualFallback(stored);
    setSource('manual');
    setPhase('review');
  };

  // --- Item editing --------------------------------------------------------

  const updateItem = (id: string, patch: Partial<EditableItem>) =>
    setItems((list) => list.map((it) => (it.id === id ? { ...it, ...patch } : it)));

  const removeItem = (id: string) =>
    setItems((list) => list.filter((it) => it.id !== id));

  const addItem = () => setItems((list) => [...list, toEditable('', 0)]);

  // --- Reconciliation ------------------------------------------------------

  const computedCents = computeItemsTotal(
    items.map((it) => ({ id: it.id, name: it.name, priceCents: toCents(it.priceText) })),
  );
  const printedTrimmed = printedTotalText.trim();
  const printedCents = printedTrimmed ? toCents(printedTrimmed) : null;
  const reconciled = printedCents === null || printedCents === computedCents;
  const diffCents = printedCents === null ? 0 : computedCents - printedCents;

  // --- Save ----------------------------------------------------------------

  const canSave = computedCents > 0 && !saving;

  const onSave = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      await saveReceipt({
        merchant,
        date,
        printedTotalCents: printedCents,
        computedTotalCents: computedCents,
        imageUri,
        categoryId,
        // Drop fully-empty rows; keep anything with a name or a price.
        items: items
          .filter((it) => it.name.trim() || toCents(it.priceText) > 0)
          .map((it) => ({
            name: it.name,
            priceCents: toCents(it.priceText),
            categoryId: it.categoryId ?? null,
          })),
      });
      router.back();
    } catch (e) {
      setSaving(false);
      throw e;
    }
  };

  // --- Render --------------------------------------------------------------

  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const dateIsOther = !isSameDay(date, now) && !isSameDay(date, yesterday);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Text style={styles.title}>
          {phase === 'review' ? 'Review receipt' : 'Scan receipt'}
        </Text>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.close}>✕</Text>
        </Pressable>
      </View>

      {phase === 'capture' && (
        <View style={styles.capture}>
          <View style={styles.captureIcon}>
            <Ionicons name="receipt-outline" size={44} color={Colors.dark.accent} />
          </View>
          <Text style={styles.captureTitle}>Snap a receipt</Text>
          <Text style={styles.captureBody}>
            We&apos;ll read the items and total on your device — no internet needed.
          </Text>
          <View style={styles.captureButtons}>
            <Button label="Take a photo" onPress={() => capture('camera')} />
            <Button
              label="Choose from gallery"
              variant="secondary"
              onPress={() => capture('library')}
            />
            <Button
              label="Enter manually"
              variant="ghost"
              onPress={() => {
                setImageUri(null);
                setMerchant('');
                setDate(new Date());
                setItems([toEditable('', 0)]);
                setPrintedTotalText('');
                setCategoryId(guessReceiptCategoryId('', categories, hints));
                setSource('manual');
                setNotice(null);
                setPhase('review');
              }}
            />
          </View>
        </View>
      )}

      {phase === 'processing' && (
        <View style={styles.processing}>
          <ActivityIndicator color={Colors.dark.accent} size="large" />
          <Text style={styles.processingText}>Reading your receipt…</Text>
        </View>
      )}

      {phase === 'review' && (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled">
            <View style={[styles.pathBanner, source === 'ai' ? styles.pathAi : styles.pathManual]}>
              <Ionicons
                name={source === 'ai' ? 'sparkles' : 'create-outline'}
                size={16}
                color={source === 'ai' ? Colors.dark.accent : Colors.dark.textSecondary}
              />
              <Text style={styles.pathText}>
                {notice ?? (source === 'ai' ? 'Read with AI — check the details' : 'Manual entry')}
              </Text>
            </View>

            {imageUri && (
              <Image source={{ uri: imageUri }} style={styles.thumb} contentFit="cover" />
            )}

            {/* Merchant */}
            <Text style={styles.label}>Merchant</Text>
            <TextInput
              value={merchant}
              onChangeText={setMerchant}
              placeholder="Where was this?"
              placeholderTextColor={Colors.dark.textSecondary}
              style={styles.input}
            />

            {/* Category (single, merchant-level) */}
            <Text style={styles.label}>Category</Text>
            <CategoryPicker
              categories={categories}
              type="expense"
              selectedId={categoryId}
              onSelect={setCategoryId}
            />

            {/* Date */}
            <Text style={styles.label}>Date</Text>
            <View style={styles.dateRow}>
              <Pressable
                onPress={() => setDate(now)}
                style={[styles.dateChip, isSameDay(date, now) && styles.dateChipActive]}>
                <Text style={[styles.dateText, isSameDay(date, now) && styles.dateTextActive]}>
                  Today
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setDate(yesterday)}
                style={[styles.dateChip, isSameDay(date, yesterday) && styles.dateChipActive]}>
                <Text
                  style={[styles.dateText, isSameDay(date, yesterday) && styles.dateTextActive]}>
                  Yesterday
                </Text>
              </Pressable>
              {dateIsOther && (
                <View style={[styles.dateChip, styles.dateChipActive]}>
                  <Text style={styles.dateTextActive}>
                    {date.toLocaleDateString(undefined, {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </Text>
                </View>
              )}
            </View>

            {/* Items */}
            <Text style={[styles.label, styles.itemsLabel]}>Items</Text>
            <View style={styles.itemsCard}>
              {items.map((it) => (
                <ReceiptItemRow
                  key={it.id}
                  item={it}
                  currency={currency}
                  onChangeName={(name) => updateItem(it.id, { name })}
                  onChangePrice={(priceText) => updateItem(it.id, { priceText })}
                  onRemove={() => removeItem(it.id)}
                />
              ))}
              <Pressable onPress={addItem} style={styles.addItem}>
                <Ionicons name="add-circle-outline" size={20} color={Colors.dark.accent} />
                <Text style={styles.addItemText}>Add item</Text>
              </Pressable>
            </View>

            {/* Computed total + reconciliation */}
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>TOTAL</Text>
              <Text style={styles.totalValue}>{formatMoney(computedCents, currency)}</Text>
            </View>

            <View
              style={[
                styles.badge,
                reconciled ? styles.badgeOk : styles.badgeWarn,
              ]}>
              <Ionicons
                name={reconciled ? 'checkmark-circle' : 'warning'}
                size={18}
                color={reconciled ? Colors.dark.income : '#F4C152'}
              />
              <Text style={styles.badgeText}>
                {printedCents === null
                  ? 'No printed total — computed from items'
                  : reconciled
                    ? 'Matches the printed total'
                    : `Off by ${formatMoney(Math.abs(diffCents), currency)} vs printed total`}
              </Text>
            </View>

            {/* Printed total (editable) */}
            <Text style={styles.label}>Printed total (on receipt)</Text>
            <View style={styles.printedRow}>
              <Text style={styles.printedSymbol}>{currencySymbol(currency)}</Text>
              <TextInput
                value={printedTotalText}
                onChangeText={setPrintedTotalText}
                placeholder="0.00"
                placeholderTextColor={Colors.dark.textSecondary}
                keyboardType="decimal-pad"
                style={styles.printedInput}
              />
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <Button
              label="Save receipt"
              onPress={onSave}
              loading={saving}
              disabled={!canSave}
            />
          </View>
        </KeyboardAvoidingView>
      )}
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

  capture: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, gap: 12 },
  captureIcon: {
    width: 88,
    height: 88,
    borderRadius: 28,
    backgroundColor: Colors.dark.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  captureTitle: { fontSize: 24, fontWeight: '800', color: Colors.dark.text },
  captureBody: {
    fontSize: 15,
    color: Colors.dark.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  captureButtons: { alignSelf: 'stretch', gap: 10, marginTop: 24 },

  processing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  processingText: { color: Colors.dark.textSecondary, fontSize: 16 },

  content: { paddingHorizontal: 20, paddingBottom: 24, gap: 8 },
  pathBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 4,
  },
  pathAi: { backgroundColor: Colors.dark.accentSoft },
  pathManual: { backgroundColor: Colors.dark.backgroundElement },
  pathText: { flex: 1, color: Colors.dark.text, fontSize: 13, fontWeight: '600' },
  thumb: {
    width: '100%',
    height: 160,
    borderRadius: 16,
    marginBottom: 8,
    backgroundColor: Colors.dark.backgroundElement,
  },
  label: { fontSize: 13, fontWeight: '700', color: Colors.dark.textSecondary, marginTop: 12 },
  input: {
    backgroundColor: Colors.dark.backgroundElement,
    borderRadius: 14,
    paddingHorizontal: 16,
    height: 50,
    color: Colors.dark.text,
    fontSize: 16,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  dateRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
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

  itemsLabel: { marginTop: 16 },
  itemsCard: {
    backgroundColor: Colors.dark.backgroundElement,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  addItem: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12 },
  addItemText: { color: Colors.dark.accent, fontSize: 15, fontWeight: '700' },

  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 18,
  },
  totalLabel: { fontSize: 16, fontWeight: '800', color: Colors.dark.text, letterSpacing: 1 },
  totalValue: { fontSize: 24, fontWeight: '800', color: Colors.dark.text },

  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 10,
  },
  badgeOk: { backgroundColor: 'rgba(78, 203, 113, 0.12)' },
  badgeWarn: { backgroundColor: 'rgba(244, 193, 82, 0.14)' },
  badgeText: { flex: 1, color: Colors.dark.text, fontSize: 13, fontWeight: '600' },

  printedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.dark.backgroundElement,
    borderRadius: 14,
    paddingHorizontal: 16,
    height: 50,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    gap: 4,
  },
  printedSymbol: { color: Colors.dark.textSecondary, fontSize: 16 },
  printedInput: { flex: 1, color: Colors.dark.text, fontSize: 16, height: '100%' },

  footer: { paddingHorizontal: 20, paddingBottom: 12, paddingTop: 8 },
});
