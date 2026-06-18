/**
 * Single source of Groq configuration. The API key is read HERE and ONLY here,
 * so it never gets scattered across the app or logged.
 *
 * Personal/dev use: the key comes from `EXPO_PUBLIC_GROQ_API_KEY`, which Expo
 * inlines into the client bundle at build time — so it is NOT secret. That is
 * acceptable for personal use only.
 *
 * TODO: BYOK via SecureStore before release — swap `getGroqApiKey()` to read a
 * user-supplied key from expo-secure-store. By design that is the ONLY change
 * needed: every caller goes through this function, so nothing else moves.
 */

export const GROQ_BASE_URL = 'https://api.groq.com/openai/v1';

/**
 * Vision-capable chat model. Verified current on Groq as of 2026-06 (Llama 4
 * Maverick was deprecated 2026-02; Scout was not). Supports image input + JSON
 * mode. Swap this single constant to change models.
 */
export const GROQ_VISION_MODEL = 'meta-llama/llama-4-scout-17b-16e-instruct';

/** Persisted on/off flag for the AI receipt tier (key in the `settings` table). */
export const AI_RECEIPT_ENABLED_KEY = 'ai_receipt_enabled';

/**
 * The one place the key is read. Returns null when unset/blank. Never log the
 * return value.
 */
export function getGroqApiKey(): string | null {
  const key = process.env.EXPO_PUBLIC_GROQ_API_KEY;
  return key && key.trim() ? key.trim() : null;
}

/** Whether a usable key is configured, without exposing it. */
export function hasGroqApiKey(): boolean {
  return getGroqApiKey() !== null;
}
