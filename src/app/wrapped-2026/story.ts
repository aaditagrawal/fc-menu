import summary from "@/data/wrapped-story-2026.json";
import type { CalendarDay, WrappedExtras, WrappedFun } from "./types";

/** Bit flags on each calendar day, written by scripts/build-wrapped-2026.mjs. */
export const CAL = {
  served: 1,
  biryani: 2,
  iceCream: 4,
  jalebi: 8,
  nonVegDinner: 16,
  pulav: 32,
  pulao: 64,
  boost: 128,
  fish: 256,
  masalaDosa: 512,
  maltBreakfast: 1024,
  cerealBreakfast: 2048,
  jamun: 4096,
} as const;

export interface RotiShade {
  label: string;
  hex: string;
  count: number;
}

export interface NamedTally {
  name: string;
  count: number;
}

export interface Story {
  meals: number;
  dishes: number;
  weeks: number;
  days: number;
  gapDays: number;
  mvp: NamedTally;
  shades: RotiShade[];
  droughtDays: number;
  droughtFromIndex: number;
  droughtToIndex: number;
  biryaniIndexes: number[];
  saturdayTotal: number;
  saturdayVeg: number;
  iceCreamDays: number;
  jalebiDays: number;
  malts: NamedTally[];
  pulav: number;
  pulao: number;
  feastCount: number;
  feastIndex: number;
  calendar: CalendarDay[];
  /** Index of the first day with a menu; earlier days only pad the first week. */
  firstIndex: number;
  monthStarts: Map<number, string>;
  extras: WrappedExtras;
  fun: WrappedFun;
  rituals: Ritual[];
  fruits: NamedTally[];
  typos: string[];
  feastItems: string[];
  sundays: number;
}

/** The dish a weekday is known for: `count` of its `total` appearances fell on that day. */
export interface Ritual {
  day: string;
  dish: string;
  count: number;
  total: number;
}

export const STORY: Story = {
  ...summary,
  monthStarts: new Map(
    Object.entries(summary.monthStarts).map(([week, month]) => [Number(week), month]),
  ),
};
