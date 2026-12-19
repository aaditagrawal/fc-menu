import { type MealKey, type WeekMenu, type CurrentMealPointer } from "./types";

const IST_OFFSET_MS = (5 * 60 + 30) * 60_000; // +05:30 (Asia/Kolkata has no DST)

/**
 * Shift an instant into IST wall-clock fields stored in the Date's UTC getters.
 * Using UTC fields avoids host-timezone DST bugs (e.g. America/New_York spring
 * forward shifting IST wall time by an hour).
 */
export function getISTNow(base: Date = new Date()): Date {
  return new Date(base.getTime() + IST_OFFSET_MS);
}

export function formatDateKey(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseTimeToMinutes(timeHHmm: string): number {
  const [h, m] = timeHHmm.split(":").map(Number);
  return h * 60 + m;
}

export function getTimeOfDayMinutes(date: Date): number {
  return date.getUTCHours() * 60 + date.getUTCMinutes();
}

export function sortDateKeysAsc(keys: string[]): string[] {
  return [...keys].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

export function findCurrentOrUpcomingMeal(
  week: WeekMenu,
  nowIST: Date = getISTNow(),
): CurrentMealPointer | null {
  const dateKeys = sortDateKeysAsc(Object.keys(week.menu));
  if (dateKeys.length === 0) return null;

  const todayKey = formatDateKey(nowIST);
  const todayMinutes = getTimeOfDayMinutes(nowIST);

  const todayData = week.menu[todayKey];
  const orderedMeals: MealKey[] = ["breakfast", "lunch", "snacks", "dinner"];

  if (todayData) {
    for (const mk of orderedMeals) {
      const meal = todayData.meals[mk];
      if (!meal) continue;
      const start = parseTimeToMinutes(meal.startTime);
      const end = parseTimeToMinutes(meal.endTime);
      if (todayMinutes >= start && todayMinutes <= end) {
        return { dateKey: todayKey, mealKey: mk, isOngoing: true };
      }
    }
    for (const mk of orderedMeals) {
      const meal = todayData.meals[mk];
      if (!meal) continue;
      const start = parseTimeToMinutes(meal.startTime);
      if (todayMinutes < start) {
        return { dateKey: todayKey, mealKey: mk, isOngoing: false };
      }
    }
  }

  // Skip blank days. When the week is over, wrap to its first available meal.
  let first: CurrentMealPointer | null = null;
  for (const dateKey of dateKeys) {
    const mealKey = orderedMeals.find((key) => week.menu[dateKey].meals[key]);
    if (!mealKey) continue;
    const pointer = { dateKey, mealKey, isOngoing: false };
    if (dateKey > todayKey) return pointer;
    first ??= pointer;
  }
  return first;
}

export function pickHighlightMealForDay(
  week: WeekMenu,
  dateKey: string,
  nowIST: Date = getISTNow(),
): { mealKey: MealKey; isPrimaryUpcoming: boolean; isLive: boolean } | null {
  const orderedMeals: MealKey[] = ["breakfast", "lunch", "snacks", "dinner"];
  const todayKey = formatDateKey(nowIST);
  const day = week.menu[dateKey];
  if (!day) return null;

  // Today: ongoing -> upcoming -> last
  if (dateKey === todayKey) {
    const minutes = getTimeOfDayMinutes(nowIST);
    for (const mk of orderedMeals) {
      const m = day.meals[mk];
      if (!m) continue;
      const s = parseTimeToMinutes(m.startTime);
      const e = parseTimeToMinutes(m.endTime);
      if (minutes >= s && minutes <= e)
        return { mealKey: mk, isPrimaryUpcoming: true, isLive: true };
    }
    for (const mk of orderedMeals) {
      const m = day.meals[mk];
      if (!m) continue;
      const s = parseTimeToMinutes(m.startTime);
      if (minutes < s) return { mealKey: mk, isPrimaryUpcoming: true, isLive: false };
    }
    // All done today → last available
    for (let i = orderedMeals.length - 1; i >= 0; i--) {
      const mk = orderedMeals[i];
      if (day.meals[mk]) return { mealKey: mk, isPrimaryUpcoming: false, isLive: false };
    }
    return null;
  }

  // Past day: last meal
  if (dateKey < todayKey) {
    for (let i = orderedMeals.length - 1; i >= 0; i--) {
      const mk = orderedMeals[i];
      if (day.meals[mk]) return { mealKey: mk, isPrimaryUpcoming: false, isLive: false };
    }
    return null;
  }

  // Future day: first meal
  for (const mk of orderedMeals) {
    if (day.meals[mk]) return { mealKey: mk, isPrimaryUpcoming: false, isLive: false };
  }
  return null;
}

export function isTodayMonday(nowIST: Date = getISTNow()): boolean {
  return nowIST.getUTCDay() === 1;
}

/** Calendar week starts Monday (IST wall date from `nowIST`, consistent with menu date keys). */
export function getMondayDateKeyContainingIST(nowIST: Date): string {
  const dow = nowIST.getUTCDay();
  const delta = dow === 0 ? -6 : 1 - dow;
  const monday = new Date(nowIST.getTime());
  monday.setUTCDate(monday.getUTCDate() + delta);
  return formatDateKey(monday);
}

/**
 * Milliseconds until the next IST meal transition (meal start, meal end + 1m,
 * or IST midnight) so timers wake right on boundaries instead of drifting.
 */
export function getNextBoundaryDelayMs(week: WeekMenu | null, nowIST: Date = getISTNow()): number {
  const nowMin = getTimeOfDayMinutes(nowIST);
  const nowSecMs = nowIST.getUTCSeconds() * 1000 + nowIST.getUTCMilliseconds();
  let nextBoundaryMin = 24 * 60; // IST midnight

  const todayData = week?.menu[formatDateKey(nowIST)];
  if (todayData) {
    for (const meal of Object.values(todayData.meals)) {
      if (!meal) continue;
      const start = parseTimeToMinutes(meal.startTime);
      const afterEnd = parseTimeToMinutes(meal.endTime) + 1;
      if (start > nowMin && start < nextBoundaryMin) nextBoundaryMin = start;
      if (afterEnd > nowMin && afterEnd < nextBoundaryMin) nextBoundaryMin = afterEnd;
    }
  }

  return Math.max(1000, (nextBoundaryMin - nowMin) * 60_000 - nowSecMs + 250);
}
