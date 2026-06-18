/**
 * Home widget layout (Insights Prompt 4).
 *
 * The user's Home is an ordered, show/hide-able list of widgets. This module
 * owns the stable widget ids, their metadata, the sensible first-run default,
 * and the (de)serialisation + reconciliation logic. It controls ONLY which
 * widgets render and in what order — every widget still sources its data from
 * the shared selectors (Prompt 0).
 */

export type WidgetId =
  | 'balance'
  | 'safe-to-spend'
  | 'ring'
  | 'budgets'
  | 'heatmap'
  | 'trend'
  | 'recent';

export type WidgetPref = { id: WidgetId; visible: boolean };

/** Persisted under this key in the `settings` table, JSON-encoded. */
export const HOME_WIDGETS_KEY = 'home_widgets';

/** Display metadata for the customize screen. Order here = default order. */
export const WIDGET_META: { id: WidgetId; label: string; description: string }[] = [
  { id: 'balance', label: 'Balance', description: 'Current balance and this-month in / out / net' },
  { id: 'safe-to-spend', label: 'Safe to spend', description: 'How much you can still spend this month' },
  { id: 'ring', label: 'Spending ring', description: 'This month’s spend by category' },
  { id: 'budgets', label: 'Budgets', description: 'Progress against your category budgets' },
  { id: 'heatmap', label: 'Heatmap', description: 'Which days you spend the most' },
  { id: 'trend', label: 'Trend', description: 'Spending over time, by week or month' },
  { id: 'recent', label: 'Recent', description: 'Your latest transactions' },
];

/** All widgets visible, in the metadata order. */
export const DEFAULT_LAYOUT: WidgetPref[] = WIDGET_META.map((w) => ({
  id: w.id,
  visible: true,
}));

const KNOWN_IDS = new Set<WidgetId>(WIDGET_META.map((w) => w.id));

/** Parse the stored JSON; returns null on absence or any malformed value. */
export function parseLayout(json: string | null | undefined): WidgetPref[] | null {
  if (!json) return null;
  try {
    const raw = JSON.parse(json);
    if (!Array.isArray(raw)) return null;
    const prefs: WidgetPref[] = [];
    for (const item of raw) {
      if (item && KNOWN_IDS.has(item.id)) {
        prefs.push({ id: item.id as WidgetId, visible: item.visible !== false });
      }
    }
    return prefs;
  } catch {
    return null;
  }
}

/**
 * Reconcile a stored layout with the current widget set: keep the stored order
 * and visibility, drop ids that no longer exist (handled in parse), and append
 * any newly-added widgets (default visible) so updates don't hide them.
 */
export function resolveLayout(stored: WidgetPref[] | null): WidgetPref[] {
  if (!stored || stored.length === 0) return DEFAULT_LAYOUT;
  const seen = new Set(stored.map((p) => p.id));
  const appended = DEFAULT_LAYOUT.filter((p) => !seen.has(p.id));
  return [...stored, ...appended];
}
