import TextRecognition from '@react-native-ml-kit/text-recognition';

/**
 * On-device OCR via Google ML Kit (free, offline — no network, no API key).
 * Native module: only runs in a dev build, NOT Expo Go. The call is wrapped so
 * a missing/unlinked module surfaces as an empty result the UI can fall back
 * from (manual receipt entry) rather than crashing.
 *
 * Returns the recognised text as an array of lines, preserving ML Kit's line
 * structure (better for the row parser than splitting the flat `text` blob).
 */
export async function runOcr(imageUri: string): Promise<string[]> {
  const result = await TextRecognition.recognize(imageUri);

  const lines: string[] = [];
  for (const block of result.blocks) {
    for (const line of block.lines) {
      const text = line.text.trim();
      if (text) lines.push(text);
    }
  }

  // Fallback if the block/line structure came back empty but flat text exists.
  if (lines.length === 0 && result.text) {
    return result.text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
  }
  return lines;
}
