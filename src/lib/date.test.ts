import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  findCurrentOrUpcomingMeal,
  formatDateKey,
  getISTNow,
  getMondayDateKeyContainingIST,
  getNextBoundaryDelayMs,
  getTimeOfDayMinutes,
} from "./date";
import type { WeekMenu } from "./types";

describe("IST date math", () => {
  it("converts UTC instants to exact +05:30 IST even across host DST transitions", () => {
    // 2026-03-08 is US DST spring-forward day (02:00 EST -> 03:00 EDT).
    // 02:00 UTC must always be 07:30 IST regardless of process TZ.
    const ist = getISTNow(new Date("2026-03-08T02:00:00Z"));
    assert.equal(formatDateKey(ist), "2026-03-08");
    assert.equal(getTimeOfDayMinutes(ist), 7 * 60 + 30);
    assert.equal(getMondayDateKeyContainingIST(ist), "2026-03-02");
  });

  it("handles IST date rollover after 18:30 UTC", () => {
    const beforeMidnight = getISTNow(new Date("2026-03-08T18:29:00Z"));
    assert.equal(formatDateKey(beforeMidnight), "2026-03-08");
    assert.equal(getTimeOfDayMinutes(beforeMidnight), 23 * 60 + 59);

    const afterMidnight = getISTNow(new Date("2026-03-08T18:30:00Z"));
    assert.equal(formatDateKey(afterMidnight), "2026-03-09");
    assert.equal(getTimeOfDayMinutes(afterMidnight), 0);
    assert.equal(getMondayDateKeyContainingIST(afterMidnight), "2026-03-09");
  });

  it("skips empty days before the next meal and when wrapping a past week", () => {
    const week: WeekMenu = {
      foodCourt: "Food Court 2",
      week: "Partial week",
      menu: {
        "2026-10-07": {
          day: "Wednesday",
          meals: {
            lunch: {
              name: "Lunch",
              startTime: "12:00",
              endTime: "14:00",
              items: [{ name: "Rice", tags: [] }],
            },
          },
        },
        "2026-10-05": { day: "Monday", meals: {} },
        "2026-10-06": { day: "Tuesday", meals: {} },
      },
    };
    for (const date of ["2026-10-05", "2026-10-08"]) {
      assert.deepEqual(findCurrentOrUpcomingMeal(week, new Date(`${date}T11:59:00Z`)), {
        dateKey: "2026-10-07",
        mealKey: "lunch",
        isOngoing: false,
      });
    }
    week.menu["2026-10-07"].meals = {};
    assert.equal(findCurrentOrUpcomingMeal(week, new Date("2026-10-05T11:59:00Z")), null);
  });

  it("aligns the next timer wake-up to the upcoming meal boundary or IST midnight", () => {
    const week: WeekMenu = {
      foodCourt: "Food Court 2",
      week: "Test",
      menu: {
        "2026-03-08": {
          day: "Sunday",
          meals: {
            breakfast: { name: "Breakfast", startTime: "08:00", endTime: "09:00", items: [] },
            dinner: { name: "Dinner", startTime: "19:30", endTime: "21:30", items: [] },
          },
        },
      },
    };
    // 07:59:00 IST -> 1 minute until breakfast start (08:00)
    const beforeBreakfast = getISTNow(new Date("2026-03-08T02:29:00Z"));
    assert.equal(getNextBoundaryDelayMs(week, beforeBreakfast), 60_250);

    // 08:59:00 IST -> 2 minutes until breakfast ends (09:01, since endTime 09:00 is inclusive)
    const nearEnd = getISTNow(new Date("2026-03-08T03:29:00Z"));
    assert.equal(getNextBoundaryDelayMs(week, nearEnd), 2 * 60_000 + 250);

    // 23:55:00 IST -> 5 minutes until IST midnight
    const beforeMidnight = getISTNow(new Date("2026-03-08T18:25:00Z"));
    assert.equal(getNextBoundaryDelayMs(week, beforeMidnight), 5 * 60_000 + 250);
  });
});
