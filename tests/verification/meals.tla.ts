import { findCurrentOrUpcomingMeal, pickHighlightMealForDay } from "../../src/lib/date";
import type { WeekMenu } from "../../src/lib/types";

const lunch = {
  name: "Lunch",
  startTime: "12:00",
  endTime: "14:00",
  items: [{ name: "Rice", tags: [] }],
};

let minute = 719;
let monday = true;
let tuesday = true;

export function setTime(value: 719 | 720 | 840 | 841) {
  minute = value;
}

export function setMeals(mon: boolean, tue: boolean) {
  monday = mon;
  tuesday = tue;
}

// IST wall-clock fields, as used by menuView.applyView. A rendered day can
// have no cards when the upload has missing, empty or undecodable meals.
export function firstAvailableLunch() {
  const week: WeekMenu = {
    foodCourt: "FC",
    week: "Partial",
    menu: {
      "2026-10-07": { day: "Wednesday", meals: { lunch } },
      "2026-10-05": { day: "Monday", meals: monday ? { lunch } : {} },
      "2026-10-06": { day: "Tuesday", meals: tuesday ? { lunch } : {} },
    },
  };
  const now = new Date("2026-10-05T00:00:00Z");
  now.setUTCMinutes(minute);
  const today = monday && minute <= 840;
  const expected = today ? "2026-10-05" : tuesday ? "2026-10-06" : "2026-10-07";
  const pointer = findCurrentOrUpcomingMeal(week, now);
  const highlight = pickHighlightMealForDay(week, expected, now);
  const live = today && minute >= 720;
  return (
    pointer?.dateKey === expected &&
    pointer.mealKey === "lunch" &&
    pointer.isOngoing === live &&
    highlight?.mealKey === "lunch" &&
    highlight.isLive === live &&
    highlight.isPrimaryUpcoming === today
  );
}
