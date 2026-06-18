import { db } from '@/db/client';
import { reinforceHints } from '@/db/hints';
import { receiptItems, receipts, transactions } from '@/db/schema';

export type SaveReceiptItem = {
  name: string;
  priceCents: number;
  /** Optional per-item category (AI tier). Falls back to the receipt category. */
  categoryId?: number | null;
};

export type SaveReceiptInput = {
  merchant: string;
  date: Date;
  printedTotalCents: number | null;
  /** Sum of the (possibly edited) line items — the final saved amount. */
  computedTotalCents: number;
  imageUri: string | null;
  /** Merchant-level category for the whole receipt (free tier — one category). */
  categoryId: number | null;
  items: SaveReceiptItem[];
};

/**
 * Persist a scanned receipt as exactly ONE expense transaction (spec §5.4
 * free-tier "single transaction" save), plus the `receipts` row and its
 * `receipt_items`, all linked. Runs in a DB transaction so a partial write
 * can't leave an orphaned receipt or transaction.
 */
export async function saveReceipt(input: SaveReceiptInput): Promise<number> {
  const merchantNote = input.merchant.trim() || null;

  const transactionId = await db.transaction(async (tx) => {
    const [receipt] = await tx
      .insert(receipts)
      .values({
        merchant: merchantNote,
        date: input.date,
        printedTotal: input.printedTotalCents,
        computedTotal: input.computedTotalCents,
        imageUri: input.imageUri,
      })
      .returning({ id: receipts.id });

    if (input.items.length > 0) {
      await tx.insert(receiptItems).values(
        input.items.map((item) => ({
          receiptId: receipt.id,
          name: item.name.trim() || 'Item',
          price: item.priceCents,
          // AI tier may supply a per-item category; otherwise items inherit the
          // receipt's single merchant-level category (free-tier behaviour).
          categoryId: item.categoryId ?? input.categoryId,
        })),
      );
    }

    const [txn] = await tx
      .insert(transactions)
      .values({
        amount: input.computedTotalCents,
        type: 'expense',
        categoryId: input.categoryId,
        note: merchantNote,
        date: input.date,
        receiptId: receipt.id,
      })
      .returning({ id: transactions.id });

    return txn.id;
  });

  // Reinforce learned categorization from the merchant name (same as quick-add).
  if (input.categoryId != null) {
    await reinforceHints(merchantNote, input.categoryId);
  }

  return transactionId;
}
