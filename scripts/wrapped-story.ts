import type { Story, Ritual } from "../src/features/wrapped-2026/story";
import type { Wrapped2026Data } from "../src/features/wrapped-2026/types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function dayIndex(start: string, date: string): number {
  return Math.round(
    (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000,
  );
}

const RITUAL_PICKS: ReadonlyArray<readonly [string, RegExp, string]> = [
  ["Monday", /watermelon/i, "Egg or watermelon"],
  ["Tuesday", /ice cream/i, "Ice cream"],
  ["Wednesday", /poori/i, "Poori"],
  ["Friday", /chinese/i, "Indo-Chinese"],
  ["Saturday", /medu vada/i, "Medu vada"],
  ["Sunday", /masala dosa/i, "Masala dosa"],
];

function buildRituals(data: Wrapped2026Data): Ritual[] {
  return RITUAL_PICKS.flatMap(([day, pattern, dish]) => {
    const signature = data.weekdays
      .find((weekday) => weekday.day === day)
      ?.signatures.find((entry) => pattern.test(entry.name));
    if (day === "Sunday") {
      return [{ day, dish, count: data.extras.dosa.sundays, total: data.extras.dosa.days }];
    }
    return signature ? [{ day, dish, count: signature.count, total: signature.total }] : [];
  });
}

export function buildStory(
  data: Wrapped2026Data,
): Omit<Story, "monthStarts"> & { monthStarts: Record<string, string> } {
  const { meta, calendar } = data;
  const start = calendar.start;
  const mvpDish = data.dishIndex.reduce((best, dish) => (dish.c > best.c ? dish : best));
  const saturday = data.weekdays.find((day) => day.day === "Saturday");
  const pulavWar = data.spellingWars.find((war) => war.id === "pulav");
  const tally = (label: string) =>
    pulavWar?.contenders.find((contender) => contender.label === label)?.count ?? 0;

  const monthStarts = new Map<number, string>();
  const startMs = Date.parse(`${start}T00:00:00Z`);
  calendar.days.forEach((_, index) => {
    const date = new Date(startMs + index * 86_400_000);
    if (date.getUTCDate() === 1) {
      monthStarts.set(Math.floor(index / 7), MONTHS[date.getUTCMonth()] ?? "");
    }
  });

  return {
    meals: meta.totalMeals,
    dishes: meta.totalDishSlots,
    weeks: meta.normalWeeks,
    days: meta.normalDays,
    gapDays: meta.summerGap.missingDays,
    mvp: { name: mvpDish.n, count: mvpDish.c },
    shades: data.rotiPalette.map((roti) => ({
      label: roti.label,
      hex: roti.swatchHex,
      count: roti.count,
    })),
    droughtDays: data.biryaniChronicle.longestDroughtDays,
    droughtFromIndex: dayIndex(start, data.biryaniChronicle.longestDroughtFrom),
    droughtToIndex: dayIndex(start, data.biryaniChronicle.longestDroughtTo),
    biryaniIndexes: data.biryaniChronicle.sightings.map((sighting) =>
      dayIndex(start, sighting.date),
    ),
    saturdayTotal: saturday?.totalDays ?? 0,
    saturdayVeg: (saturday?.totalDays ?? 0) - (saturday?.nonVegCounts.dinner ?? 0),
    iceCreamDays: meta.iceCreamDays,
    jalebiDays: meta.jalebiDays,
    malts: data.multiverse.drinks
      .filter((drink) => drink.kind === "Malt")
      .slice(0, 3)
      .map((drink) => ({ name: drink.name.replace(/^Hot /, ""), count: drink.count })),
    pulav: tally("Pulav"),
    pulao: tally("Pulao"),
    feastCount: data.biggestMeal.itemCount,
    feastIndex: dayIndex(start, data.biggestMeal.date),
    calendar: calendar.days,
    firstIndex: Math.max(0, dayIndex(start, meta.firstDate)),
    monthStarts: Object.fromEntries(monthStarts),
    extras: data.extras,
    fun: data.fun,
    rituals: buildRituals(data),
    fruits: data.multiverse.eggFruitBarter
      .filter((entry) => !/fruit/i.test(entry.fruit))
      .map((entry) => ({ name: entry.fruit, count: entry.count })),
    typos: data.typoExhibits.map((exhibit) => exhibit.exactText),
    feastItems: data.biggestMeal.items,
    sundays: data.weekdays.find((day) => day.day === "Sunday")?.totalDays ?? 0,
  };
}
