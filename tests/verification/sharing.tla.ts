// staticMenuBundle.ts: one manifest and one content-hashed path. shared is
// membership in pendingWeeks; downloading tracks the outstanding fetch itself.
let manifest: "idle" | "pending" | "cached" = "idle";
let downloading = false;
let shared = false;

export function fetchManifest() {
  manifest = "pending";
}

export function fetchWeek() {
  downloading = true;
  shared = true;
}

export function settleWeek() {
  downloading = false;
  shared = false;
}

export function settleManifest(ok: boolean) {
  if (manifest !== "pending") return;
  manifest = ok ? "cached" : "idle";
  // fetchStaticManifest's catch calls invalidateStaticManifestCache.
  if (!ok) shared = false;
}

// A manual reset explicitly ends the sharing obligation for this generation.
export function reset() {
  manifest = "idle";
  downloading = false;
  shared = false;
}

export const overlappingReadsShareOneDownload = () => !downloading || shared;
