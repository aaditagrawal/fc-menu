// Same Monday start; static menus end Tuesday and live menus end Sunday.
// On Thursday a static bundle is reachable but cannot serve today's meals.
let expanded = false;
let normal = "partial";
let jain = "off";

// loadLatest + syncJainAfterCheck, observed after both have settled.
export function backgroundCheck(historyAvailable: boolean) {
  if (historyAvailable) expanded = true;
  normal = historyAvailable ? "live" : "partial";
  if (jain !== "off") jain = normal;
}

// onFilterChange calls showJain with no options. findStaticEntry resolves
// the partial file first, even after loadLatest expanded the regular week.
export function toggleJain() {
  jain = jain === "off" ? "partial" : "off";
}

export const keepExpandedWeekDuringOutage = () => !expanded || normal === "live";
export const jainFollowsLiveWeek = () => normal !== "live" || jain !== "partial";
