import { filterMenuItems, type DietaryFilter } from "../../src/lib/filters";
import { itemFlags, mealFlags, placeholderFlags } from "../../src/lib/render";

let mode: DietaryFilter = "all";
let tags: string[] = [];
let plain = false;

export function select(filter: DietaryFilter) {
  mode = filter;
}

export function serve(vegSpecial: boolean, nonVeg: boolean, nonVegSpecial: boolean) {
  tags = [];
  if (vegSpecial) tags.push("veg-special");
  if (nonVeg) tags.push("non-veg");
  if (nonVegSpecial) tags.push("non-veg-special");
}

export function toggleRice() {
  plain = !plain;
}

// Check the daily and full-week CSS flags against the data filter, including
// combinations of tags. A Jain menu is already a separate set of dishes.
export function displayedItemsAgree() {
  const dish = { name: "Special", tags };
  const items = plain ? [dish, { name: "Rice", tags: [] }] : [dish];
  const meal = { name: "Lunch", startTime: "12:00", endTime: "14:00", items };
  const filtered = filterMenuItems(items, mode);
  if (mode === "all" || mode === "jain") return filtered.length === items.length;
  const hidden = mode === "veg-only" ? "xv" : "xn";
  const placeholder = mode === "veg-only" ? "pv" : "pn";
  return (
    itemFlags(dish).includes(hidden) === !filtered.includes(dish) &&
    mealFlags(meal).includes(hidden) === (filtered.length === 0) &&
    placeholderFlags(meal).includes(placeholder) === (filtered.length === 0)
  );
}
