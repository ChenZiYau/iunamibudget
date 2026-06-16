import { Directory, File, Paths } from 'expo-file-system';

/**
 * Copy a captured/picked image out of the temporary cache into the persistent
 * document directory so the receipt's `image_uri` survives app restarts.
 *
 * Best-effort: if the copy fails we fall back to the original uri rather than
 * blocking the save (the receipt itself still records fine).
 */
export async function persistReceiptImage(sourceUri: string): Promise<string> {
  try {
    const src = new File(sourceUri);
    const ext = src.extension || '.jpg';
    const dir = new Directory(Paths.document, 'receipts');
    if (!dir.exists) dir.create({ intermediates: true });
    const dest = new File(dir, `receipt-${Date.now()}${ext}`);
    await src.copy(dest);
    return dest.uri;
  } catch (e) {
    console.warn('persistReceiptImage failed, keeping original uri', e);
    return sourceUri;
  }
}
