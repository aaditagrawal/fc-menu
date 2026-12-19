import { formatDateKey, getISTNow } from "./date";
import { fetchWithTimeout } from "./fetchWithTimeout";

/*
 * The part of the static bundle the daily page needs on every visit: the
 * `current.json` freshness gate and choosing the week for today. Kept apart
 * from the manifest/week loaders so a normal visit ships only this.
 */

export type MenuType = "normal" | "jain";

export interface StaticWeekEntry {
  type: MenuType;
  week: string;
  foodCourt: string;
  startDate: string;
  endDate: string;
  numDays: number;
  weekMonday: string;
  lastModified: string | null;
  path: string;
}

export const STATIC_MENU_CURRENT_PATH = "/data/menu-bundle/current.json";

/** One week in `current.json`: just enough to pick and fetch the current week. */
export type CurrentWeekEntry = Pick<
  StaticWeekEntry,
  "week" | "foodCourt" | "startDate" | "endDate" | "path"
>;

/**
 * `current.json` — the few-hundred-byte freshness gate written next to the
 * manifest. It lists only the weeks that can still be current, so the client
 * can confirm the baked week (or find a newer one) without the full manifest.
 */
export interface StaticMenuCurrentIndex {
  generatedAt: string;
  version: string;
  normal: { weeks: CurrentWeekEntry[] };
  jain: { weeks: CurrentWeekEntry[] };
}

interface WeekBounds {
  startDate: string;
  endDate: string;
}

export function coversDate(week: WeekBounds | null, dateKey: string): boolean {
  return week !== null && week.startDate <= dateKey && dateKey <= week.endDate;
}

/** Compare across sources with the same precedence as within each one.
 * A longer upload for the same start can fill out a partial week. */
export function isBetterWeek(
  candidate: WeekBounds,
  target: WeekBounds | null,
  today: string,
): boolean {
  if (!target) return true;
  if (candidate.startDate === target.startDate) return candidate.endDate > target.endDate;
  return selectEffectiveWeek([target, candidate], today) === candidate;
}

/**
 * The bundle is baked at deploy time, so it can only be as fresh as the last
 * build. When no baked week covers today, the bundle is behind the live API
 * (a menu was uploaded after the build) — callers use this to fall back to the
 * API instead of waiting for a redeploy.
 */
export function weeksCoverToday(weeks: WeekBounds[], todayIST = formatDateKey(getISTNow())) {
  return weeks.some((week) => coversDate(week, todayIST));
}

export function selectEffectiveWeek<T extends WeekBounds>(
  weeks: T[],
  todayIST = formatDateKey(getISTNow()),
): T | null {
  let mostRecentPast: T | null = null;
  let earliestFuture: T | null = null;
  for (const week of weeks) {
    if (week.startDate <= todayIST) {
      if (todayIST <= week.endDate) return week;
      if (!mostRecentPast || week.startDate > mostRecentPast.startDate) mostRecentPast = week;
    } else if (!earliestFuture || week.startDate < earliestFuture.startDate) {
      earliestFuture = week;
    }
  }
  return mostRecentPast ?? earliestFuture;
}

/**
 * Always a fresh look: the file is served `max-age=0, must-revalidate` and the
 * service worker answers it network-first, so an unchanged index costs a 304.
 * When `force` is true, appends `_refresh` so the service worker bypasses its
 * offline fallback and proves live reachability while still updating its cache.
 */
export async function fetchCurrentIndex(options?: {
  force?: boolean;
}): Promise<StaticMenuCurrentIndex> {
  const url = options?.force
    ? `${STATIC_MENU_CURRENT_PATH}?_refresh=${Date.now().toString(36)}`
    : STATIC_MENU_CURRENT_PATH;
  const res = await fetchWithTimeout(url, options?.force ? { cache: "no-store" } : undefined);
  if (!res.ok) throw new Error("Failed to fetch static menu index");
  return res.json();
}
