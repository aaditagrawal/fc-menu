/** `2026-09-21_to_2026-09-27` (or a bare start date) → `2026-09-21`. */
export function normalizeWeekIdToStartDate(weekId: string | null | undefined): string {
  if (!weekId) return "";
  return weekId.split("_to_")[0]?.split("_")[0] ?? "";
}
