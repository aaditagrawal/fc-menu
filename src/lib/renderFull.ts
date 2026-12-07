import { sortDateKeysAsc } from "./date";
import { mealIcon } from "./icons";
import {
  esc,
  itemFlags,
  mealCard,
  mealFlags,
  MEAL_TITLES,
  placeholderFlags,
  timeRange,
  usableMeals,
} from "./render";
import { MEAL_KEYS, type Meal, type MealKey, type WeekMenu } from "./types";

/**
 * The three full-week layouts. Kept apart from `render.ts` so the daily page
 * never ships them.
 */
/** Mobile "Detailed": one card per day with that day's meal cards. */
export function fullDetailed(week: WeekMenu): string {
  return sortDateKeysAsc(Object.keys(week.menu))
    .map((dateKey) => {
      const day = week.menu[dateKey];
      const cards = usableMeals(day)
        .map(([key, meal]) => mealCard(key, meal, mealFlags(meal)))
        .join("");
      return `<section class="card"><div class="card-h"><h3 class="card-t ds-t"><span>${esc(day.day)}</span><span class="ds-d">${esc(dateKey)}</span></h3></div><div class="card-c"><div class="ds-g">${cards}</div></div></section>`;
    })
    .join("");
}

function compactTimeLabel(week: WeekMenu, dateKeys: string[], key: MealKey): string {
  const ranges = new Set<string>();
  for (const dateKey of dateKeys) {
    const meal = week.menu[dateKey]?.meals[key];
    if (meal && meal.items.length > 0) ranges.add(`${meal.startTime} - ${meal.endTime}`);
  }
  if (ranges.size === 0) return "No timing";
  if (ranges.size === 1) return [...ranges][0] ?? "";
  return "Times vary";
}

/** Mobile "Compact Grid": meals as rows, days as columns, text only. */
export function fullCompact(week: WeekMenu): string {
  const dateKeys = sortDateKeysAsc(Object.keys(week.menu));
  const cols = `72px repeat(${dateKeys.length}, minmax(116px, 1fr))`;
  const head = dateKeys
    .map(
      (dateKey) =>
        `<div class="cg-dh"><p class="cg-dn">${esc(week.menu[dateKey].day.slice(0, 3))}</p><p class="cg-dd">${esc(dateKey.slice(5))}</p></div>`,
    )
    .join("");
  const rows = MEAL_KEYS.map((key) => {
    const cells = dateKeys
      .map((dateKey) => {
        const meal = week.menu[dateKey].meals[key];
        if (!meal || meal.items.length === 0)
          return `<div class="cg-c"><p class="nm">No meal</p></div>`;
        const items = meal.items
          .map((item) => `<p class="cg-it${itemFlags(item)}">${esc(item.name)}</p>`)
          .join("");
        return `<div class="cg-c"><div class="cg-items${mealFlags(meal)}">${items}</div><p class="nm ph${placeholderFlags(meal)}">No meal</p></div>`;
      })
      .join("");
    return `<div class="cg-ml"><div class="cg-mr">${mealIcon(key, "cg-i")}<p class="cg-mn">${MEAL_TITLES[key]}</p></div><p class="cg-mt">${esc(compactTimeLabel(week, dateKeys, key))}</p></div>${cells}`;
  }).join("");
  return `<section class="card cg"><div class="card-h cg-h"><h3 class="card-t cg-t">Compact Week Grid</h3><p class="cg-hint">Meals as rows, days as columns for quick scanning.</p></div><div class="card-c"><div class="cg-scroll scrollbar-hide"><div class="cg-grid" style="grid-template-columns:${cols}"><div class="cg-corner">Meal</div>${head}${rows}</div></div></div></section>`;
}

function gridCard(key: MealKey, meal: Meal): string {
  const items = meal.items
    .map((item) => `<div class="gc-it${itemFlags(item)}">${esc(item.name)}</div>`)
    .join("");
  return `<div class="card gc${mealFlags(meal)}"><div class="card-h gc-h"><h3 class="card-t gc-t"><span class="gc-l">${mealIcon(key, "gc-i")}<span class="fw5">${MEAL_TITLES[key]}</span></span><span class="gc-tm">${esc(timeRange(meal))}</span></h3></div><div class="card-c"><div class="gc-items">${items}</div></div></div>`;
}

/** Desktop: transposed grid with a sticky day header — meals as rows. */
export function fullDesktop(week: WeekMenu): string {
  const dateKeys = sortDateKeysAsc(Object.keys(week.menu));
  const cols = `grid-template-columns:200px repeat(${dateKeys.length}, minmax(280px, 1fr))`;
  const head = dateKeys
    .map(
      (dateKey) =>
        `<div class="dg-dh"><h3>${esc(week.menu[dateKey].day)}</h3><p>${esc(dateKey)}</p></div>`,
    )
    .join("");
  const rows = MEAL_KEYS.map((key) => {
    const cells = dateKeys
      .map((dateKey) => {
        const meal = week.menu[dateKey].meals[key];
        if (!meal || meal.items.length === 0) {
          return `<div class="dg-cell"><div class="nomeal">No meal</div></div>`;
        }
        return `<div class="dg-cell">${gridCard(key, meal)}<div class="nomeal ph${placeholderFlags(meal)}">No meal</div></div>`;
      })
      .join("");
    return `<div class="dg-row" style="${cols}"><div class="dg-mth"><span class="dg-mic">${mealIcon(key, "dg-i")}</span><span class="fw5">${MEAL_TITLES[key]}</span></div>${cells}</div>`;
  }).join("");
  const spacers = dateKeys.map(() => `<div class="snap"></div>`).join("");
  return `<div class="dg-scroll scroll-container"><div class="dg scroll-grid" style="${cols}"><div class="dg-head"><div class="dg-hg" style="${cols}"><div><h3 class="dg-mh">Meals</h3></div>${head}</div></div><div class="dg-sp" style="${cols}"><div></div>${spacers}</div>${rows}</div></div>`;
}
