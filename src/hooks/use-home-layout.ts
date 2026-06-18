import { eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo } from 'react';

import { db } from '@/db/client';
import { settings } from '@/db/schema';
import {
  HOME_WIDGETS_KEY,
  parseLayout,
  resolveLayout,
  type WidgetPref,
} from '@/lib/home-layout';

/**
 * Reactive Home layout. Reads the persisted `home_widgets` setting via
 * `useLiveQuery`, so saving a new layout (from the customize screen) updates
 * Home with no manual refresh, and the layout survives restarts. Resolves to
 * the default (all widgets visible) when nothing is stored yet.
 */
export function useHomeLayout(): { layout: WidgetPref[]; ready: boolean } {
  const { data, updatedAt } = useLiveQuery(
    db.select().from(settings).where(eq(settings.key, HOME_WIDGETS_KEY)).limit(1),
  );

  const layout = useMemo(
    () => resolveLayout(parseLayout(data?.[0]?.value)),
    [data],
  );

  return { layout, ready: updatedAt !== undefined };
}
