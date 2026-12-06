import type { WeekMenu, WeekMeta } from "../../lib/types";
import type { JsonValue } from "../../lib/json";
import { parseWeekMenu } from "../../lib/menuWeek";
import { sortDateKeysAsc } from "../../lib/date";
import { selectEffectiveWeek } from "../../lib/staticMenuBundle";
import { promises as fs } from "node:fs";
import path from "node:path";

export type WeekId = string;

const API_BASE = (
  process.env.PUBLIC_MENU_API_URL ||
  process.env.NEXT_PUBLIC_MENU_API_URL ||
  process.env.MENU_API_URL ||
  "https://tikm.coolstuff.work"
).replace(/\/$/, "");
const STATIC_MANIFEST_PATH = path.join(
  process.cwd(),
  "public",
  "data",
  "menu-bundle",
  "manifest.json",
);

interface StaticWeekEntry {
  week: string;
  foodCourt: string;
  startDate: string;
  endDate: string;
  path: string;
}

interface StaticMenuManifest {
  normal: { weeks: StaticWeekEntry[] };
}

async function fetchMenuFromAPI(params?: {
  week?: string;
  weekStart?: string;
  date?: string;
}): Promise<WeekMenu> {
  const url = new URL(`${API_BASE}/api/menu`);
  url.searchParams.set("v", "2");
  if (params?.week) url.searchParams.set("week", params.week);
  if (params?.weekStart) url.searchParams.set("weekStart", params.weekStart);
  if (params?.date) url.searchParams.set("date", params.date);

  // Build-time only: every page is pre-rendered, so this runs once per build
  // when the static bundle is missing.
  const res = await fetch(url.toString());

  if (!res.ok) {
    throw new Error(`Menu API error: ${res.status}`);
  }
  const payload: JsonValue = await res.json();
  const data = parseWeekMenu(payload);
  if (data === null) throw new Error(`Malformed week menu payload from ${url.pathname}`);
  return data;
}

function computeWeekIdFromMenu(week: WeekMenu): WeekId {
  const keys = sortDateKeysAsc(Object.keys(week.menu));
  const start = keys[0];
  const end = keys[keys.length - 1];
  return `${start}_to_${end}`;
}

export async function getAllWeeks(): Promise<WeekId[]> {
  const manifest = await readStaticManifest();
  if (manifest) {
    return manifest.normal.weeks.map(computeWeekIdFromEntry);
  }

  const latest = await getLatestWeekId();
  return latest ? [latest] : [];
}

export async function getLatestWeekId(): Promise<WeekId> {
  const manifest = await readStaticManifest();
  if (manifest) {
    let latest: StaticWeekEntry | undefined;
    for (const entry of manifest.normal.weeks) {
      if (!latest || entry.startDate > latest.startDate) latest = entry;
    }
    if (latest) return computeWeekIdFromEntry(latest);
  }

  const latestWeek = await fetchMenuFromAPI();
  return computeWeekIdFromMenu(latestWeek);
}

export async function getWeekMenu(id: WeekId): Promise<WeekMenu> {
  const start = id.split("_to_")[0] ?? id;
  const manifest = await readStaticManifest();
  const entry = manifest?.normal.weeks.find((week) => week.startDate === start);
  if (entry) return readStaticWeek(entry);

  return fetchMenuFromAPI({ weekStart: start });
}

/**
 * Resolve the week that is effective at build time from the static bundle.
 * It is baked into the home page for an instant first paint; the client then
 * checks `current.json` against the user's IST clock and swaps in a newer week
 * when the bake is behind.
 */
export async function getEffectiveWeekMenu(): Promise<WeekMenu | null> {
  const manifest = await readStaticManifest();
  if (!manifest) return null;

  const entry = selectEffectiveWeek(manifest.normal.weeks);
  if (!entry) return null;

  try {
    return await readStaticWeek(entry);
  } catch {
    return null;
  }
}

export async function getWeeksMeta(): Promise<WeekMeta[]> {
  const manifest = await readStaticManifest();
  if (manifest) {
    const metas = await Promise.all(
      manifest.normal.weeks.map(async (entry): Promise<WeekMeta | null> => {
        try {
          const menu = await readStaticWeek(entry);
          const id = computeWeekIdFromEntry(entry);
          return { id, year: id.slice(0, 4), foodCourt: menu.foodCourt, week: menu.week };
        } catch {
          return null;
        }
      }),
    );
    return metas.filter((meta) => meta !== null);
  }

  const ids = await getAllWeeks();
  const metas = await Promise.all(
    ids.map(async (id): Promise<WeekMeta | null> => {
      try {
        const menu = await getWeekMenu(id);
        return { id, year: id.slice(0, 4), foodCourt: menu.foodCourt, week: menu.week };
      } catch {
        return null;
      }
    }),
  );
  return metas.filter((meta) => meta !== null);
}

function computeWeekIdFromEntry(entry: StaticWeekEntry): WeekId {
  return `${entry.startDate}_to_${entry.endDate}`;
}

async function readStaticWeek(entry: StaticWeekEntry): Promise<WeekMenu> {
  const filePath = path.join(process.cwd(), "public", entry.path.replace(/^\//, ""));
  const raw = await fs.readFile(filePath, "utf-8");
  const parsed: JsonValue = JSON.parse(raw);
  const week = parseWeekMenu(parsed);
  if (week === null) throw new Error(`Malformed static week menu: ${entry.path}`);
  return week;
}

async function readStaticManifest(): Promise<StaticMenuManifest | null> {
  try {
    const raw = await fs.readFile(STATIC_MANIFEST_PATH, "utf-8");
    // SAFETY: this file is not external input — `scripts/build-menu-data.mjs` in
    // this repo writes it to this fixed path during `bun run build`, so its
    // shape ships with the code that reads it. A bundle that is absent or not
    // valid JSON is caught here and answers null, and every caller falls back to
    // the live API in that case.
    return JSON.parse(raw) as StaticMenuManifest;
  } catch {
    return null;
  }
}

/** A week baked into a page, with the bundle path the client compares against. */
export interface BakedWeek {
  id: WeekId;
  path: string;
  week: WeekMenu;
}

async function bake(entry: StaticWeekEntry | null | undefined): Promise<BakedWeek | null> {
  if (!entry) return null;
  try {
    return {
      id: computeWeekIdFromEntry(entry),
      path: entry.path,
      week: await readStaticWeek(entry),
    };
  } catch {
    return null;
  }
}

/** The week that is current at build time (IST), for the home page's first paint. */
export async function getEffectiveBakedWeek(): Promise<BakedWeek | null> {
  const manifest = await readStaticManifest();
  return manifest ? bake(selectEffectiveWeek(manifest.normal.weeks)) : null;
}

/** A specific bundled week, for the pre-rendered week pages. */
export async function getBakedWeek(id: WeekId): Promise<BakedWeek | null> {
  const start = id.split("_to_")[0] ?? id;
  const manifest = await readStaticManifest();
  return bake(manifest?.normal.weeks.find((week) => week.startDate === start));
}

/** Every food court the bundle knows about, sorted for the court selector. */
export async function getFoodCourts(): Promise<string[]> {
  const manifest = await readStaticManifest();
  if (!manifest) return [];
  return [...new Set(manifest.normal.weeks.map((week) => week.foodCourt))]
    .filter(Boolean)
    .toSorted();
}
