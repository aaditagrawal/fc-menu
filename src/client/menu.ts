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
  fetchCurrentIndex,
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

async function clearMenuDataCaches() {
  try {
    // The previous React app persisted its query cache here.
    localStorage.removeItem("REACT_QUERY_OFFLINE_CACHE");
  } catch {}
  if (!("caches" in window)) return;
  try {
    const names = await caches.keys();
    // Only menu data: pages and static assets stay cached so the app keeps
    // working offline and the next load stays instant.
    await Promise.all(
      names.filter((name) => name.startsWith("fc-data")).map((name) => caches.delete(name)),
    );
  } catch {}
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
  let jainRequest = 0;
  let lastCheck = 0;

  const hasWeek = () => daysEl.querySelector(".car") !== null;

  function refreshView(recenter: "always" | "if-changed") {
    const next = viewApi.applyView(app, viewApi.getISTNow(), userDate);
    const changed = next.dateKey !== view.dateKey || next.highlight !== view.highlight;
    view = next;
    if (recenter === "always" || changed) viewApi.centerFocal(app);
  }
  view = viewApi.applyView(app, viewApi.getISTNow(), null);

  function showWeek(m: Loader, week: WeekMenu) {
    daysEl.innerHTML = m.dayPanels(week);
    dayMenuEl.innerHTML = m.dayOptionsHtml(week, "");
  }

  function renderNormal(m: Loader, week: WeekMenu, path: string) {
    normalSnapshot = null;
    showWeek(m, week);
    const id = m.weekIdOf(week);
    app.dataset.start = id.split("_to_")[0];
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

  async function showJain() {
    const request = ++jainRequest;
    html.classList.remove("jl", "jf");
    if (jainNote) jainNote.hidden = true;
    let week: WeekMenu | null = null;
    let absent = true;
    let m: Loader | null = null;
    try {
      m = await load();
      week = await m.fetchWeekMenu(app.dataset.start ?? "", "jain");
    } catch (error) {
      absent = m !== null && error instanceof m.EmptyWeekError;
    }
    if (request !== jainRequest || currentFilter() !== "jain") return;
    if (m && week) {
      normalSnapshot ??= { days: daysEl.innerHTML, options: dayMenuEl.innerHTML };
      showWeek(m, week);
    } else {
      // Jain menus aren't uploaded every week. Fall back to the regular menu
      // with non-veg hidden (`.jf`), and say so.
      restoreNormal();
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
    html.classList.remove("jl", "jf");
    if (jainNote) jainNote.hidden = true;
    restoreNormal();
    refreshView("always");
  }

  /**
   * Bring the regular week up to date. Home: the effective week for today
   * from `current.json`, or the live API when the bundle is behind (a menu
   * uploaded after the last deploy). Week pages: the same week, if revised.
   * When the baked week is still right — the usual case — nothing else loads.
   */
  async function loadLatest(): Promise<"updated" | "same"> {
    lastCheck = Date.now();
    const today = viewApi.formatDateKey(viewApi.getISTNow());
    const court = app.dataset.court ?? "";
    let reachedIndex = false;
    let weeks: CurrentWeekEntry[] = [];
    try {
      weeks = forCourt((await fetchCurrentIndex()).normal.weeks, court);
      reachedIndex = true;
    } catch {}

    let target: CurrentWeekEntry | null;
    if (isHome) {
      target = selectEffectiveWeek(weeks, today);
      if (!weeksCoverToday(weeks, today)) {
        try {
          const m = await load();
          const history = await m.fetchLiveHistory();
          const live = selectEffectiveWeek(forCourt(history.weeks, court), today);
          if (live && (!target || live.startDate > target.startDate)) {
            renderNormal(m, await m.fetchWeekMenu(live.startDate, "normal"), "live");
            return "updated";
          }
        } catch {
          if (!reachedIndex) throw new Error("Menu data unreachable");
        }
      }
    } else {
      target = weeks.find((week) => week.startDate === app.dataset.start) ?? null;
      if (!target && !reachedIndex) throw new Error("Menu index unreachable");
    }

    if (!target || target.path === app.dataset.path) {
      if (!hasWeek()) throw new Error("No menu available");
      return "same";
    }
    const m = await load();
    const week = await m.loadStaticWeek(target);
    if (!week) throw new Error("Unusable menu week");
    renderNormal(m, week, target.path);
    return "updated";
  }

  async function showError(message: string) {
    const errorBox = app.querySelector<HTMLElement>("#menu-error");
    if (!errorBox) return;
    try {
      errorBox.innerHTML = (await load()).errorState(message);
    } catch {
      errorBox.textContent = message;
    }
    errorBox.hidden = false;
    app.classList.remove("empty");
  }

  async function checkInBackground() {
    try {
      const result = await loadLatest();
      if (result === "updated" && currentFilter() === "jain") await showJain();
    } catch {
      if (!hasWeek()) await showError("Failed to load menu data");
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
    refreshing = true;
    const label = refreshButton.innerHTML;
    refreshButton.disabled = true;
    refreshButton.setAttribute("aria-busy", "true");
    refreshButton.innerHTML = `${SPINNER_SVG}Refreshing...`;
    userDate = null;
    try {
      // The manifest share cache only exists once the loader chunk is in.
      if (loader) (await load()).invalidateStaticManifestCache();
      await clearMenuDataCaches();
      const result = await loadLatest();
      if (currentFilter() === "jain") await showJain();
      refreshView("always");
      say(result === "updated" ? "Menu data updated" : "Menu is up to date", "ok");
    } catch {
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

  setInterval(() => refreshView("if-changed"), MINUTE_MS);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    refreshView("if-changed");
    if (Date.now() - lastCheck > RECHECK_AFTER_MS) void checkInBackground();
  });

  // --- Start ---------------------------------------------------------------

  if (currentFilter() === "jain") void showJain();
  if (!hasWeek()) {
    void checkInBackground();
  } else {
    // Never in the way of first paint: the baked week is already on screen.
    const idle = () => setTimeout(() => void checkInBackground(), 0);
    if (document.readyState === "complete") idle();
    else window.addEventListener("load", idle, { once: true });
  }
}

const root = document.getElementById("app");
if (root && window.fcMenuView) initMenu(root, window.fcMenuView);
