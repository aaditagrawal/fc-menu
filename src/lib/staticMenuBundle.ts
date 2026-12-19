import { fetchWithTimeout } from "./fetchWithTimeout";
import type { JsonValue } from "./json";
import type { CurrentWeekEntry, MenuType, StaticWeekEntry } from "./currentWeek";

export {
  fetchCurrentIndex,
  selectEffectiveWeek,
  STATIC_MENU_CURRENT_PATH,
  weeksCoverToday,
  type CurrentWeekEntry,
  type MenuType,
  type StaticMenuCurrentIndex,
  type StaticWeekEntry,
} from "./currentWeek";

export interface StaticMenuManifest {
  generatedAt: string;
  version: string;
  source: string;
  normal: { weeks: StaticWeekEntry[] };
  jain: { weeks: StaticWeekEntry[] };
}

export const STATIC_MENU_MANIFEST_PATH = "/data/menu-bundle/manifest.json";
export function getWeeksForType<T extends CurrentWeekEntry>(
  manifest: { normal: { weeks: T[] }; jain: { weeks: T[] } },
  type: MenuType,
): T[] {
  return type === "jain" ? manifest.jain.weeks : manifest.normal.weeks;
}

export { normalizeWeekIdToStartDate } from "./weekId";

// Several queries (weeks list, week menu, prefetches) need the manifest at the
// same time; share one in-flight/recent fetch instead of downloading it per
// query. The TTL is short so long-lived PWA sessions still pick up new weeks —
// the manifest itself is served with must-revalidate, so a refetch after the
// TTL is a cheap conditional request (304) unless a menu actually changed.
const MANIFEST_SHARE_TTL_MS = 60 * 1000;

let manifestPromise: Promise<StaticMenuManifest> | null = null;
let manifestFetchedAt = 0;
const pendingWeeks = new Map<string, Promise<JsonValue>>();

export function invalidateStaticManifestCache() {
  manifestPromise = null;
  manifestFetchedAt = 0;
  pendingWeeks.clear();
}

export async function fetchStaticManifest(options?: {
  force?: boolean;
}): Promise<StaticMenuManifest> {
  const now = Date.now();
  if (options?.force || !manifestPromise || now - manifestFetchedAt > MANIFEST_SHARE_TTL_MS) {
    manifestFetchedAt = now;
    const url = options?.force
      ? `${STATIC_MENU_MANIFEST_PATH}?_refresh=${now.toString(36)}`
      : STATIC_MENU_MANIFEST_PATH;
    const promise: Promise<StaticMenuManifest> = fetchWithTimeout(
      url,
      options?.force ? { cache: "no-store" } : undefined,
    ).then((res) => {
      if (!res.ok) throw new Error("Failed to fetch static menu manifest");
      return res.json();
    });
    manifestPromise = promise;
    promise.catch(() => {
      // Retry the manifest without discarding unrelated in-flight week files.
      if (manifestPromise === promise) manifestPromise = null;
    });
  }
  return manifestPromise;
}

/** Undecoded on purpose — the caller runs parseWeekMenu on the payload. */
export function fetchStaticWeek(
  entry: Pick<StaticWeekEntry, "path" | "startDate">,
): Promise<JsonValue> {
  const pending = pendingWeeks.get(entry.path);
  if (pending) return pending;

  const promise = readStaticWeek(entry);
  pendingWeeks.set(entry.path, promise);
  // Share only overlapping requests. Completed payloads remain governed by
  // the HTTP cache, and a manual reset can immediately start a fresh request.
  const cleanup = () => {
    if (pendingWeeks.get(entry.path) === promise) pendingWeeks.delete(entry.path);
  };
  void promise.then(cleanup, cleanup);
  return promise;
}

async function readStaticWeek(
  entry: Pick<StaticWeekEntry, "path" | "startDate">,
): Promise<JsonValue> {
  // Week files are content-hashed (a revised menu gets a new path via the
  // manifest), so the browser's HTTP cache can hold them indefinitely.
  const res = await fetchWithTimeout(entry.path);
  if (!res.ok) throw new Error(`Failed to fetch static menu week: ${entry.startDate}`);
  return res.json();
}
