/**
 * Interactivity for the daily menu (home and week pages). The page is fully
 * rendered and time-adjusted before this deferred module runs; it adds the
 * controls, the minute ticker, and the background freshness check.
 *
 * The date/highlight logic comes from the inline boot script
 * (`window.fcMenuView`), and everything needed to decode and render a
 * different week lives in the on-demand `menuLoad` chunk.
 */
import type { DietaryFilter } from "../lib/filters";
import { SPINNER_SVG } from "../lib/icons";
import {
  type CurrentWeekEntry,
  coversDate,
  fetchCurrentIndex,
  isBetterWeek,
  selectEffectiveWeek,
  weeksCoverToday,
} from "../lib/currentWeek";
import type { WeekMenu } from "../lib/types";
import { currentFilter, syncFilterControls, wireFilter } from "./filterControls";
import { wireSelect } from "./inlineSelect";
import type { MenuViewApi, ViewState } from "./menuView";

type Loader = typeof import("./menuLoad");

const MINUTE_MS = 60_000;
const RECHECK_AFTER_MS = 10 * MINUTE_MS;
const STATUS_CLEAR_MS = 4000;

interface CourtWeek {
  foodCourt: string;
}

function forCourt<T extends CourtWeek>(weeks: T[], court: string): T[] {
  const matching = weeks.filter((week) => week.foodCourt === court);
  return matching.length > 0 ? matching : weeks;
}

let loader: Promise<Loader> | null = null;
function load(): Promise<Loader> {
  loader ??= import("./menuLoad").catch((error) => {
    loader = null;
    throw error;
  });
  return loader;
}

function clearLegacyQueryCache() {
  try {
    // The previous React app persisted its query cache here.
    localStorage.removeItem("REACT_QUERY_OFFLINE_CACHE");
  } catch {}
}

interface LoadLatestResult {
  updated: boolean;
  /**
   * Authoritative Jain bundle entry for the active week when an index/manifest
   * was reached: `CurrentWeekEntry` when present, `null` when confirmed absent,
   * or `undefined` when no index could be reached.
   */
  jainEntry: CurrentWeekEntry | null | undefined;
}

function initMenu(app: HTMLElement, viewApi: MenuViewApi) {
  const html = document.documentElement;
  const isHome = app.dataset.home !== undefined;
  const days = app.querySelector<HTMLElement>("#days");
  const dayMenu = app.querySelector<HTMLElement>("#day-select .isel-menu");
  if (!days || !dayMenu) return;
  const daysEl = days;
  const dayMenuEl = dayMenu;
  const jainNote = app.querySelector<HTMLElement>("#jain-note");
  const refreshButton = app.querySelector<HTMLButtonElement>("#refresh");
  const status = app.querySelector<HTMLElement>("#refresh-status");

  let userDate: string | null = null;
  let view: ViewState = { dateKey: null, highlight: null };
  // While a Jain week is on screen, the regular week's markup waits here so
  // turning the filter off is instant.
  let normalSnapshot: { days: string; options: string } | null = null;
  let normalEndDate =
    [...daysEl.querySelectorAll<HTMLElement>(".car[data-date]")].at(-1)?.dataset.date ?? "";
  let currentJainPath: string | null | undefined;
  let currentJainStart: string | null = null;
  let jainRequest = 0;
  let normalRequest = 0;
  let lastCheck = 0;
  let lastISTDate = viewApi.formatDateKey(viewApi.getISTNow());
  let boundaryTimer: ReturnType<typeof setTimeout> | undefined;

  const hasWeek = () => daysEl.querySelector(".car") !== null;

  function scheduleNextBoundary() {
    clearTimeout(boundaryTimer);
    const delay = viewApi.nextBoundaryDelayMs(app, viewApi.getISTNow());
    boundaryTimer = setTimeout(() => onClockTick(), delay);
  }

  function refreshView(recenter: "always" | "if-changed") {
    const now = viewApi.getISTNow();
    const next = viewApi.applyView(app, now, userDate);
    const changed = next.dateKey !== view.dateKey || next.highlight !== view.highlight;
    view = next;
    if (recenter === "always" || changed) viewApi.centerFocal(app);
    scheduleNextBoundary();
  }
  view = viewApi.applyView(app, viewApi.getISTNow(), null);
  scheduleNextBoundary();

  function showWeek(m: Loader, week: WeekMenu) {
    daysEl.innerHTML = m.dayPanels(week);
    dayMenuEl.innerHTML = m.dayOptionsHtml(week, "");
  }

  function renderNormal(request: number, m: Loader, week: WeekMenu, path: string) {
    if (request !== normalRequest) return;
    normalSnapshot = null;
    jainRequest += 1;
    currentJainPath = undefined;
    currentJainStart = null;
    showWeek(m, week);
    const id = m.weekIdOf(week);
    const [startPart, endPart] = id.split("_to_");
    app.dataset.start = startPart ?? "";
    normalEndDate = endPart ?? startPart ?? "";
    app.dataset.path = path;
    app.dataset.court = week.foodCourt;
    const title = app.querySelector("#menu-title");
    if (title) title.textContent = `${week.foodCourt}: Menu`;
    const fullLink = app.querySelector<HTMLAnchorElement>("#full-link");
    if (fullLink) fullLink.href = `/week/full?id=${id}`;
    const staleLabel = app.querySelector("#stale-label");
    if (staleLabel) staleLabel.textContent = week.week;
    const errorBox = app.querySelector<HTMLElement>("#menu-error");
    if (errorBox) errorBox.hidden = true;
    app.classList.remove("empty");
    refreshView("always");
  }

  function restoreNormal() {
    if (!normalSnapshot) return;
    daysEl.innerHTML = normalSnapshot.days;
    dayMenuEl.innerHTML = normalSnapshot.options;
    normalSnapshot = null;
  }

  async function showJain(jainEntry?: CurrentWeekEntry | null) {
    const start = app.dataset.start ?? "";
    const request = ++jainRequest;
    html.classList.remove("jl", "jf");
    if (jainNote) jainNote.hidden = true;
    let week: WeekMenu | null = null;
    let sourcePath: string | null = null;
    let absent = true;
    let m: Loader | null = null;
    try {
      m = await load();
      const fetchOpts =
        app.dataset.path === "live"
          ? { preferLive: true }
          : jainEntry !== undefined
            ? { staticEntry: jainEntry }
            : undefined;
      const loaded = await m.fetchWeekMenuWithSource(start, "jain", fetchOpts);
      week = loaded.week;
      sourcePath = loaded.sourcePath;
    } catch (error) {
      absent = m !== null && error instanceof m.EmptyWeekError;
    }
    if (request !== jainRequest || currentFilter() !== "jain") return;
    if (m && week) {
      normalSnapshot ??= { days: daysEl.innerHTML, options: dayMenuEl.innerHTML };
      showWeek(m, week);
      currentJainPath = sourcePath;
      currentJainStart = start;
    } else {
      // Jain menus aren't uploaded every week. Fall back to the regular menu
      // with non-veg hidden (`.jf`), and say so.
      restoreNormal();
      currentJainPath = absent ? null : undefined;
      currentJainStart = start;
      html.classList.add("jf");
      if (jainNote) {
        jainNote.dataset.reason = absent ? "absent" : "error";
        jainNote.hidden = false;
      }
    }
    html.classList.add("jl");
    refreshView("always");
  }

  function onFilterChange(filter: DietaryFilter) {
    if (filter === "jain") {
      void showJain();
      return;
    }
    jainRequest += 1;
    currentJainPath = undefined;
    currentJainStart = null;
    html.classList.remove("jl", "jf");
    if (jainNote) jainNote.hidden = true;
    restoreNormal();
    refreshView("always");
  }

  /**
   * Bring the regular week up to date. Home: the effective week for today
   * from `current.json`, then `manifest.json` when the current index can't
   * cover today, and finally the live API when the bundle is behind or a
   * partial week has expanded. Week pages: the same week, if revised.
   * When the baked week is still right — the usual case — nothing else loads.
   */
  async function loadLatest(request: number, force: boolean): Promise<LoadLatestResult> {
    lastCheck = Date.now();
    const today = viewApi.formatDateKey(viewApi.getISTNow());
    const court = app.dataset.court ?? "";
    let reachedIndex = false;
    let reachedManifest = false;
    let normalWeeks: CurrentWeekEntry[] = [];
    let jainWeeks: CurrentWeekEntry[] = [];
    try {
      const index = await fetchCurrentIndex({ force });
      normalWeeks = forCourt(index.normal.weeks, court);
      jainWeeks = forCourt(index.jain.weeks, court);
      reachedIndex = true;
    } catch {}

    let target: CurrentWeekEntry | null = null;
    if (isHome) {
      target = selectEffectiveWeek(normalWeeks, today);
      if (!weeksCoverToday(normalWeeks, today)) {
        // When `current.json` is expired or unreachable, check the full
        // manifest first so an already-bundled future week works during an API outage.
        try {
          const m = await load();
          const manifest = await m.fetchStaticManifest({ force });
          const manifestNormal = forCourt(manifest.normal.weeks, court);
          reachedManifest = true;
          const manifestTarget = selectEffectiveWeek(manifestNormal, today);
          if (manifestTarget && isBetterWeek(manifestTarget, target, today)) {
            target = manifestTarget;
            // The current index can withdraw Jain independently of the regular upload.
            if (!normalWeeks.some((week) => week.startDate === manifestTarget.startDate)) {
              jainWeeks = forCourt(manifest.jain.weeks, court);
            }
          }
        } catch {}
      }

      const displayedLive =
        app.dataset.path === "live" && app.dataset.start && hasWeek()
          ? { startDate: app.dataset.start, endDate: normalEndDate }
          : null;
      // Covering today doesn't mean a new bundle has caught up to the live week.
      const keepLive = displayedLive && isBetterWeek(displayedLive, target, today);
      if (!coversDate(target, today) || (force && keepLive)) {
        try {
          const m = await load();
          const history = await m.fetchLiveHistory();
          const live = selectEffectiveWeek(forCourt(history.weeks, court), today);
          const best = keepLive ? displayedLive : target;
          // A manual refresh can discover a correction that shortens this week.
          const refreshLive = force && keepLive && live?.startDate === displayedLive.startDate;
          if (live && (refreshLive || isBetterWeek(live, best, today))) {
            // Bypass the static bundle so an expanded partial week doesn't
            // re-read the old partial static file.
            renderNormal(request, m, await m.fetchLiveWeekMenu(live.startDate, "normal"), "live");
            return { updated: true, jainEntry: undefined };
          }
        } catch (error) {
          if (force || (!reachedIndex && !reachedManifest)) {
            throw error instanceof Error ? error : new Error("Menu data unreachable");
          }
        }
      }
      if (keepLive) return { updated: false, jainEntry: undefined };
    } else {
      const requestedStart = app.dataset.start ?? "";
      target = normalWeeks.find((week) => week.startDate === requestedStart) ?? null;
      if (!target && requestedStart) {
        try {
          const m = await load();
          const manifest = await m.fetchStaticManifest({ force });
          reachedManifest = true;
          const manifestNormal = forCourt(manifest.normal.weeks, court);
          const manifestJain = forCourt(manifest.jain.weeks, court);
          const manifestTarget =
            manifestNormal.find((week) => week.startDate === requestedStart) ?? null;
          if (manifestTarget) {
            target = manifestTarget;
            jainWeeks = manifestJain;
          }
        } catch {}
      }
      if (!target && !hasWeek() && requestedStart) {
        const m = await load();
        renderNormal(request, m, await m.fetchLiveWeekMenu(requestedStart, "normal"), "live");
        return { updated: true, jainEntry: undefined };
      }
      if (!target && !reachedIndex && !reachedManifest) {
        throw new Error("Menu index unreachable");
      }
    }

    const activeStart = target?.startDate ?? app.dataset.start ?? "";
    const jainEntry =
      reachedIndex || reachedManifest
        ? (jainWeeks.find((week) => week.startDate === activeStart) ?? null)
        : undefined;

    if (!target || (target.path === app.dataset.path && hasWeek())) {
      if (!hasWeek()) throw new Error("No menu available");
      return { updated: false, jainEntry };
    }
    const m = await load();
    const week = await m.loadStaticWeek(target);
    if (!week) throw new Error("Unusable menu week");
    renderNormal(request, m, week, target.path);
    return { updated: true, jainEntry };
  }

  async function syncJainAfterCheck(result: LoadLatestResult, force: boolean) {
    if (currentFilter() !== "jain") return;
    const activeStart = app.dataset.start ?? "";
    const expectedPath =
      app.dataset.path === "live"
        ? "live"
        : result.jainEntry === undefined
          ? currentJainPath
          : (result.jainEntry?.path ?? null);
    const jainChanged =
      force ||
      result.updated ||
      currentJainStart !== activeStart ||
      (expectedPath !== undefined && expectedPath !== currentJainPath);
    if (!jainChanged) return;
    await showJain(result.jainEntry);
  }

  async function showError(request: number, message: string) {
    const errorBox = app.querySelector<HTMLElement>("#menu-error");
    if (!errorBox) return;
    const m = await load().catch(() => null);
    if (request !== normalRequest) return;
    if (m) errorBox.innerHTML = m.errorState(message);
    else errorBox.textContent = message;
    errorBox.hidden = false;
    app.classList.remove("empty");
  }

  async function checkInBackground() {
    const request = ++normalRequest;
    try {
      const result = await loadLatest(request, false);
      if (request !== normalRequest) return;
      await syncJainAfterCheck(result, false);
    } catch {
      if (request === normalRequest && !hasWeek())
        await showError(request, "Failed to load menu data");
    }
  }

  // --- Controls ------------------------------------------------------------

  wireFilter(app, onFilterChange);

  const daySelect = app.querySelector<HTMLElement>("#day-select");
  if (daySelect) {
    wireSelect(daySelect, (dateKey) => {
      userDate = dateKey;
      refreshView("always");
    });
  }

  const courtSelect = app.querySelector<HTMLElement>("#court-select");
  if (courtSelect) {
    const pickCourt = (court: string) => {
      const label = courtSelect.querySelector(".isel-val");
      if (label) label.textContent = court;
      for (const option of courtSelect.querySelectorAll<HTMLElement>("[data-v]")) {
        option.setAttribute("aria-selected", String(option.dataset.v === court));
      }
      app.dataset.court = court;
      app.dataset.path = "";
      userDate = null;
    };
    wireSelect(courtSelect, (court) => {
      document.cookie = `preferredFoodCourt=${encodeURIComponent(court)}; path=/; max-age=31536000`;
      pickCourt(court);
      void checkInBackground();
    });
    const preferred = document.cookie.match(/(?:^|; )preferredFoodCourt=([^;]+)/)?.[1];
    if (preferred && decodeURIComponent(preferred) !== app.dataset.court) {
      pickCourt(decodeURIComponent(preferred));
    }
  }

  // Carousel: desktop prev/next, arrow keys, and a rubber-band at the ends
  // (WAAPI on the scroller, transform only, so it stays on the compositor).
  let bounce: Animation | null = null;
  function step(direction: -1 | 1) {
    const panel = daysEl.querySelector<HTMLElement>(".car:not([hidden])");
    if (!panel) return;
    const atEdge =
      direction < 0
        ? panel.scrollLeft <= 1
        : panel.scrollLeft >= panel.scrollWidth - panel.clientWidth - 1;
    if (!atEdge) {
      panel.scrollBy({ left: direction * panel.clientWidth * 0.6, behavior: "smooth" });
      return;
    }
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const shift = direction * -16;
    bounce?.cancel();
    bounce = panel.animate(
      [
        { transform: "translateX(0)" },
        { transform: `translateX(${shift}px)`, offset: 0.3 },
        { transform: `translateX(${shift * -0.25}px)`, offset: 0.7 },
        { transform: "translateX(0)" },
      ],
      { duration: 340, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
    );
  }
  daysEl.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      step(event.key === "ArrowLeft" ? -1 : 1);
    }
  });

  let resizeTimer: ReturnType<typeof setTimeout> | undefined;
  window.addEventListener(
    "resize",
    () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => viewApi.centerFocal(app), 100);
    },
    { passive: true },
  );

  // Refresh Data: menu data only — static assets and pages stay cached.
  let refreshing = false;
  let statusTimer: ReturnType<typeof setTimeout> | undefined;
  function say(message: string, kind: "ok" | "err") {
    if (!status) return;
    clearTimeout(statusTimer);
    status.textContent = message;
    status.dataset.kind = kind;
    statusTimer = setTimeout(() => {
      status.textContent = "";
    }, STATUS_CLEAR_MS);
  }
  async function onRefresh() {
    if (refreshing || !refreshButton) return;
    if (!navigator.onLine) {
      say("You're offline. Showing the saved menu.", "err");
      return;
    }
    refreshing = true;
    const request = ++normalRequest;
    const label = refreshButton.innerHTML;
    refreshButton.disabled = true;
    refreshButton.setAttribute("aria-busy", "true");
    refreshButton.innerHTML = `${SPINNER_SVG}Refreshing...`;
    userDate = null;
    try {
      // Refresh in place without deleting cached offline responses first.
      clearLegacyQueryCache();
      if (loader) (await load()).invalidateStaticManifestCache();
      const result = await loadLatest(request, true);
      if (request !== normalRequest) return;
      await syncJainAfterCheck(result, true);
      if (request !== normalRequest) return;
      refreshView("always");
      say(result.updated ? "Menu data updated" : "Menu is up to date", "ok");
    } catch {
      if (request !== normalRequest) return;
      refreshView("always");
      say(
        navigator.onLine
          ? "Could not refresh menu data. Try again in a moment."
          : "You're offline. Showing the saved menu.",
        "err",
      );
    } finally {
      refreshing = false;
      refreshButton.disabled = false;
      refreshButton.removeAttribute("aria-busy");
      refreshButton.innerHTML = label;
    }
  }

  app.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const action = target?.closest<HTMLElement>("[data-act]")?.dataset.act;
    if (action === "prev") step(-1);
    else if (action === "next") step(1);
    else if (action === "refresh") void onRefresh();
    else if (action === "jain-off") {
      html.dataset.filter = "all";
      try {
        localStorage.setItem("menu-dietary-filter", JSON.stringify({ dietary: "all" }));
      } catch {}
      syncFilterControls(app);
      onFilterChange("all");
    } else if (action === "dismiss-stale") {
      app.dataset.staleDismissed = "";
      const stale = app.querySelector<HTMLElement>("#stale");
      if (stale) stale.hidden = true;
    }
  });

  // --- Time ----------------------------------------------------------------

  function onClockTick() {
    const today = viewApi.formatDateKey(viewApi.getISTNow());
    const dateChanged = today !== lastISTDate;
    if (dateChanged) {
      lastISTDate = today;
      userDate = null;
    }
    refreshView("if-changed");
    if (dateChanged && isHome) void checkInBackground();
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    const today = viewApi.formatDateKey(viewApi.getISTNow());
    const dateChanged = today !== lastISTDate;
    onClockTick();
    if (!dateChanged && Date.now() - lastCheck > RECHECK_AFTER_MS) void checkInBackground();
  });

  // --- Start ---------------------------------------------------------------

  if (currentFilter() === "jain") void showJain();
  if (!hasWeek()) {
    void checkInBackground();
  } else {
    // Never in the way of first paint: the baked week is already on screen.
    const idle = () =>
      setTimeout(() => {
        if (!refreshing && !lastCheck) void checkInBackground();
      }, 0);
    if (document.readyState === "complete") idle();
    else window.addEventListener("load", idle, { once: true });
  }
}

const root = document.getElementById("app");
if (root && window.fcMenuView) initMenu(root, window.fcMenuView);
