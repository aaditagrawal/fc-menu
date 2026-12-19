import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate as settle } from "node:timers/promises";
import { runInNewContext } from "node:vm";
import { buildSync } from "esbuild";

// Run the real client (including its lazy loader) with controlled network
// completions. No wall-clock delays, remote API or browser storage.
const script = buildSync({
  entryPoints: ["src/client/menu.ts"],
  bundle: true,
  write: false,
  define: { "import.meta.env.PUBLIC_MENU_API_URL": '"https://menu.example"' },
}).outputFiles[0].text;

const today = "2026-10-08";
const current = { startDate: "2026-10-05", endDate: "2026-10-11", path: "/current" };
const partial = { ...current, endDate: "2026-10-06", path: "/partial" };
const past = { startDate: "2026-09-28", endDate: "2026-10-04", path: "/past" };
const future = { startDate: "2026-10-12", endDate: "2026-10-18", path: "/future" };
const later = { startDate: "2026-10-19", endDate: "2026-10-25", path: "/later" };
type Week = typeof current;

function index(weeks: Week[], jain: Week[] = []) {
  return Response.json({ normal: { weeks }, jain: { weeks: jain } });
}

function menu(week: Week, name: string) {
  const lunch = { name: "Lunch", startTime: "12:00", endTime: "14:00", items: [name] };
  const days = new Map();
  for (const date of [week.startDate, today, week.endDate]) {
    if (date >= week.startDate && date <= week.endDate) {
      days.set(date, { day: date, meals: { lunch } });
    }
  }
  return Response.json({
    foodCourt: "FC",
    week: name,
    menu: Object.fromEntries(days),
  });
}

class Control {
  constructor(readonly dataset: { f?: string; act?: string }) {}
  closest(selector: string) {
    return selector.includes(this.dataset.f ? "data-f" : "data-act") ? this : null;
  }
}

function openMenu(baked: Week, fetch: (url: string) => Response | Promise<Response>) {
  const dataset = { home: "", start: baked.startDate, path: baked.path, court: "FC" };
  const days = {
    innerHTML: "baked",
    querySelector: () => ({}),
    querySelectorAll: () => [{ dataset: { date: baked.endDate } }],
    addEventListener() {},
  };
  const refresh = {
    innerHTML: "Refresh",
    disabled: false,
    setAttribute() {},
    removeAttribute() {},
  };
  const elements = new Map<string, object>([
    ["#days", days],
    ["#day-select .isel-menu", {}],
    ["#refresh", refresh],
  ]);
  const clicks: ((event: { target: Control }) => void)[] = [];
  let now = 0;
  let visible = () => {};
  const app = {
    dataset,
    classList: { remove() {} },
    querySelector: (selector: string) => elements.get(selector),
    querySelectorAll: () => [],
    addEventListener: (event: string, handler: (typeof clicks)[number]) => {
      if (event === "click") clicks.push(handler);
    },
  };
  runInNewContext(script, {
    fetch,
    AbortSignal,
    Element: Control,
    Date: { now: () => now },
    navigator: { onLine: true },
    document: {
      readyState: "complete",
      visibilityState: "visible",
      getElementById: () => app,
      documentElement: { dataset: { filter: "all" }, classList: { add() {}, remove() {} } },
      addEventListener: (event: string, handler: () => void) => {
        if (event === "visibilitychange") visible = handler;
      },
    },
    window: {
      addEventListener() {},
      fcMenuView: {
        applyView: () => ({ dateKey: today, highlight: "lunch" }),
        getISTNow: () => new Date(`${today}T12:00:00Z`),
        formatDateKey: () => today,
        nextBoundaryDelayMs: () => 60_000,
        centerFocal() {},
      },
    },
    clearTimeout() {},
    setTimeout: (fn: () => void, delay: number) => {
      if (delay === 0) fn();
    },
  });
  return {
    dataset,
    days,
    refresh,
    click(control: Control) {
      clicks.forEach((handler) => handler({ target: control }));
    },
    resume() {
      now += 11 * 60_000;
      visible();
    },
  };
}

test("a slow background download cannot overwrite a successful manual refresh", async () => {
  const slow = Promise.withResolvers<Response>();
  const requested: string[] = [];
  const app = openMenu(current, (url) => {
    requested.push(url);
    if (url.includes("current.json")) {
      return index([{ ...current, path: url.includes("_refresh") ? "/new" : "/old" }]);
    }
    if (url === "/old") return slow.promise;
    return menu(current, "New");
  });
  await settle();
  assert.ok(requested.includes("/old"));
  app.click(new Control({ act: "refresh" }));
  await settle();
  assert.equal(app.refresh.disabled, false);
  assert.equal(app.dataset.path, "/new");
  slow.resolve(menu(current, "Old"));
  await settle();
  assert.equal(app.dataset.path, "/new");
  assert.match(app.days.innerHTML, /New/);
});

test("a future-only index cannot displace the manifest's most recent past week", async () => {
  const app = openMenu(past, (url) => {
    if (url.includes("current.json")) return index([future]);
    if (url.includes("manifest.json")) return index([past, future]);
    if (url.includes("/api/history")) return new Response(null, { status: 503 });
    return menu(future, "Next week");
  });
  await settle();
  assert.equal(app.dataset.path, past.path);
});

// Same cross-product as fallback.tla.ts, through the actual async controller.
const priority = [current, partial, past, future, later];
for (const target of [past, partial, future]) {
  test(`live history follows effective-week order against ${target.path}`, async () => {
    for (const live of priority) {
      const app = openMenu(target, (url) => {
        if (url.includes(".json")) return index([target]);
        if (url.includes("/api/history")) return Response.json({ weeks: [live] });
        return menu(live, "Live");
      });
      await settle();
      const preferLive = priority.indexOf(live) < priority.indexOf(target);
      assert.equal(app.dataset.path, preferLive ? "live" : target.path, live.path);
      assert.equal(app.dataset.start, preferLive ? live.startDate : target.startDate);
    }
  });
}

function expandedMenu() {
  let lookups = 0;
  const app = openMenu(partial, (url) => {
    if (url.includes(".json")) return index([partial], [{ ...partial, path: "/jain" }]);
    if (url.includes("/api/history")) {
      lookups += 1;
      return lookups === 1
        ? Response.json({ weeks: [current] })
        : new Response(null, { status: 503 });
    }
    if (url.includes("/api/jain-menu")) return menu(current, "Jain live");
    if (url.includes("/api/menu")) return menu(current, "Normal live");
    return menu(partial, "Partial");
  });
  return { app, lookups: () => lookups };
}

test("a history outage on resume keeps an expanded live week", async () => {
  const { app, lookups } = expandedMenu();
  await settle();
  assert.match(app.days.innerHTML, /Normal live/);
  app.resume();
  await settle();
  assert.equal(lookups(), 2);
  assert.match(app.days.innerHTML, /Normal live/);
});

test("enabling Jain after live expansion skips the partial static file", async () => {
  const { app } = expandedMenu();
  await settle();
  assert.match(app.days.innerHTML, /Normal live/);
  app.click(new Control({ f: "jain" }));
  await settle();
  assert.match(app.days.innerHTML, /Jain live/);
  app.click(new Control({ f: "jain" }));
  assert.match(app.days.innerHTML, /Normal live/);
});

test("a covering upload replaces a live expansion only once it catches up", async () => {
  let bundled = partial;
  const app = openMenu(partial, (url) => {
    if (url.includes(".json")) return index([bundled]);
    if (url.includes("/api/history")) return Response.json({ weeks: [current] });
    if (url.includes("/api/menu")) return menu(current, "Expanded");
    return menu(bundled, "Bundled");
  });
  await settle();
  assert.equal(app.dataset.path, "live");
  bundled = { ...current, endDate: "2026-10-09", path: "/friday" };
  app.resume();
  await settle();
  assert.equal(app.dataset.path, "live");
  bundled = current;
  app.resume();
  await settle();
  assert.equal(app.dataset.path, current.path);
  assert.match(app.days.innerHTML, /Bundled/);
});

test("manual refresh accepts a corrected live week ending a day earlier", async () => {
  let published = current;
  const app = openMenu(partial, (url) => {
    if (url.includes(".json")) return index([partial]);
    if (url.includes("/api/history")) return Response.json({ weeks: [published] });
    return menu(published, published === current ? "Original" : "Corrected");
  });
  await settle();
  assert.match(app.days.innerHTML, /Original/);
  published = { ...current, endDate: "2026-10-10" };
  app.click(new Control({ act: "refresh" }));
  await settle();
  assert.match(app.days.innerHTML, /Corrected/);
  assert.doesNotMatch(app.days.innerHTML, /2026-10-11/);
});

test("choosing a longer manifest week cannot restore a withdrawn Jain file", async () => {
  const longer = { ...partial, endDate: "2026-10-07", path: "/wednesday" };
  const requested: string[] = [];
  const app = openMenu(partial, (url) => {
    requested.push(url);
    if (url.includes("current.json")) return index([partial]);
    if (url.includes("manifest.json")) return index([longer], [{ ...longer, path: "/withdrawn" }]);
    if (url.includes("/api/history")) return new Response(null, { status: 503 });
    if (url.includes("/api/jain-menu")) return new Response(null, { status: 404 });
    return menu(longer, url === "/withdrawn" ? "Withdrawn" : "Regular");
  });
  app.click(new Control({ f: "jain" }));
  await settle();
  assert.equal(app.dataset.path, longer.path);
  assert.ok(!requested.includes("/withdrawn"));
  assert.match(app.days.innerHTML, /Regular/);
});

for (const status of [503, 404]) {
  test(`live Jain ${status} ${status === 503 ? "allows" : "prevents"} a bundled fallback`, async () => {
    const requested: string[] = [];
    const app = openMenu(partial, (url) => {
      requested.push(url);
      if (url.includes(".json")) return index([partial], [{ ...current, path: "/jain" }]);
      if (url.includes("/api/history")) return Response.json({ weeks: [current] });
      if (url.includes("/api/jain-menu")) return new Response(null, { status });
      return menu(current, url === "/jain" ? "Bundled Jain" : "Live regular");
    });
    await settle();
    app.click(new Control({ f: "jain" }));
    await settle();
    assert.equal(requested.filter((url) => url.includes("/api/jain-menu")).length, 1);
    assert.equal(requested.includes("/jain"), status === 503);
    assert.match(app.days.innerHTML, status === 503 ? /Bundled Jain/ : /Live regular/);
  });
}
