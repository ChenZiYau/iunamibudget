/**
 * Free-tier usage cap for the Groq receipt reader.
 *
 * Tracks request count + token usage in rolling per-minute and per-day windows,
 * persisted in the `settings` table so caps survive restarts. Caps are
 * deliberately set BELOW Groq's free-tier limits, and are configurable here.
 * Before each call the flow asks `checkUsage()`; if we're at/over a cap (or in a
 * 429 cooldown) we DO NOT call Groq and fall back to manual entry.
 *
 * Groq's `429` + `retry-after` are treated as authoritative via
 * `noteRateLimited()`; remaining quota from `x-ratelimit-*` headers is stored
 * for the readout via `recordUsage()`.
 */
import { getSetting, setSetting } from '@/db/settings';
import type { RateSnapshot } from '@/lib/groq';

export const GROQ_USAGE_KEY = 'groq_usage';

/** Conservative caps, well under Groq's free tier. Lower these to test the gate. */
export const GROQ_CAPS = {
  reqPerMin: 20,
  reqPerDay: 800,
  tokensPerDay: 1_000_000,
} as const;

const MINUTE_MS = 60_000;

type UsageState = {
  day: string; // local YYYY-MM-DD
  dayCount: number;
  dayTokens: number;
  minuteStart: number; // epoch ms
  minuteCount: number;
  cooldownUntil: number; // epoch ms (0 = none)
  remainingRequests: number | null;
  remainingTokens: number | null;
};

export type UsageGate = { ok: true } | { ok: false; reason: string };

export type UsageSummary = {
  dayCount: number;
  dayTokens: number;
  reqPerDay: number;
  tokensPerDay: number;
  reqPerMin: number;
  minuteCount: number;
  cooldownUntil: number;
  remainingRequests: number | null;
  remainingTokens: number | null;
};

function localDayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function emptyState(now: Date): UsageState {
  return {
    day: localDayKey(now),
    dayCount: 0,
    dayTokens: 0,
    minuteStart: now.getTime(),
    minuteCount: 0,
    cooldownUntil: 0,
    remainingRequests: null,
    remainingTokens: null,
  };
}

/** Reset day/minute windows that have elapsed. Pure — does not persist. */
function roll(state: UsageState, now: Date): UsageState {
  let next = state;
  const today = localDayKey(now);
  if (next.day !== today) {
    next = { ...next, day: today, dayCount: 0, dayTokens: 0 };
  }
  if (now.getTime() - next.minuteStart >= MINUTE_MS) {
    next = { ...next, minuteStart: now.getTime(), minuteCount: 0 };
  }
  return next;
}

async function load(now: Date): Promise<UsageState> {
  const raw = await getSetting(GROQ_USAGE_KEY);
  if (!raw) return emptyState(now);
  try {
    const parsed = { ...emptyState(now), ...(JSON.parse(raw) as Partial<UsageState>) };
    return roll(parsed, now);
  } catch {
    return emptyState(now);
  }
}

async function persist(state: UsageState): Promise<void> {
  await setSetting(GROQ_USAGE_KEY, JSON.stringify(state));
}

/** Gate a prospective call. Persists rolled windows so the readout stays fresh. */
export async function checkUsage(now: Date = new Date()): Promise<UsageGate> {
  const state = await load(now);
  await persist(state);

  if (state.cooldownUntil > now.getTime()) {
    return { ok: false, reason: 'cooling down after a rate limit' };
  }
  if (state.dayCount >= GROQ_CAPS.reqPerDay) {
    return { ok: false, reason: 'daily request cap reached' };
  }
  if (state.dayTokens >= GROQ_CAPS.tokensPerDay) {
    return { ok: false, reason: 'daily token cap reached' };
  }
  if (state.minuteCount >= GROQ_CAPS.reqPerMin) {
    return { ok: false, reason: 'per-minute cap reached' };
  }
  return { ok: true };
}

/** Record a completed call's request + token usage, and any quota from headers. */
export async function recordUsage(
  tokens: number,
  rate?: RateSnapshot,
  now: Date = new Date(),
): Promise<void> {
  const state = await load(now);
  await persist({
    ...state,
    dayCount: state.dayCount + 1,
    minuteCount: state.minuteCount + 1,
    dayTokens: state.dayTokens + Math.max(0, Math.round(tokens)),
    remainingRequests: rate?.remainingRequests ?? state.remainingRequests,
    remainingTokens: rate?.remainingTokens ?? state.remainingTokens,
  });
}

/** Back off after a 429: block calls until `retryAfterSec` has passed. */
export async function noteRateLimited(
  retryAfterSec: number,
  now: Date = new Date(),
): Promise<void> {
  const state = await load(now);
  await persist({
    ...state,
    cooldownUntil: now.getTime() + Math.max(1, retryAfterSec) * 1000,
  });
}

/** Parse a stored usage value into a display summary (windows rolled to `now`). */
export function summarize(raw: string | null, now: Date = new Date()): UsageSummary {
  let state = emptyState(now);
  if (raw) {
    try {
      state = roll({ ...emptyState(now), ...(JSON.parse(raw) as Partial<UsageState>) }, now);
    } catch {
      // keep empty
    }
  }
  return {
    dayCount: state.dayCount,
    dayTokens: state.dayTokens,
    reqPerDay: GROQ_CAPS.reqPerDay,
    tokensPerDay: GROQ_CAPS.tokensPerDay,
    reqPerMin: GROQ_CAPS.reqPerMin,
    minuteCount: state.minuteCount,
    cooldownUntil: state.cooldownUntil,
    remainingRequests: state.remainingRequests,
    remainingTokens: state.remainingTokens,
  };
}
