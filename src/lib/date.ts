/** Dates are epoch-ms `Date` objects from Drizzle; these helpers stay UI-local. */

export function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

/** [start, end) epoch-ms bounds of the month containing `ref`. */
export function monthRange(ref: Date = new Date()): { start: Date; end: Date } {
  const start = new Date(ref.getFullYear(), ref.getMonth(), 1, 0, 0, 0, 0);
  const end = new Date(ref.getFullYear(), ref.getMonth() + 1, 1, 0, 0, 0, 0);
  return { start, end };
}

/** Local midnight of the first day (Monday) of `ref`'s week. */
export function startOfWeek(ref: Date): Date {
  const x = startOfDay(ref);
  const mondayOffset = (x.getDay() + 6) % 7; // Sun=0 -> 6, Mon=1 -> 0, ...
  x.setDate(x.getDate() - mondayOffset);
  return x;
}

/** Local midnight of the first day of `ref`'s month. */
export function startOfMonth(ref: Date): Date {
  return new Date(ref.getFullYear(), ref.getMonth(), 1, 0, 0, 0, 0);
}

export function addDays(ref: Date, days: number): Date {
  const x = new Date(ref);
  x.setDate(x.getDate() + days);
  return x;
}

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** "Today" / "Yesterday" / "12 Jun 2026" for date-group headers. */
export function formatDayHeader(d: Date): string {
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isSameDay(d, now)) return 'Today';
  if (isSameDay(d, yesterday)) return 'Yesterday';
  return d.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  });
}

export function formatShortDate(d: Date): string {
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

/** Stable yyyy-mm-dd key for grouping transactions by day. */
export function dayKey(d: Date): string {
  return startOfDay(d).getTime().toString();
}
