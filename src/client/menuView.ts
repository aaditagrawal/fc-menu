import {
  findCurrentOrUpcomingMeal,
  formatDateKey,
  getISTNow,
  getMondayDateKeyContainingIST,
  getNextBoundaryDelayMs,
  pickHighlightMealForDay,
} from "../lib/date";
import { MEAL_KEYS, type DayMenu, type MealKey, type WeekMenu } from "../lib/types";

/**
 * The time-aware part of the daily menu, shared by the inline IST boot script
 * (runs synchronously right after the menu markup, before first paint) and the
 * deferred menu module (re-runs it every minute and after any re-render).
 *
 * It reads the week straight from the rendered day panels, so it works the
 * same for the baked HTML and for client re-renders.
 */

export interface ViewState {
  dateKey: string | null;
  highlight: MealKey | null;
}

function isMealKey(value: string | undefined): value is MealKey {
  return MEAL_KEYS.some((key) => key === value);
}

export function dayPanelsOf(app: ParentNode): HTMLElement[] {
  return [...app.querySelectorAll<HTMLElement>(".car[data-date]")];
}

/** Rebuild the timing skeleton of the week (no items needed) from the DOM. */
function readWeek(panels: HTMLElement[]): WeekMenu {
  const menu: WeekMenu["menu"] = {};
  for (const panel of panels) {
    const dateKey = panel.dataset.date;
    if (!dateKey) continue;
    const meals: DayMenu["meals"] = {};
    for (const card of panel.querySelectorAll<HTMLElement>(".ci")) {
      const key = card.dataset.k;
      if (!isMealKey(key)) continue;
      meals[key] = {
        name: key,
        startTime: card.dataset.s ?? "00:00",
        endTime: card.dataset.e ?? "00:00",
        items: [],
      };
    }
    menu[dateKey] = { day: panel.dataset.day ?? "", meals };
  }
  return { foodCourt: "", week: "", menu };
}

/**
 * Select the day (the visitor's pick, else today's current/upcoming meal's
 * day), reveal it, and mark the live / upcoming / focal meal.
 */
export function applyView(app: HTMLElement, now: Date, userDate: string | null): ViewState {
  const panels = dayPanelsOf(app);
  const first = panels[0]?.dataset.date;
  if (!first) return { dateKey: null, highlight: null };

  const week = readWeek(panels);
  const pointer = findCurrentOrUpcomingMeal(week, now);
  let dateKey = first;
  if (userDate && week.menu[userDate]) dateKey = userDate;
  else if (pointer && week.menu[pointer.dateKey]) dateKey = pointer.dateKey;

  const picked = pickHighlightMealForDay(week, dateKey, now);
  for (const panel of panels) {
    const visible = panel.dataset.date === dateKey;
    panel.hidden = !visible;
    if (!visible) continue;
    for (const card of panel.querySelectorAll<HTMLElement>(".ci")) {
      const focal = picked !== null && card.dataset.k === picked.mealKey;
      card.classList.toggle("hl", focal);
      card.classList.toggle("live", focal && picked.isPrimaryUpcoming && picked.isLive);
      card.classList.toggle("up", focal && picked.isPrimaryUpcoming && !picked.isLive);
    }
  }

  const select = app.querySelector("#day-select");
  const label = select?.querySelector(".isel-val");
  if (label) label.textContent = `${week.menu[dateKey]?.day ?? ""} • ${dateKey}`;
  for (const option of select?.querySelectorAll<HTMLElement>("[data-v]") ?? []) {
    option.setAttribute("aria-selected", String(option.dataset.v === dateKey));
  }

  // The home page warns when the newest available week predates this IST
  // Monday; week pages are explicitly historical, so they never do.
  const stale = app.querySelector<HTMLElement>("#stale");
  if (stale && app.dataset.home !== undefined) {
    stale.hidden =
      app.dataset.staleDismissed !== undefined || first >= getMondayDateKeyContainingIST(now);
  }

  return { dateKey, highlight: picked?.mealKey ?? null };
}

/**
 * Center the focal meal in the visible carousel. A focal meal hidden by the
 * dietary filter falls back to the first visible card, as before.
 */
export function centerFocal(app: HTMLElement): void {
  const panel = app.querySelector<HTMLElement>(".car:not([hidden])");
  if (!panel) return;
  let card = panel.querySelector<HTMLElement>(".ci.hl");
  if (!card || card.offsetWidth === 0) {
    card = [...panel.querySelectorAll<HTMLElement>(".ci")].find((el) => el.offsetWidth > 0) ?? null;
  }
  if (!card) return;
  panel.scrollLeft = card.offsetLeft - (panel.clientWidth - card.offsetWidth) / 2;
}

export function nextBoundaryDelayMs(app: HTMLElement, now: Date): number {
  const panels = dayPanelsOf(app);
  return getNextBoundaryDelayMs(panels.length > 0 ? readWeek(panels) : null, now);
}

/**
 * What the inline boot script hands to the deferred menu module, so the
 * date/highlight logic ships once (inline) instead of twice.
 */
export interface MenuViewApi {
  applyView: typeof applyView;
  centerFocal: typeof centerFocal;
  getISTNow: typeof getISTNow;
  formatDateKey: typeof formatDateKey;
  nextBoundaryDelayMs: typeof nextBoundaryDelayMs;
}

declare global {
  interface Window {
    fcMenuView?: MenuViewApi;
  }
}

export function exposeMenuView(): void {
  window.fcMenuView = {
    applyView,
    centerFocal,
    getISTNow,
    formatDateKey,
    nextBoundaryDelayMs,
  };
}
