/**
 * Inline IST boot for the daily menu. Bundled at build time and placed
 * directly after the carousel markup, so it runs synchronously before first
 * paint: today's day is revealed, the live/upcoming meal is marked and
 * centered, and the stale-week notice is decided — no spinner, no flash.
 */
import { getISTNow } from "../lib/date";
import { syncFilterControls } from "./filterControls";
import { applyView, centerFocal, exposeMenuView } from "./menuView";

exposeMenuView();
const app = document.getElementById("app");
if (app) {
  applyView(app, getISTNow(), null);
  centerFocal(app);
  syncFilterControls(app);
}
