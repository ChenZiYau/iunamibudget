/**
 * The app ships dark-only in v1 (spec §2), so the theme is fixed to the
 * dark palette regardless of the OS colour scheme.
 */
import { Colors } from '@/constants/theme';

export function useTheme() {
  return Colors.dark;
}
