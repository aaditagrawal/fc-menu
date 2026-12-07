/**
 * The on-demand half of the daily menu: decoding and rendering a week. It is
 * only fetched when the baked week has to be replaced (a newer or revised
 * week, a Jain week, another food court) — a normal visit never loads it.
 */
export { dayOptionsHtml, dayPanels, errorState, weekIdOf } from "../lib/render";
export {
  fetchLiveHistory,
  fetchLiveWeekMenu,
  fetchWeekMenu,
  fetchWeekMenuWithSource,
  loadStaticWeek,
} from "../lib/menuData";
export { EmptyWeekError } from "../lib/menuWeek";
export {
  fetchStaticManifest,
  getWeeksForType,
  invalidateStaticManifestCache,
} from "../lib/staticMenuBundle";
