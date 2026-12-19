import { selectEffectiveWeek, weeksCoverToday } from "../../src/lib/currentWeek";

const past = { startDate: "2026-09-28", endDate: "2026-10-04" };
const current = { startDate: "2026-10-05", endDate: "2026-10-11" };
const future = { startDate: "2026-10-12", endDate: "2026-10-18" };
let today = "2026-10-05";
let hasPast = false;
let hasCurrent = false;
let hasFuture = false;

export function publish(previous: boolean, thisWeek: boolean, next: boolean) {
  hasPast = previous;
  hasCurrent = thisWeek;
  hasFuture = next;
}

export function advance(day: "2026-10-05" | "2026-10-08" | "2026-10-11") {
  today = day;
}

export function currentThenPastThenFuture() {
  const weeks = [];
  if (hasFuture) weeks.push(future);
  if (hasPast) weeks.push(past);
  if (hasCurrent) weeks.push(current);
  const expected = hasCurrent ? current : hasPast ? past : hasFuture ? future : null;
  return (
    weeksCoverToday(weeks, today) === hasCurrent && selectEffectiveWeek(weeks, today) === expected
  );
}
