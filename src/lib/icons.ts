import type { MealKey } from "./types";

/**
 * Inline SVG paths (Lucide, ISC licensed) for the handful of icons the app
 * uses. Shipping the paths directly replaces lucide-react and its runtime.
 */
const PATHS = {
  breakfast:
    '<path d="M10 2v2"/><path d="M14 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/><path d="M6 2v2"/>',
  lunch:
    '<path d="m16 2-2.3 2.3a3 3 0 0 0 0 4.2l1.8 1.8a3 3 0 0 0 4.2 0L22 8"/><path d="M15 15 3.3 3.3a4.2 4.2 0 0 0 0 6l7.3 7.3c.7.7 2 .7 2.8 0L15 15Zm0 0 7 7"/><path d="m2.1 21.8 6.4-6.3"/><path d="m19 5-7 7"/>',
  snacks:
    '<path d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5"/><path d="M8.5 8.5v.01"/><path d="M16 15.5v.01"/><path d="M12 12v.01"/><path d="M11 17v.01"/><path d="M7 14v.01"/>',
  dinner: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2m-7.07-17.07 1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  monitor: '<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8m-4-4v4"/>',
  grid: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
  calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M8 2v4m8-4v4M3 10h18"/>',
  loader: '<path d="M21 12a9 9 0 1 1-6.219-8.56"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  back: '<path d="m12 19-7-7 7-7M19 12H5"/>',
  close: '<path d="M18 6 6 18M6 6l12 12"/>',
  salad:
    '<path d="M7 21h10"/><path d="M12 21a9 9 0 0 0 9-9H3a9 9 0 0 0 9 9Z"/><path d="M11.38 12a2.4 2.4 0 0 1-.4-4.77 2.4 2.4 0 0 1 3.2-2.77 2.4 2.4 0 0 1 3.47-.63 2.4 2.4 0 0 1 3.37 3.37 2.4 2.4 0 0 1-1.1 3.7 2.51 2.51 0 0 1 .03 1.1"/><path d="m13 12 4-4"/><path d="M10.9 7.25A3.99 3.99 0 0 0 4 10c0 .73.2 1.41.54 2"/>',
  calendarClock:
    '<path d="M21 7.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5"/><path d="M16 2v4M8 2v4M3 10h5"/><path d="M17.5 17.5 16 16.3V14"/><circle cx="16" cy="16" r="6"/>',
  wifi: '<path d="M12 20h.01M2 8.82a15 15 0 0 1 20 0M5 12.86a10 10 0 0 1 14 0M8.5 16.43a5 5 0 0 1 7 0"/>',
  wifiOff:
    '<path d="M12 20h.01M8.5 16.43a5 5 0 0 1 7 0M5 12.86a10 10 0 0 1 5.17-2.69M19 12.86a10 10 0 0 0-2-1.52M2 8.82a15 15 0 0 1 4.18-2.64M22 8.82a15 15 0 0 0-11.29-3.76M2 2l20 20"/>',
} as const;

export type IconName = keyof typeof PATHS;

const SVG_ATTRS =
  'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';

/** A standalone inline icon. */
export function icon(name: IconName, className: string, strokeWidth = 2): string {
  return `<svg class="${className}" ${SVG_ATTRS} stroke-width="${strokeWidth}">${PATHS[name]}</svg>`;
}

const MEAL_KEYS_FOR_SPRITE: MealKey[] = ["breakfast", "lunch", "snacks", "dinner"];

/**
 * Meal icons repeat on every card, so menu pages define them once and cards
 * reference them with `<use>` — a few dozen bytes per card instead of ~400.
 */
export function mealIconSprite(): string {
  const symbols = MEAL_KEYS_FOR_SPRITE.map(
    (key) => `<symbol id="i-${key}" viewBox="0 0 24 24">${PATHS[key]}</symbol>`,
  ).join("");
  return `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${symbols}</svg>`;
}

/** A reference to a sprite meal icon. */
export function mealIcon(key: MealKey, className: string, strokeWidth = 2): string {
  return `<svg class="${className}" ${SVG_ATTRS} stroke-width="${strokeWidth}"><use href="#i-${key}"/></svg>`;
}

/** FSSAI-style veg / non-veg indicator: a square border with a dot inside. */
export function foodTypeIcon(type: "veg" | "non-veg"): string {
  const color = type === "veg" ? "#16a34a" : "#dc2626";
  return `<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><rect x="1" y="1" width="10" height="10" rx="1.5" fill="none" stroke="${color}" stroke-width="1.4"/><circle cx="6" cy="6" r="2.64" fill="${color}"/></svg>`;
}

/** The loading spinner, standalone so client bundles need not carry every path. */
export const SPINNER_SVG = `<svg class="spin bi" ${SVG_ATTRS} stroke-width="2"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>`;
