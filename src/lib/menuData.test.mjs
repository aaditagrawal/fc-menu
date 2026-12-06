import { test } from "node:test";
import assert from "node:assert/strict";
import { fetchWeekMenu, fetchWeekMenuWithSource } from "./menuData.ts";
import { EmptyWeekError } from "./menuWeek.ts";
import { invalidateStaticManifestCache } from "./staticMenuBundle.ts";

test("a new live Jain upload is discovered when the baked manifest has no matching week", async () => {
  const originalFetch = globalThis.fetch;
  const current = { startDate: "2026-10-05", endDate: "2026-10-11" };
  const live = {
    foodCourt: "Test Jain",
    week: "Current week",
    menu: {
      "2026-10-05": {
        day: "Monday",
        meals: { lunch: { name: "Lunch", startTime: "11:30", endTime: "14:00", items: ["Rice"] } },
      },
    },
  };
  let consultedLive = false;
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url === "/data/menu-bundle/current.json") {
      return Response.json({
        normal: { weeks: [current] },
        jain: { weeks: [{ startDate: "2026-09-28", endDate: "2026-10-04" }] },
      });
    }
    if (url === "/data/menu-bundle/manifest.json")
      return Response.json({
        normal: { weeks: [current] },
        jain: { weeks: [{ startDate: "2026-09-28", endDate: "2026-10-04" }] },
      });
    if (url.includes("/api/jain-menu?weekStart=2026-10-05")) {
      consultedLive = true;
      return Response.json(live);
    }
    throw new Error(`Unexpected request: ${url}`);
  };
  invalidateStaticManifestCache();
  try {
    const result = await fetchWeekMenu("2026-10-05", "jain");
    assert.ok(consultedLive);
    assert.equal(result.foodCourt, "Test Jain");
    assert.equal(result.menu["2026-10-05"].meals.lunch.items[0].name, "Rice");
  } finally {
    globalThis.fetch = originalFetch;
    invalidateStaticManifestCache();
  }
});

test("preferLive bypasses a partial static week and fetches directly from /api/menu", async () => {
  const originalFetch = globalThis.fetch;
  const live = {
    foodCourt: "Food Court 2",
    week: "Mon-Sun",
    menu: {
      "2026-10-05": {
        day: "Monday",
        meals: { lunch: { name: "Lunch", startTime: "11:30", endTime: "14:00", items: ["Rice"] } },
      },
      "2026-10-11": {
        day: "Sunday",
        meals: { lunch: { name: "Lunch", startTime: "11:30", endTime: "14:00", items: ["Dal"] } },
      },
    },
  };
  const requested = [];
  globalThis.fetch = async (input) => {
    const url = String(input);
    requested.push(url);
    if (url.includes("/api/menu?weekStart=2026-10-05")) return Response.json(live);
    throw new Error(`Unexpected request: ${url}`);
  };
  try {
    const { week, sourcePath } = await fetchWeekMenuWithSource("2026-10-05", "normal", {
      preferLive: true,
    });
    assert.equal(sourcePath, "live");
    assert.ok(week.menu["2026-10-11"]);
    assert.equal(requested.length, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("a Jain week withdrawn from current.json is not resurrected from an older manifest", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url === "/data/menu-bundle/current.json") {
      return Response.json({
        normal: { weeks: [{ startDate: "2026-10-05", endDate: "2026-10-11", path: "/n.json" }] },
        jain: { weeks: [] },
      });
    }
    if (url === "/data/menu-bundle/manifest.json") {
      throw new Error("Should not fall back to stale manifest when current.json covers startDate");
    }
    if (url.includes("/api/jain-menu?weekStart=2026-10-05")) {
      return new Response("Not found", { status: 404 });
    }
    throw new Error(`Unexpected request: ${url}`);
  };
  invalidateStaticManifestCache();
  try {
    await assert.rejects(() => fetchWeekMenu("2026-10-05", "jain"), EmptyWeekError);
  } finally {
    globalThis.fetch = originalFetch;
    invalidateStaticManifestCache();
  }
});
