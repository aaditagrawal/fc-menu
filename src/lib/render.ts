import { sortDateKeysAsc } from "./date";
import { getSpecialType, isNonVeg } from "./filters";
import { mealIcon } from "./icons";
import {
  MEAL_KEYS,
  type DayMenu,
  type Meal,
  type MealKey,
  type MenuItem,
  type WeekMenu,
} from "./types";

/**
 * HTML-string renderers shared by the static build (Astro pages bake their
 * output into the HTML) and the browser (re-rendering a newer week, a Jain
 * week, or a week the build did not pre-render). One renderer means the
 * baked page and a client re-render can never drift apart.
 *
 * Dietary filtering is CSS-driven: items and meals carry `xv` (hidden when
 * vegetarian-only) and `xn` (hidden when non-veg-only) classes, and the root
 * `data-filter` attribute decides what shows. Switching filters is therefore
 * an attribute write, not a re-render.
 */

const ESCAPES = new Map([
  ["&", "&amp;"],
  ["<", "&lt;"],
  [">", "&gt;"],
  ['"', "&quot;"],
  ["'", "&#39;"],
]);

export function esc(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ESCAPES.get(char) ?? char);
}

export const MEAL_TITLES = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  snacks: "Snacks",
  dinner: "Dinner",
} satisfies Record<MealKey, string>;

export function weekIdOf(week: WeekMenu): string {
  const keys = sortDateKeysAsc(Object.keys(week.menu));
  return `${keys[0] ?? ""}_to_${keys[keys.length - 1] ?? ""}`;
}

export function timeRange(meal: Meal): string {
  return `${meal.startTime} – ${meal.endTime} IST`;
}

/** Meals worth rendering, in serving order. An empty meal is never shown. */
export function usableMeals(day: DayMenu | undefined): Array<[MealKey, Meal]> {
  const meals: Array<[MealKey, Meal]> = [];
  for (const key of MEAL_KEYS) {
    const meal = day?.meals[key];
    if (meal && meal.items.length > 0) meals.push([key, meal]);
  }
  return meals;
}

function hiddenWhenVeg(item: MenuItem): boolean {
  return item.tags.includes("non-veg") || item.tags.includes("non-veg-special");
}

function hiddenWhenNonVeg(item: MenuItem): boolean {
  return item.tags.includes("veg-special");
}

export function itemFlags(item: MenuItem): string {
  return `${hiddenWhenVeg(item) ? " xv" : ""}${hiddenWhenNonVeg(item) ? " xn" : ""}`;
}

/** A meal disappears under a filter only when every one of its items does. */
export function mealFlags(meal: Meal): string {
  return `${meal.items.every(hiddenWhenVeg) ? " xv" : ""}${meal.items.every(hiddenWhenNonVeg) ? " xn" : ""}`;
}

/** "No meal" placeholders that appear exactly when a filter hides the meal. */
export function placeholderFlags(meal: Meal): string {
  return `${meal.items.every(hiddenWhenVeg) ? " pv" : ""}${meal.items.every(hiddenWhenNonVeg) ? " pn" : ""}`;
}

function badgeClass(item: MenuItem): string {
  const special = getSpecialType(item);
  if (special === "non-veg" || (isNonVeg(item) && !special)) return " b-r";
  if (special === "veg") return " b-g";
  if (special === "other") return " b-b";
  return "";
}

export function mealCard(key: MealKey, meal: Meal, extraClass = ""): string {
  const items = meal.items
    .map((item) => `<div class="it${badgeClass(item)}${itemFlags(item)}">${esc(item.name)}</div>`)
    .join("");
  return `<article class="mc${extraClass}"><div class="mc-h"><span class="mc-ic">${mealIcon(key, "mc-i", 1.75)}</span><div class="mc-t"><h3>${MEAL_TITLES[key]}</h3><p class="tnum">${esc(timeRange(meal))}</p></div></div><div class="mc-g">${items}</div></article>`;
}

export interface DaySelection {
  dateKey: string;
  highlight?: MealKey | null;
  live?: boolean;
  upcoming?: boolean;
}

/**
 * Every day of the week as its own carousel. Only the selected day is
 * visible; the IST boot script re-selects against the visitor's clock before
 * first paint, so the baked selection is just a sensible default.
 */
export function dayPanels(week: WeekMenu, selection?: DaySelection | null): string {
  return sortDateKeysAsc(Object.keys(week.menu))
    .map((dateKey) => {
      const day = week.menu[dateKey];
      const visible = selection?.dateKey === dateKey;
      const cards = usableMeals(day)
        .map(([key, meal]) => {
          let state = "";
          if (visible && selection?.highlight === key) {
            state = selection.live ? " hl live" : selection.upcoming ? " hl up" : " hl";
          }
          return `<div class="ci${mealFlags(meal)}${state}" data-k="${key}" data-s="${esc(meal.startTime)}" data-e="${esc(meal.endTime)}">${mealCard(key, meal)}</div>`;
        })
        .join("");
      return `<div class="car" tabindex="0" role="group" aria-label="${esc(day.day)} meals" data-date="${esc(dateKey)}" data-day="${esc(day.day)}"${visible ? "" : " hidden"}>${cards}</div>`;
    })
    .join("");
}

export interface SelectOption {
  value: string;
  label: string;
}

function selectOptions(options: SelectOption[], selected: string): string {
  return options
    .map(
      (option) =>
        `<button type="button" role="option" class="isel-opt" data-v="${esc(option.value)}" aria-selected="${option.value === selected}">${esc(option.label)}</button>`,
    )
    .join("");
}

export function dayOptions(week: WeekMenu): SelectOption[] {
  return sortDateKeysAsc(Object.keys(week.menu)).map((dateKey) => ({
    value: dateKey,
    label: `${week.menu[dateKey].day} • ${dateKey}`,
  }));
}

export function dayOptionsHtml(week: WeekMenu, selected: string): string {
  return selectOptions(dayOptions(week), selected);
}

/** The dotted-underline inline dropdown (click-outside close, keyboard nav). */
export function inlineSelect(
  id: string,
  label: string,
  options: SelectOption[],
  selected: string,
): string {
  const current = options.find((option) => option.value === selected)?.label ?? selected;
  return `<div class="isel" id="${id}"><button type="button" class="isel-btn" aria-haspopup="listbox" aria-expanded="false">${esc(label)}: <span class="isel-val">${esc(current)}</span></button><div class="isel-menu" role="listbox" aria-label="${esc(label)}" hidden>${selectOptions(options, selected)}</div></div>`;
}

export function resetButton(extraClass = ""): string {
  return `<button type="button" class="btn btn-g reset${extraClass}" data-reset title="Clear all saved app data and reload">Reset App Data</button>`;
}

export const DEFAULT_ERROR_HINT =
  "If trying again doesn't help, Reset App Data clears this site's saved data and reloads from scratch.";

export const UNPUBLISHED_HINT =
  "It usually goes up at the start of the week. If you think it should be here, Reset App Data clears this site's saved data and reloads from scratch.";

export function errorState(message: string, hint = DEFAULT_ERROR_HINT): string {
  return `<div class="err"><div class="err-m">${esc(message)}</div><p class="err-h">${esc(hint)}</p><div class="err-a"><button type="button" class="btn btn-o" data-act="retry">Try Again</button>${resetButton()}</div></div>`;
}
