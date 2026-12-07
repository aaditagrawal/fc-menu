/**
 * Inline boot for the full week view: decides from `?id=` whether the baked
 * week is the one requested, and mounts the right layout before first paint.
 */
import { normalizeWeekIdToStartDate } from "../lib/weekId";
import { syncFilterControls } from "./filterControls";
import { mountLayout } from "./fullView";

const root = document.getElementById("fw");
if (root) {
  if (root.dataset.fixed === undefined) {
    const id = new URLSearchParams(location.search).get("id");
    if (!id) root.dataset.state = "noid";
    else if (normalizeWeekIdToStartDate(id) !== root.dataset.start) root.dataset.state = "load";
  }
  if (root.dataset.state === "ok") mountLayout(root);
  syncFilterControls(root);
}
