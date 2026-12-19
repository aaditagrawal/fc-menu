// menu.ts: the idle check starts first. A manual refresh can start while
// loadLatest awaits the original request. Paths denote distinct revisions.
let backgroundPending = true;
let refresh: "idle" | "pending" | "failed" | "succeeded" = "idle";
let shown = "baked";

export function clickRefresh() {
  if (refresh === "idle") refresh = "pending";
}

export function finishRefresh(ok: boolean) {
  if (refresh !== "pending") return;
  refresh = ok ? "succeeded" : "failed";
  if (ok) shown = "refreshed";
}

export function finishBackground(ok: boolean) {
  if (!backgroundPending) return;
  backgroundPending = false;
  // With two requests, the idle check still owns normalRequest only until clickRefresh.
  if (ok && refresh === "idle") shown = "background";
}

export const successfulRefreshSticks = () => refresh !== "succeeded" || shown === "refreshed";
