import type { WeekMenu } from "./types";
import {
  fetchCurrentIndex,
  fetchStaticManifest,
  fetchStaticWeek,
  getWeeksForType,
  normalizeWeekIdToStartDate,
  type CurrentWeekEntry,
  type MenuType,
} from "./staticMenuBundle";
import { EmptyWeekError, hasMenuDays, parseWeekMenu } from "./menuWeek";
import type { JsonValue } from "./json";
import { fetchWithTimeout } from "./fetchWithTimeout";
import { filterMenuItems } from "./exceptions";

export const API_BASE = (
  import.meta.env.PUBLIC_MENU_API_URL || "https://tikm.coolstuff.work"
).replace(/\/$/, "");

export type { MenuType };

export interface WeekSummary {
  week: string;
  foodCourt: string;
  startDate: string;
  endDate: string;
}

export interface HistoryResponse {
  weeks: WeekSummary[];
}

export async function fetchLiveHistory(): Promise<HistoryResponse> {
  const res = await fetchWithTimeout(`${API_BASE}/api/history?v=2`);
  if (!res.ok) throw new Error("Failed to fetch weeks info");
  const history: HistoryResponse = await res.json();
  // An empty week list is the same manufactured "success" the menu endpoints
  // produce on failure; treat it as an error rather than the truth.
  if (!Array.isArray(history.weeks) || history.weeks.length === 0) {
    throw new Error("Menu history is empty");
  }
  return history;
}

/**
 * The static bundle already has informational lines stripped at build time;
 * a live API payload has not, so it gets the same treatment on arrival.
 */
function stripExceptions(week: WeekMenu): WeekMenu {
  for (const day of Object.values(week.menu)) {
    for (const meal of Object.values(day.meals)) {
      if (meal) meal.items = filterMenuItems(meal.items);
    }
  }
  return week;
}

async function findStaticEntry(
  startDate: string,
  menuType: MenuType,
): Promise<CurrentWeekEntry | null> {
  // The tiny current index covers every recent week; only historical weeks
  // need the full manifest. If `current.json` is reachable and covers this
  // week's startDate (via its normal index), its Jain list is authoritative
  // for that week so a removed Jain entry isn't resurrected from an older
  // cached manifest.
  let indexCoversStart = false;
  try {
    const index = await fetchCurrentIndex();
    const entry = getWeeksForType(index, menuType).find((week) => week.startDate === startDate);
    if (entry) return entry;
    indexCoversStart = index.normal.weeks.some((week) => week.startDate === startDate);
  } catch {
    // Fall through to the manifest.
  }
  if (indexCoversStart) return null;
  try {
    const manifest = await fetchStaticManifest();
    return getWeeksForType(manifest, menuType).find((week) => week.startDate === startDate) ?? null;
  } catch {
    // Fall through to the live API for local development or incomplete bundles.
    return null;
  }
}

/** Decode a static week file, or null when it is unusable. */
export async function loadStaticWeek(entry: CurrentWeekEntry): Promise<WeekMenu | null> {
  const week = parseWeekMenu(await fetchStaticWeek(entry));
  return week !== null && hasMenuDays(week) ? week : null;
}

export async function fetchLiveWeekMenu(
  weekId: string | null,
  menuType: MenuType,
): Promise<WeekMenu> {
  const endpoint = menuType === "jain" ? "jain-menu" : "menu";
  const startDate = normalizeWeekIdToStartDate(weekId);

  const res = await fetchWithTimeout(`${API_BASE}/api/${endpoint}?weekStart=${startDate}&v=2`);
  // 404 is the API saying this week has no menu of this type — an absence, not
  // a failure. A 503 or anything else is a real fault and stays a plain error.
  if (res.status === 404) throw new EmptyWeekError(weekId);
  if (!res.ok) throw new Error(`Failed to fetch week menu: ${weekId}`);

  const payload: JsonValue = await res.json();
  // A structurally wrong payload is a fault, not an absence.
  const week = parseWeekMenu(payload);
  if (week === null) throw new Error(`Malformed week menu payload: ${weekId}`);
  // Older API builds report that same absence as a 200 with an empty menu.
  if (!hasMenuDays(week)) throw new EmptyWeekError(weekId);
  return stripExceptions(week);
}

export interface FetchWeekOptions {
  /** Try live first. A Jain menu can still use the bundle on a service failure. */
  preferLive?: boolean;
  /** Pre-resolved static entry (or explicit `null` when known absent from the static index). */
  staticEntry?: CurrentWeekEntry | null;
}

export interface WeekMenuResult {
  week: WeekMenu;
  /** Static bundle path when loaded from the bundle, or `"live"` when loaded from the API. */
  sourcePath: string;
}

export async function fetchWeekMenuWithSource(
  weekId: string | null,
  menuType: MenuType,
  options?: FetchWeekOptions,
): Promise<WeekMenuResult> {
  const startDate = normalizeWeekIdToStartDate(weekId);

  async function fromBundle() {
    const entry =
      options && "staticEntry" in options
        ? (options.staticEntry ?? null)
        : await findStaticEntry(startDate, menuType);
    if (!entry) return null;
    const week = await loadStaticWeek(entry);
    return week && { week, sourcePath: entry.path };
  }

  if (!options?.preferLive) {
    const bundled = await fromBundle().catch(() => null);
    if (bundled) return bundled;
  }
  try {
    return { week: await fetchLiveWeekMenu(weekId, menuType), sourcePath: "live" };
  } catch (error) {
    // A confirmed absence must not resurrect an older Jain upload.
    if (!options?.preferLive || menuType !== "jain" || error instanceof EmptyWeekError) throw error;
    const bundled = await fromBundle();
    if (!bundled) throw error;
    return bundled;
  }
}

export async function fetchWeekMenu(
  weekId: string | null,
  menuType: MenuType,
  options?: FetchWeekOptions,
): Promise<WeekMenu> {
  return (await fetchWeekMenuWithSource(weekId, menuType, options)).week;
}
