/**
 * On-device OCR.
 *
 * NOTE: This build targets Expo Go (SDK 54), which cannot load custom native
 * modules — so the ML Kit text-recognition module is not bundled here. The
 * receipt flow catches the error below and falls back to fully manual entry
 * (the visual receipt with editable rows still works; you just type the items).
 *
 * To re-enable real on-device OCR, use the development-build setup on the
 * `checkpoint-sdk56-slice2` branch: re-add
 * `@react-native-ml-kit/text-recognition` and call `TextRecognition.recognize`.
 */
export async function runOcr(_imageUri: string): Promise<string[]> {
  throw new Error('OCR is unavailable in Expo Go — using manual entry.');
}
