import { isBetterWeek, selectEffectiveWeek } from "../../src/lib/currentWeek";

const today = "2026-10-08";
const candidates = {
  past: { startDate: "2026-09-28", endDate: "2026-10-04" },
  partial: { startDate: "2026-10-05", endDate: "2026-10-06" },
  current: { startDate: "2026-10-05", endDate: "2026-10-11" },
  future: { startDate: "2026-10-12", endDate: "2026-10-18" },
  later: { startDate: "2026-10-19", endDate: "2026-10-25" },
};

let index: "past" | "partial" | "future" = "past";
let live: keyof typeof candidates = "current";

export function readIndex(value: "past" | "partial" | "future") {
  index = value;
}

export function readHistory(value: "past" | "partial" | "current" | "future" | "later") {
  live = value;
}

// loadLatest consults the live API only if the static target misses today.
export function historyRespectsWeekOrder() {
  const priority = { current: 1, partial: 2, past: 3, future: 4, later: 5 };
  const target = candidates[index];
  const candidate = candidates[live];
  const chosen = isBetterWeek(candidate, target, today) ? candidate : target;
  return chosen === (priority[live] < priority[index] ? candidate : target);
}

// buildCurrentIndex drops last week when only next week is scheduled.
// The complete manifest still contains both, and should agree with first paint.
export function manifestPreservesBakedChoice() {
  const target = candidates[index];
  const baked = selectEffectiveWeek([candidates.past, target], today);
  const chosen = baked && isBetterWeek(baked, target, today) ? baked : target;
  return chosen === baked;
}
