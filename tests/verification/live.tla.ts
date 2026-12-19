import { isBetterWeek } from "../../src/lib/currentWeek";

// Same Monday start; static menus end Tuesday and live menus end Sunday.
// On Thursday a static bundle is reachable but cannot serve today's meals.
const partial = { startDate: "2026-10-05", endDate: "2026-10-06" };
const full = { startDate: "2026-10-05", endDate: "2026-10-11" };
let expanded = false;
let normal = "partial";
let jain = "off";

// loadLatest + syncJainAfterCheck, observed after both have settled.
export function backgroundCheck(historyAvailable: boolean) {
  if (historyAvailable) expanded = true;
  const available = historyAvailable || normal === "live";
  normal = available && isBetterWeek(full, partial, "2026-10-08") ? "live" : "partial";
  if (jain !== "off") jain = normal;
}

// showJain now checks the active regular menu's source on every toggle.
export function toggleJain() {
  jain = jain === "off" ? normal : "off";
}

export const keepExpandedWeekDuringOutage = () => !expanded || normal === "live";
export const jainFollowsLiveWeek = () => normal !== "live" || jain !== "partial";
