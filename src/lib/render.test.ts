import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { dayPanels, esc, inlineSelect, mealCard } from "./render";
import { fullCompact, fullDesktop } from "./renderFull";
import type { WeekMenu } from "./types";

const week: WeekMenu = {
  foodCourt: "Food Court 2",
  week: "September 21-22, 2026",
  menu: {
    "2026-09-22": {
      day: "Tuesday",
      meals: {
        dinner: {
          name: "Dinner",
          startTime: "19:00",
          endTime: "21:00",
          items: [{ name: "Chicken <Curry>", tags: ["non-veg"] }],
        },
      },
    },
    "2026-09-21": {
      day: "Monday",
      meals: {
        breakfast: { name: "Breakfast", startTime: "07:00", endTime: "09:30", items: [] },
        lunch: {
          name: "Lunch",
          startTime: "12:00",
          endTime: "14:00",
          items: [
            { name: "Rice", tags: [] },
            { name: "Paneer", tags: ["veg-special"] },
            { name: "Fish", tags: ["non-veg", "non-veg-special"] },
            { name: "Kheer", tags: ["other-special"] },
          ],
        },
      },
    },
  },
};

describe("html renderers", () => {
  it("escapes menu text", () => {
    assert.equal(
      esc(`<a href="x">'&'</a>`),
      "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;",
    );
    assert.match(dayPanels(week), /Chicken &lt;Curry&gt;/);
  });

  it("badges items and marks what each dietary filter hides", () => {
    const lunch = week.menu["2026-09-21"].meals.lunch;
    assert.ok(lunch);
    const html = mealCard("lunch", lunch);
    assert.match(html, /<div class="it">Rice<\/div>/);
    assert.match(html, /<div class="it b-g xn">Paneer<\/div>/);
    assert.match(html, /<div class="it b-r xv">Fish<\/div>/);
    assert.match(html, /<div class="it b-b">Kheer<\/div>/);
    assert.match(html, /12:00 – 14:00 IST/);
  });

  it("renders days in date order, drops empty meals, and shows only the selected day", () => {
    const html = dayPanels(week, { dateKey: "2026-09-22", highlight: "dinner", live: true });
    assert.ok(html.indexOf('data-date="2026-09-21"') < html.indexOf('data-date="2026-09-22"'));
    assert.doesNotMatch(html, /data-k="breakfast"/);
    assert.match(html, /data-date="2026-09-21" data-day="Monday" hidden>/);
    assert.match(html, /data-date="2026-09-22" data-day="Tuesday">/);
    // A meal whose every item is non-veg disappears under veg-only.
    assert.match(html, /<div class="ci xv hl live" data-k="dinner"/);
  });

  it("marks the selected option of an inline select", () => {
    const html = inlineSelect(
      "x",
      "Day",
      [
        { value: "a", label: "A" },
        { value: "b", label: "B" },
      ],
      "b",
    );
    assert.match(html, /Day: <span class="isel-val">B<\/span>/);
    assert.match(html, /data-v="b" aria-selected="true"/);
    assert.match(html, /data-v="a" aria-selected="false"/);
  });

  it("gives full-week cells a placeholder for filtered-out and missing meals", () => {
    const desktop = fullDesktop(week);
    assert.match(desktop, /<div class="nomeal ph pv">No meal<\/div>/);
    assert.match(desktop, /<div class="dg-cell"><div class="nomeal">No meal<\/div><\/div>/);
    assert.match(fullCompact(week), /Times vary|07:00|No timing|19:00 - 21:00/);
  });
});
