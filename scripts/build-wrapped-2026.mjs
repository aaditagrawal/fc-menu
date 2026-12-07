import { readFile, writeFile } from "node:fs/promises";
import { buildStory } from "./wrapped-story.ts";
import path from "node:path";
import { pathToFileURL } from "node:url";

const BUNDLE_DIR = path.join(process.cwd(), "public", "data", "menu-bundle");
const OUT_PATH = path.join(process.cwd(), "src", "features", "wrapped-2026", "data.json");

const DAY_ORDER = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const MALT_RX = /boost|bournvita|horlicks|badam|hot\s*chocolate/i;

// Places name-dropped by dish names. Built by reading every name; Italy (implied
// by pasta), Mughlai and Tehri are deliberately left out.
const PLACES = [
  ["Kolhapur", /kh?olh?apuri/i],
  ["Chettinad", /chettinad/i],
  ["Amritsar", /amritsari/i],
  ["Punjab", /punjabi/i],
  ["Peshawar", /peshawari/i],
  ["Hyderabad", /hyde?ra?badi/i],
  ["Kashmir", /kashmiri/i],
  ["Kerala", /kea?ra?la|kerela/i],
  ["Malabar", /mala?bar/i],
  ["Mangalore", /mangalore/i],
  ["Udupi", /udupi/i],
  ["Andhra", /andh?ra/i],
  ["Guntur", /guntur/i],
  ["Goa", /\bgoan\b/i],
  ["Malvan", /mal[vw]ani/i],
  ["Maharashtra", /maharash?trian|maratha/i],
  ["Mumbai", /mumbai|bombay/i],
  ["Gujarat", /guja?rath?i/i],
  ["Rajasthan", /rajasthani/i],
  ["Jaipur", /jaipuri/i],
  ["Lucknow", /lucknowi/i],
  ["Banaras", /banarasi/i],
  ["Bengal", /bengali/i],
  ["Bihar", /bihari/i],
  ["Jharkhand", /jharkhand/i],
  ["Odisha", /odia/i],
  ["Delhi", /delhi/i],
  ["Sindh", /sindhi/i],
  ["Mysore", /mysore/i],
  ["Madras", /madras/i],
  ["Kanchipuram", /kanchipuram/i],
  ["Ambur", /ambur/i],
  ["Karnataka", /karnataka/i],
  ["Afghanistan", /afghani/i],
  ["Lahore", /lahor[ei]/i],
  ["Karachi", /karachi/i],
  ["Nepal", /nepali/i],
  ["China", /chine+se|chienese/i],
  ["Sichuan", /schezwan/i],
  ["Shanghai", /shanghai/i],
  ["Manchuria", /manchurian/i],
  ["Mexico", /mexican/i],
  ["Greece", /greek/i],
  ["Germany", /german/i],
  ["Romania", /romanian/i],
  ["America", /american/i],
  ["Hawaii", /hawai/i],
  ["France", /french/i],
  ["Switzerland", /swiss/i],
  ["Patiala", /patiyala|patiala/i],
  ["Rawalpindi", /pindi/i],
  ["Bukhara", /bh?uk?h?ara/i],
  ["Mattu", /mattu/i],
  ["Kabul", /kabuli/i],
  ["The Himalayas", /pahadi/i],
  ["Koliwada", /koliwada/i],
];

const SUPPLEMENT_PATH = path.join(process.cwd(), "scripts", "data", "wrapped-2026-january.json");

const MONTH_LABELS = {
  "2026-01": "Jan",
  "2026-02": "Feb",
  "2026-03": "Mar",
  "2026-04": "Apr",
  "2026-05": "May",
  "2026-06": "Jun",
  "2026-07": "Jul",
  "2026-08": "Aug",
  "2026-09": "Sep",
  "2026-10": "Oct",
  "2026-11": "Nov",
  "2026-12": "Dec",
};

function daysBetween(a, b) {
  return Math.round((new Date(`${b}T00:00:00Z`) - new Date(`${a}T00:00:00Z`)) / 86_400_000);
}

function canon(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function calendarFlagCount(flags, bit) {
  return [...flags.values()].filter((bits) => (bits & bit) !== 0).length;
}

function topEntries(map, limit) {
  return [...map.entries()]
    .toSorted((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit);
}

async function loadTypeDays(manifest, type) {
  const days = new Map();
  const weeks = manifest[type]?.weeks ?? [];
  const loaded = await Promise.all(
    weeks.map(async (w) => {
      const filePath = path.join(process.cwd(), "public", w.path.replace(/^\//, ""));
      const raw = await readFile(filePath, "utf8");
      return { w, data: JSON.parse(raw) };
    }),
  );
  for (const { w, data } of loaded) {
    for (const [date, dayObj] of Object.entries(data.menu ?? {})) {
      if (!date.startsWith("2026-")) continue;
      days.set(date, { ...dayObj, week: w.week, startDate: w.startDate });
    }
  }
  return { weeks, days };
}

export async function buildWrapped2026() {
  const manifest = JSON.parse(await readFile(path.join(BUNDLE_DIR, "manifest.json"), "utf8"));
  const normal = await loadTypeDays(manifest, "normal");
  const jain = await loadTypeDays(manifest, "jain");

  // January predates /api/history; those weeks were recovered from R2 into a
  // checked-in supplement. The live bundle always wins for a date it covers.
  const supplement = JSON.parse(await readFile(SUPPLEMENT_PATH, "utf8"));
  const supplementWeeks = new Set();
  for (const [date, dayObj] of Object.entries(supplement.days ?? {})) {
    if (normal.days.has(date)) continue;
    const monday = new Date(Date.parse(`${date}T00:00:00Z`));
    monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
    const startDate = monday.toISOString().slice(0, 10);
    supplementWeeks.add(startDate);
    normal.days.set(date, { ...dayObj, week: `Week of ${startDate}`, startDate });
  }

  const dates = [...normal.days.keys()].toSorted();
  const jainDates = [...jain.days.keys()].toSorted();

  let summerGap = { from: "", to: "", missingDays: 0 };
  for (let i = 1; i < dates.length; i += 1) {
    const diff = daysBetween(dates[i - 1], dates[i]) - 1;
    if (diff > summerGap.missingDays) {
      summerGap = { from: dates[i - 1], to: dates[i], missingDays: diff };
    }
  }

  const allItems = [];
  const missingBreakfastDates = [];
  let hiTeaTransitionDate = "";
  let prevSnackName = "";
  let totalMeals = 0;

  const monthlyMap = new Map();
  let biggestMeal = { date: "", dow: "", meal: "", itemCount: 0, items: [] };

  const dayMealStats = new Map();
  for (const d of DAY_ORDER) {
    dayMealStats.set(d, {
      day: d,
      totalDays: 0,
      breakfastNonVeg: 0,
      lunchNonVeg: 0,
      snacksNonVeg: 0,
      dinnerNonVeg: 0,
    });
  }

  for (const date of dates) {
    const dayObj = normal.days.get(date);
    const dow = dayObj.day;
    const ym = date.slice(0, 7);
    if (!monthlyMap.has(ym)) {
      monthlyMap.set(ym, {
        key: ym,
        label: MONTH_LABELS[ym] ?? ym,
        days: 0,
        meals: 0,
        items: 0,
        nonVeg: 0,
        paneer: 0,
        iceCream: 0,
        jalebi: 0,
        biryaniDays: new Set(),
      });
    }
    const mStat = monthlyMap.get(ym);
    mStat.days += 1;

    const dStat = dayMealStats.get(dow);
    if (dStat) dStat.totalDays += 1;

    if (!dayObj.meals?.breakfast?.items?.length) {
      missingBreakfastDates.push(date);
    }

    const snackName = dayObj.meals?.snacks?.name ?? "";
    if (prevSnackName && snackName && prevSnackName !== snackName && !hiTeaTransitionDate) {
      hiTeaTransitionDate = date;
    }
    if (snackName) prevSnackName = snackName;

    for (const [mealKey, meal] of Object.entries(dayObj.meals ?? {})) {
      const items = meal?.items ?? [];
      if (items.length === 0) continue;
      totalMeals += 1;
      mStat.meals += 1;
      mStat.items += items.length;

      if (items.length > biggestMeal.itemCount) {
        biggestMeal = {
          date,
          dow,
          meal: mealKey,
          itemCount: items.length,
          items: items.map((i) => i.name.trim()),
        };
      }

      let mealHasNonVeg = false;
      for (const it of items) {
        const name = it.name.trim();
        const tags = it.tags ?? [];
        allItems.push({ date, dow, week: dayObj.week, meal: mealKey, name, tags });
        if (tags.includes("non-veg")) {
          mealHasNonVeg = true;
          mStat.nonVeg += 1;
        }
        if (/paneer|panner/i.test(name)) mStat.paneer += 1;
        if (/ice\s*cream/i.test(name)) mStat.iceCream += 1;
        if (/jalebi/i.test(name)) mStat.jalebi += 1;
        if (/bir[iy]+ani/i.test(name)) mStat.biryaniDays.add(date);
      }

      if (mealHasNonVeg && dStat) {
        if (mealKey === "breakfast") dStat.breakfastNonVeg += 1;
        else if (mealKey === "lunch") dStat.lunchNonVeg += 1;
        else if (mealKey === "snacks") dStat.snacksNonVeg += 1;
        else if (mealKey === "dinner") dStat.dinnerNonVeg += 1;
      }
    }
  }

  // Exact + normalized dish index
  const dishMeta = new Map();
  const normSet = new Set();
  for (const r of allItems) {
    normSet.add(canon(r.name));
    let entry = dishMeta.get(r.name);
    if (!entry) {
      entry = {
        name: r.name,
        count: 0,
        first: r.date,
        last: r.date,
        meals: new Map(),
        days: new Map(),
        isNonVeg: false,
        isSpecial: false,
      };
      dishMeta.set(r.name, entry);
    }
    entry.count += 1;
    if (r.date < entry.first) entry.first = r.date;
    if (r.date > entry.last) entry.last = r.date;
    entry.meals.set(r.meal, (entry.meals.get(r.meal) ?? 0) + 1);
    entry.days.set(r.dow, (entry.days.get(r.dow) ?? 0) + 1);
    if (r.tags.includes("non-veg")) entry.isNonVeg = true;
    if (r.tags.includes("other-special")) entry.isSpecial = true;
  }

  const dishIndex = [...dishMeta.values()]
    .toSorted((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .map((e) => ({
      n: e.name,
      c: e.count,
      f: e.first,
      l: e.last,
      m: topEntries(e.meals, 1)[0]?.[0] ?? "lunch",
      d: topEntries(e.days, 1)[0]?.[0] ?? "Monday",
      nv: e.isNonVeg ? 1 : 0,
      sp: e.isSpecial ? 1 : 0,
    }));

  // Weekday rituals
  const weekdayPersonalities = {
    Monday: {
      short: "Mon",
      title: "The Watermelon & Hot Badam Recovery Ward",
      blurb:
        "Monday morning assumes you barely survived Sunday night. It hands you Watermelon, Hot Badam or Horlicks, and Pumpkin Sambhar at lunch to ease you back into consciousness.",
    },
    Tuesday: {
      short: "Tue",
      title: "Secretly the Best Night on Campus",
      blurb:
        "Papaya owns Tuesday breakfast (100% of Egg Omelette/Papaya mornings), and Tuesday dinner quietly hoards 60% of the year's Ice Cream nights alongside Spring Onion Rice.",
    },
    Wednesday: {
      short: "Wed",
      title: "Poori, Papad & Midweek Crunch",
      blurb:
        "Three out of four Poori breakfasts happen on Wednesday. Lunch follows up with Fryums and Papad like the kitchen is trying to keep you awake through afternoon labs.",
    },
    Thursday: {
      short: "Thu",
      title: "The Unpredictable Wildcard",
      blurb:
        "Ajwain Roti holds the line, while Thursday casually drops the year's strangest one-offs: TIK FUSION 2.0, Dry Prawns Chutney, and Horlicks Burfi.",
    },
    Friday: {
      short: "Fri",
      title: "Puliyogare Dawn, Indo-Chinese Dusk",
      blurb:
        "Starts with Puliyogare and Corn Palak Paratha, ends with Paneer Tikka Masala and 70% of the year's mysterious 'Chinese Accompaniments'.",
    },
    Saturday: {
      short: "Sat",
      title: "The Secret Vegetarian Herbal Spa",
      blurb:
        "Medu Vada kicks off the weekend, then dinner turns 90% vegetarian and serves 100% of the year's Pineapple Tea and Lemon Tea. Only November broke the truce with eggs.",
    },
    Sunday: {
      short: "Sun",
      title: "Peak Civilization",
      blurb:
        "100% of Masala Dosa mornings, 100% of Assorted Sprouts, 70% of Focaccia Bread, plus double non-veg at both lunch and dinner. Sunday carries the whole mess.",
    },
  };

  // Compute weekday distinctive dishes
  const itemDowMeal = new Map();
  for (const r of allItems) {
    const key = `${r.meal}::${r.name}`;
    let map = itemDowMeal.get(key);
    if (!map) {
      map = new Map();
      itemDowMeal.set(key, map);
    }
    map.set(r.dow, (map.get(r.dow) ?? 0) + 1);
  }

  const weekdaySignatureMap = new Map(DAY_ORDER.map((d) => [d, []]));
  for (const [key, map] of itemDowMeal.entries()) {
    const total = [...map.values()].reduce((acc, v) => acc + v, 0);
    if (total < 4) continue;
    const [bestDay, bestCount] = topEntries(map, 1)[0];
    const pct = Math.round((bestCount / total) * 100);
    const [meal, name] = key.split("::");
    if (pct >= 60 && !/^(plain curd|pickle|plain rice|sambhar|coconut chutney)/i.test(name)) {
      weekdaySignatureMap.get(bestDay)?.push({ name, meal, count: bestCount, total, pct });
    }
  }

  const weekdays = DAY_ORDER.map((day) => {
    const s = dayMealStats.get(day);
    const p = weekdayPersonalities[day];
    const sigs = (weekdaySignatureMap.get(day) ?? [])
      .toSorted((a, b) => b.count - a.count || b.pct - a.pct)
      .slice(0, 4);
    const pct = (v) => Math.round((v / Math.max(1, s.totalDays)) * 100);
    return {
      day,
      short: p.short,
      totalDays: s.totalDays,
      title: p.title,
      blurb: p.blurb,
      nonVegPct: {
        breakfast: pct(s.breakfastNonVeg),
        lunch: pct(s.lunchNonVeg),
        snacks: pct(s.snacksNonVeg),
        dinner: pct(s.dinnerNonVeg),
      },
      nonVegCounts: {
        breakfast: s.breakfastNonVeg,
        lunch: s.lunchNonVeg,
        snacks: s.snacksNonVeg,
        dinner: s.dinnerNonVeg,
      },
      signatures: sigs,
    };
  });

  // Roti Pantone Swatch Book
  const rotiRecords = allItems.filter(
    (x) =>
      /\b(roti|chapathi|chapati|chappathi|phulka|paratha|poori|puri|naan|kulcha|bhatura|thepla|bhakri)\b/i.test(
        x.name,
      ) && !/bhel|sev|pani|masala puri|badam puri/i.test(x.name),
  );

  const rotiSpecs = [
    {
      id: "plain",
      label: "Classic Wheat",
      pantoneCode: "FC2 101-W",
      swatchHex: "#E8D3B0",
      inkHex: "#2C2014",
      rx: /^(plain\s+)?(chapathi|chapati|plain\s+roti|roti|phulka|plain\s+paratha|poori|poori\s*[|/]\s*phulka|plain\s+roti\s*[|/]\s*phulka)$/i,
      note: "The baseline flatbread. Zero dye, maximum reliability.",
    },
    {
      id: "stuffed",
      label: "Stuffed Paratha",
      pantoneCode: "FC2 204-G",
      swatchHex: "#C9893B",
      inkHex: "#FFFDF8",
      rx: /aloo|stuffed|mix\s*veg|rajma|paneer|gobi|mooli|corn|sattu|dal\s*paratha/i,
      note: "Aloo Spinach, Corn Palak, and Rajma Stuffed Paratha carried breakfast.",
    },
    {
      id: "mint",
      label: "Mint & Pudina",
      pantoneCode: "FC2 318-M",
      swatchHex: "#3C7A52",
      inkHex: "#FFFDF8",
      rx: /mint|pudina/i,
      note: "Called Mint 47 times and Pudina 16 times. Same green leaf, two passports.",
    },
    {
      id: "jeera",
      label: "Toasted Jeera",
      pantoneCode: "FC2 412-J",
      swatchHex: "#B58E5A",
      inkHex: "#FFFDF8",
      rx: /jeera/i,
      note: "Cumin flecks embedded with industrial precision.",
    },
    {
      id: "methi",
      label: "Fenugreek Methi",
      pantoneCode: "FC2 341-F",
      swatchHex: "#557A3D",
      inkHex: "#FFFDF8",
      rx: /methi/i,
      note: "Slightly bitter, deeply comforting, never skips dinner.",
    },
    {
      id: "ajwain",
      label: "Carom Ajwain",
      pantoneCode: "FC2 455-A",
      swatchHex: "#C79F63",
      inkHex: "#23190E",
      rx: /ajwain/i,
      note: "Thursday dinner's unofficial mascot (also spelled Ajwaini 4 times).",
    },
    {
      id: "masala",
      label: "Chilli Masala",
      pantoneCode: "FC2 512-R",
      swatchHex: "#BE5739",
      inkHex: "#FFFDF8",
      rx: /masala/i,
      note: "The 'we ran out of mild spices' flatbread.",
    },
    {
      id: "palak",
      label: "Spinach Palak",
      pantoneCode: "FC2 365-P",
      swatchHex: "#2C6143",
      inkHex: "#FFFDF8",
      rx: /palak|spinach/i,
      note: "Includes Palak Poori, for when deep-frying needs an alibi.",
    },
    {
      id: "carrot",
      label: "Carrot Orange",
      pantoneCode: "FC2 602-C",
      swatchHex: "#D96D2E",
      inkHex: "#FFFDF8",
      rx: /carrot/i,
      note: "Mildly sweet, aggressively orange, weirdly photogenic.",
    },
    {
      id: "coriander",
      label: "Coriander / Daniya",
      pantoneCode: "FC2 329-D",
      swatchHex: "#4E8D52",
      inkHex: "#FFFDF8",
      rx: /coriander|daniya|dhaniya/i,
      note: "Spelled Daniya Roti three times, Coriander everywhere else.",
    },
    {
      id: "curry-leaves",
      label: "Curry Leaves",
      pantoneCode: "FC2 389-K",
      swatchHex: "#264B37",
      inkHex: "#FFFDF8",
      rx: /curry\s*leaves/i,
      note: "Peak South Indian coastal engineering inside a chapathi.",
    },
    {
      id: "beetroot",
      label: "Shock Beetroot",
      pantoneCode: "FC2 714-B",
      swatchHex: "#9A274A",
      inkHex: "#FFFDF8",
      rx: /beetroot/i,
      note: "Barbie pink roti. Unmistakable from across the dining hall.",
    },
  ];

  const rotiPalette = rotiSpecs.map((spec) => {
    const matches = rotiRecords.filter((r) => spec.rx.test(r.name));
    const counts = new Map();
    for (const m of matches) counts.set(m.name, (counts.get(m.name) ?? 0) + 1);
    return {
      id: spec.id,
      label: spec.label,
      pantoneCode: spec.pantoneCode,
      swatchHex: spec.swatchHex,
      inkHex: spec.inkHex,
      count: matches.length,
      note: spec.note,
      sampleDate: matches.at(-1)?.date ?? "",
      topVariants: topEntries(counts, 3).map(([name, count]) => ({ name, count })),
    };
  });

  // Biryani chronicle
  const biryaniByDay = new Map();
  for (const r of allItems) {
    if (/bir[iy]+ani/i.test(r.name)) {
      const k = `${r.date}|${r.meal}`;
      if (!biryaniByDay.has(k)) {
        biryaniByDay.set(k, { date: r.date, dow: r.dow, meal: r.meal, items: [] });
      }
      biryaniByDay.get(k).items.push(r.name);
    }
  }
  const biryaniSightings = [...biryaniByDay.values()].toSorted((a, b) =>
    a.date.localeCompare(b.date),
  );
  const biryaniDates = [...new Set(biryaniSightings.map((s) => s.date))].toSorted();
  let longestDroughtDays = 0;
  let longestDroughtFrom = "";
  let longestDroughtTo = "";
  for (let i = 1; i < biryaniDates.length; i += 1) {
    const gap = daysBetween(biryaniDates[i - 1], biryaniDates[i]);
    if (gap > longestDroughtDays) {
      longestDroughtDays = gap;
      longestDroughtFrom = biryaniDates[i - 1];
      longestDroughtTo = biryaniDates[i];
    }
  }

  // Caps-Lock & Special Theme Events
  const eventSpecs = [
    { date: "2026-02-22", meal: "lunch", label: "Month End Special Lunch (17 items!)" },
    { date: "2026-04-23", meal: "dinner", label: "TIK FUSION 2.0" },
    { date: "2026-07-26", meal: "lunch", label: "WELCOME SPECIAL LUNCH" },
    { date: "2026-08-15", meal: "lunch", label: "Independence Day (Tiranga Pulav)" },
    { date: "2026-08-23", meal: "lunch", label: "ONAM SPECIAL LUNCH" },
    { date: "2026-09-14", meal: "lunch", label: "Ganesh Chaturthi (ALL CAPS)" },
    { date: "2026-09-22", meal: "dinner", label: "PAV BHAJI SPECIAL DINNER" },
    { date: "2026-09-27", meal: "lunch", label: "BIRIYANI SPECIAL LUNCH" },
    { date: "2026-10-20", meal: "lunch", label: "BENGALI FLAVORS OF NAVARATRI" },
    { date: "2026-11-01", meal: "lunch", label: "KARNATAKA RAJYOTSAVA SPECIAL LUNCH" },
    { date: "2026-11-08", meal: "lunch", label: "DEEPAWALI SPECIAL LUNCH" },
  ];

  const capsLockEvents = eventSpecs
    .map((ev) => {
      const day = normal.days.get(ev.date);
      const meal = day?.meals?.[ev.meal];
      const items = (meal?.items ?? []).map((i) => i.name.trim());
      return {
        date: ev.date,
        dow: day?.day ?? "",
        meal: ev.meal,
        label: ev.label,
        itemCount: items.length,
        isMysterySingleItem: items.length === 1,
        highlights: items.slice(0, 6),
      };
    })
    .filter((ev) => ev.itemCount > 0);

  // Spelling Wars
  function countTokenMatches(rx) {
    const counts = new Map();
    for (const r of allItems) {
      const m = r.name.match(rx);
      if (!m) continue;
      for (const hit of m) {
        const key = hit.trim().toLowerCase();
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
    return counts;
  }

  const pulavMap = countTokenMatches(/pul[ao]+v?\b/gi);
  const orangeMap = countTokenMatches(/\bor[ae]nge\b/gi);
  const conjMap = countTokenMatches(/\s(n|&)\s/g);
  const gujMap = countTokenMatches(/guja?rath?i/gi);
  const kolhaMap = countTokenMatches(/kh?olh?apuri/gi);
  const biryMap = countTokenMatches(/bir[iy]+ani/gi);

  const spellingWars = [
    {
      id: "pulav",
      topic: "Pulav vs Pulao",
      quip: "A 65 to 64 civil war, plus one night where the last letter fell off entirely.",
      contenders: [
        { label: "Pulav", count: pulavMap.get("pulav") ?? 0 },
        { label: "Pulao", count: pulavMap.get("pulao") ?? 0 },
        { label: "Pula", count: pulavMap.get("pula") ?? 0 },
      ],
    },
    {
      id: "orange",
      topic: "Orange vs Orenge",
      quip: "An exact 6-to-6 coin flip all year long.",
      contenders: [
        { label: "Orange", count: orangeMap.get("orange") ?? 0 },
        { label: "Orenge", count: orangeMap.get("orenge") ?? 0 },
      ],
    },
    {
      id: "conjunction",
      topic: "n vs &",
      quip: "FC2's favorite English conjunction is a lone lowercase n.",
      contenders: [
        { label: '" n "', count: conjMap.get("n") ?? 0 },
        { label: '" & "', count: conjMap.get("&") ?? 0 },
      ],
    },
    {
      id: "gujarati",
      topic: "Four ways to spell Gujarati",
      quip: "Four distinct spellings in one kitchen, none with a majority.",
      contenders: [
        { label: "Gujarathi", count: gujMap.get("gujarathi") ?? 0 },
        { label: "Gujarati", count: gujMap.get("gujarati") ?? 0 },
        { label: "Gujrathi", count: gujMap.get("gujrathi") ?? 0 },
        { label: "Gujrati", count: gujMap.get("gujrati") ?? 0 },
      ],
    },
    {
      id: "kolhapuri",
      topic: "Kolhapuri vs Kholapuri",
      quip: "One rogue H wanders freely through the Dal counter.",
      contenders: [
        { label: "Kolhapuri", count: kolhaMap.get("kolhapuri") ?? 0 },
        { label: "Kholapuri", count: kolhaMap.get("kholapuri") ?? 0 },
      ],
    },
    {
      id: "biryani",
      topic: "Biriyani vs Biryani",
      quip: "Rare enough to feel mythical, still spelled two ways.",
      contenders: [
        { label: "Biriyani", count: biryMap.get("biriyani") ?? 0 },
        { label: "Biryani", count: biryMap.get("biryani") ?? 0 },
      ],
    },
  ];

  // Typo & Forensic Exhibits (verified directly from records)
  function findExhibit(needle, id, verdict) {
    const hits = allItems.filter((r) => r.name === needle || r.name.includes(needle));
    const first = hits[0];
    return {
      id,
      exactText: first?.name ?? needle,
      date: first?.date ?? "",
      dow: first?.dow ?? "",
      meal: first?.meal ?? "",
      count: hits.length,
      verdict,
    };
  }

  const typoExhibits = [
    findExhibit(
      "Blueberry Slice Cake (! PC)",
      "bang-pc",
      "Shift + 1 slipped, creating an exclamation mark of cake.",
    ),
    findExhibit(
      "Lemomon Thyme Pulao",
      "lemomon",
      "Served during the 17-item Feb 22 mega-lunch. Extra syllable, extra zest.",
    ),
    findExhibit(
      "Menu may change if agricultural produce is not available on perticular day",
      "disclaimer",
      "A fine-print legal disclaimer parsed as a lunch dish, with 'perticular' intact.",
    ),
    findExhibit(
      "Boiled Egg / Sugarcane",
      "sugarcane",
      "One Wednesday morning, vegetarians were traded a stalk of sugarcane for an egg.",
    ),
    findExhibit(
      "Penne Pasta with Arrabiata Sause",
      "sause",
      "Italian cuisine, coastal confidence.",
    ),
    findExhibit(
      "Achari Pula, Raitha",
      "pula",
      "The final vowel quit halfway through Tuesday dinner.",
    ),
    findExhibit(
      "PlainCurd",
      "plaincurd",
      "Three Saturday dinners in a row where the spacebar took the weekend off.",
    ),
    findExhibit(
      "Peri Peri Oven Roasted Chicken (1Pcs)",
      "1pcs",
      "Singular 1, plural Pcs. Maximum ambiguity.",
    ),
    findExhibit(
      "Assorted Sproutes",
      "sproutes",
      "Spelled like a French bistro seven separate mornings.",
    ),
    findExhibit("Masala Macroni", "macroni", "Dropped the 'a' seven times straight and owned it."),
  ];

  // Multiverse sub-economies
  const rationMap = new Map();
  for (const r of allItems) {
    const match = r.name.match(/[([]\s*(!|\d+)\s*(?:pcs?|pieces?)\s*[)\]]/i);
    if (!match) continue;
    rationMap.set(r.name, {
      name: r.name,
      pieces: match[1],
      count: (rationMap.get(r.name)?.count ?? 0) + 1,
    });
  }
  const rationed = [...rationMap.values()]
    .toSorted((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 14);

  const drinkWatch = [
    { name: "Hot Boost", rx: /boost/i, kind: "Malt" },
    { name: "Hot Bournvita", rx: /bournvita/i, kind: "Malt" },
    { name: "Hot Horlicks", rx: /horlicks/i, kind: "Malt" },
    { name: "Hot Chocolate", rx: /hot\s*chocolate/i, kind: "Warm" },
    { name: "Hot Badam", rx: /hot\s*badam/i, kind: "Warm" },
    { name: "Buttermilk", rx: /buttermilk/i, kind: "Cooler" },
    { name: "Protein Shake", rx: /protein\s*shake/i, kind: "Gym" },
    { name: "Fruit Punch", rx: /fruit\s*punch/i, kind: "Cooler" },
    { name: "Cucumber Cooler", rx: /cucumber\s*cooler/i, kind: "Cooler" },
    { name: "Pineapple Tea", rx: /pineapple\s*tea/i, kind: "Mystery Tea" },
    { name: "Herbal Tea", rx: /herbal\s*tea/i, kind: "Mystery Tea" },
    { name: "Lemon Tea", rx: /lemon\s*tea/i, kind: "Mystery Tea" },
    { name: "Sip-Up", rx: /sip[\s-]*up/i, kind: "Nostalgia" },
  ].map((d) => ({
    name: d.name,
    kind: d.kind,
    count: allItems.filter((x) => d.rx.test(x.name)).length,
  }));

  const eggFruitMap = new Map();
  for (const r of allItems) {
    if (
      r.meal === "breakfast" &&
      /\b(egg|omelette|omlette|bull.?s?\s*eye|bhurji)\b/i.test(r.name) &&
      r.name.includes("/")
    ) {
      const right = r.name.split("/")[1]?.trim() ?? "";
      if (!right) continue;
      const norm = right
        .toLowerCase()
        .replace(/orenge/, "orange")
        .replace(/pomeranate/, "pomegranate")
        .replace(/fresh fruits?/, "fresh fruit")
        .replace(/mix cut fruits?/, "mix cut fruit")
        .replace(/water\s*melon.*/, "watermelon")
        .replace(/sweet\s*(lime|lemon)/, "sweet lemon")
        .replace(/whole\s*chickoo|chikoo/, "chickoo");
      const pretty = norm
        .split(" ")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
      eggFruitMap.set(pretty, (eggFruitMap.get(pretty) ?? 0) + 1);
    }
  }

  const otherSpecialMap = new Map();
  for (const r of allItems) {
    if (r.tags.includes("other-special")) {
      otherSpecialMap.set(r.name, (otherSpecialMap.get(r.name) ?? 0) + 1);
    }
  }
  const otherSpecial = topEntries(otherSpecialMap, 12).map(([name, count]) => ({
    name,
    count,
    isSweet: /ice cream|jalebi|jamun|kheer|boondi|shrikhand|puri|halwa|payasam/i.test(name),
  }));

  const breadPulaoRecords = allItems.filter((x) => /bread.*pul[ao]v|bread.*pulao/i.test(x.name));
  const seafoodRecords = allItems.filter((x) => /\b(prawn|prawns|fish|mackerel)\b/i.test(x.name));
  const diySandwichCount = allItems.filter((x) => /make your own sandwich/i.test(x.name)).length;

  function distinctCount(rx) {
    return new Set(allItems.filter((x) => rx.test(x.name)).map((x) => canon(x.name))).size;
  }

  const multiverse = {
    rationed,
    drinks: drinkWatch,
    wildDrinkCameos: [
      { name: "Boost Burfi", count: allItems.filter((x) => /boost burfi/i.test(x.name)).length },
      {
        name: "Horlicks Burfi",
        count: allItems.filter((x) => /horlicks burfi/i.test(x.name)).length,
      },
      {
        name: "Horlicks Cookies (1 PC)",
        count: allItems.filter((x) => /horlicks cookies/i.test(x.name)).length,
      },
      {
        name: "Buttermilk Upma",
        count: allItems.filter((x) => /buttermilk upma/i.test(x.name)).length,
      },
      {
        name: "Chocolate Fantasy",
        count: allItems.filter((x) => /chocolate fantasy/i.test(x.name)).length,
      },
      { name: "Coffee Bread", count: allItems.filter((x) => /coffee bread/i.test(x.name)).length },
    ],
    eggFruitBarter: topEntries(eggFruitMap, 10).map(([fruit, count]) => ({ fruit, count })),
    otherSpecial,
    varieties: [
      { label: "Dal varieties", count: distinctCount(/\bdaal?\b/i) },
      {
        label: "Roti & Paratha styles",
        count: new Set(rotiRecords.map((x) => canon(x.name))).size,
      },
      { label: "Chutney varieties", count: distinctCount(/chutney/i) },
      { label: "Chicken curries & roasts", count: distinctCount(/\bchicken\b/i) },
      { label: "Pulao & Pulav builds", count: distinctCount(/pul[ao]v|pulao/i) },
      { label: "Paneer dishes", count: distinctCount(/\bpaneer\b/i) },
      { label: "Sambhar styles", count: distinctCount(/sambh?ar/i) },
      { label: "Cake, Muffin & Pastry drops", count: distinctCount(/cake|pastry|muffin|brownie/i) },
    ],
    breadPulaoCount: breadPulaoRecords.length,
    seafoodSightings: seafoodRecords.map((x) => ({
      date: x.date,
      dow: x.dow,
      meal: x.meal,
      name: x.name,
    })),
    diySandwichCount,
    royalCourt: [
      "Dal Sultani",
      "Dal Maharani",
      "Dal Davedar",
      "Dal Triveti",
      "Rajwadi Chicken Masala",
      "Egg Maharaja",
      "Paneer Maharaja",
      "Paneer Angara",
      "Junglee Veg Curry",
      "Mughlai Shahi Paneer",
      "Veg Diwani Handi",
      "Chicken Nawabi",
    ].map((name) => ({
      name,
      count: allItems.filter((x) => x.name.toLowerCase() === name.toLowerCase()).length,
    })),
  };

  // Jain Parallel Universe
  const overlapDates = jainDates.filter((d) => normal.days.has(d));
  let jainPaneer = 0;
  let normalPaneer = 0;
  let jainRawBanana = 0;
  let normalRawBanana = 0;
  let liveKitchenTags = 0;
  let mainKitchenTags = 0;
  const jainExclusiveMap = new Map();
  const normalLowerSet = new Set(allItems.map((x) => x.name.toLowerCase()));

  for (const d of overlapDates) {
    for (const meal of Object.values(jain.days.get(d)?.meals ?? {})) {
      for (const it of meal?.items ?? []) {
        const n = it.name.trim();
        const low = n.toLowerCase();
        if (/paneer|panner/.test(low)) jainPaneer += 1;
        if (/\b(raw|green)\s+banana\b|kela/.test(low)) {
          jainRawBanana += 1;
        }
        if (/live kitchen/i.test(n)) liveKitchenTags += 1;
        if (/main kitchen/i.test(n)) mainKitchenTags += 1;
        if (!normalLowerSet.has(low)) {
          const clean = n
            .replace(
              /\s*\((?:Live Kitchen|Live FC\s*2|Main Kitchen FC\s*2|FC\s*2 Main Kitchen)\)/gi,
              "",
            )
            .trim();
          const isPlainFruit =
            /^(watermelon|sweet lemon|papaya|pineapple|banana|orange|guava)$/i.test(clean);
          if (clean && !isPlainFruit && !normalLowerSet.has(clean.toLowerCase())) {
            jainExclusiveMap.set(clean, (jainExclusiveMap.get(clean) ?? 0) + 1);
          }
        }
      }
    }
    for (const meal of Object.values(normal.days.get(d)?.meals ?? {})) {
      for (const it of meal?.items ?? []) {
        const low = it.name.trim().toLowerCase();
        if (/paneer|panner/.test(low)) normalPaneer += 1;
        if (/\b(raw|green)\s+banana\b|kela/.test(low)) normalRawBanana += 1;
      }
    }
  }

  // Sep 21-27 Jain mixup verification
  const sep21Items = [];
  for (const d of overlapDates) {
    if (d < "2026-09-21" || d > "2026-09-27") continue;
    for (const [mk, meal] of Object.entries(jain.days.get(d)?.meals ?? {})) {
      for (const it of meal?.items ?? []) {
        if (/aloo|onion|garlic/i.test(it.name)) {
          sep21Items.push({ date: d, meal: mk, name: it.name.trim() });
        }
      }
    }
  }

  const jainUniverse = {
    jainWeeks: jain.weeks.length,
    overlapDays: overlapDates.length,
    jainPaneer,
    normalPaneer,
    paneerLiftPct: Math.round(((jainPaneer - normalPaneer) / Math.max(1, normalPaneer)) * 100),
    jainRawBanana,
    normalRawBanana,
    liveKitchenTags,
    mainKitchenTags,
    sep21LeakCount: sep21Items.length,
    sep21Samples: sep21Items.slice(0, 6),
    topJainExclusives: topEntries(jainExclusiveMap, 8).map(([name, count]) => ({ name, count })),
  };

  // Monthly array
  const months = [...monthlyMap.values()]
    .toSorted((a, b) => a.key.localeCompare(b.key))
    .map((m) => ({
      key: m.key,
      label: m.label,
      days: m.days,
      meals: m.meals,
      items: m.items,
      nonVeg: m.nonVeg,
      paneer: m.paneer,
      iceCream: m.iceCream,
      jalebi: m.jalebi,
      biryaniDays: m.biryaniDays.size,
    }));

  // Total Plain Curd + Pickle sightings
  const curdPickleTax = allItems.filter((x) =>
    /^(plain\s*curd|curd|pickle|plain\s*curd\s*,\s*pickle|curd\s*,\s*pickle)$/i.test(x.name),
  ).length;

  const output = {
    meta: {
      year: 2026,
      generatedAt: new Date().toISOString(),
      firstDate: dates[0] ?? "",
      lastDate: dates.at(-1) ?? "",
      normalWeeks: normal.weeks.length + supplementWeeks.size,
      jainWeeks: jain.weeks.length,
      normalDays: dates.length,
      totalMeals,
      totalDishSlots: allItems.length,
      uniqueExactItems: dishMeta.size,
      uniqueNormalizedItems: normSet.size,
      missingBreakfastCount: missingBreakfastDates.length,
      missingBreakfastRange:
        missingBreakfastDates.length > 0
          ? `${missingBreakfastDates[0]} to ${missingBreakfastDates.at(-1)}`
          : "",
      summerGap,
      hiTeaTransitionDate,
      curdPickleTax,
      iceCreamDays: new Set(allItems.filter((x) => /ice\s*cream/i.test(x.name)).map((x) => x.date))
        .size,
      jalebiDays: new Set(allItems.filter((x) => /jalebi/i.test(x.name)).map((x) => x.date)).size,
      focacciaDays: new Set(allItems.filter((x) => /focaccia/i.test(x.name)).map((x) => x.date))
        .size,
    },
    weekdays,
    rotiPalette,
    months,
    biryaniChronicle: {
      totalDays: biryaniDates.length,
      totalMentions: allItems.filter((x) => /bir[iy]+ani/i.test(x.name)).length,
      longestDroughtDays,
      longestDroughtFrom,
      longestDroughtTo,
      sightings: biryaniSightings,
    },
    capsLockEvents,
    biggestMeal,
    spellingWars,
    typoExhibits,
    multiverse,
    jainUniverse,
    dishIndex,
  };

  // One entry per calendar day from the first to the last menu date, gaps
  // included, so the UI can draw the whole year as a continuous dot grid.
  const CAL = {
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
  };
  const calFlags = new Map();
  const calItems = new Map();
  const flag = (date, bit) => calFlags.set(date, (calFlags.get(date) ?? 0) | bit);
  for (const r of allItems) {
    flag(r.date, CAL.served);
    calItems.set(r.date, (calItems.get(r.date) ?? 0) + 1);
    if (/bir[iy]+ani/i.test(r.name)) flag(r.date, CAL.biryani);
    if (/ice\s*cream/i.test(r.name)) flag(r.date, CAL.iceCream);
    if (/jalebi/i.test(r.name)) flag(r.date, CAL.jalebi);
    if (r.meal === "dinner" && r.tags.includes("non-veg")) flag(r.date, CAL.nonVegDinner);
    if (/pulav\b/i.test(r.name)) flag(r.date, CAL.pulav);
    if (/pulao\b/i.test(r.name)) flag(r.date, CAL.pulao);
    if (/boost/i.test(r.name)) flag(r.date, CAL.boost);
    if (/fish|prawn|mackerel/i.test(r.name)) flag(r.date, CAL.fish);
    if (/masala dosa/i.test(r.name)) flag(r.date, CAL.masalaDosa);
    if (r.meal === "breakfast" && MALT_RX.test(r.name)) flag(r.date, CAL.maltBreakfast);
    if (r.meal === "breakfast" && /flakes/i.test(r.name)) flag(r.date, CAL.cerealBreakfast);
    if (/jam[ou]+n/i.test(r.name)) flag(r.date, CAL.jamun);
  }
  const calendarDays = [];
  let calendarStart = dates[0] ?? "";
  if (dates.length > 0) {
    // Start on the Monday on or before the first menu so weekday columns line up.
    const firstMs = Date.parse(`${dates[0]}T00:00:00Z`);
    const startMs = firstMs - ((new Date(firstMs).getUTCDay() + 6) % 7) * 86_400_000;
    calendarStart = new Date(startMs).toISOString().slice(0, 10);
    const span = daysBetween(calendarStart, dates.at(-1));
    for (let i = 0; i <= span; i += 1) {
      const date = new Date(startMs + i * 86_400_000).toISOString().slice(0, 10);
      calendarDays.push({ f: calFlags.get(date) ?? 0, n: calItems.get(date) ?? 0 });
    }
  }
  // Extra tallies for the story deck.
  const servings = (rx) => allItems.filter((x) => rx.test(x.name)).length;
  const daysOf = (rx) => new Set(allItems.filter((x) => rx.test(x.name)).map((x) => x.date));
  const dowOf = new Map(allItems.map((x) => [x.date, x.dow]));
  const onDow = (set, dow) => [...set].filter((date) => dowOf.get(date) === dow).length;
  const oneHit = dishIndex.filter((dish) => dish.c === 1).map((dish) => dish.n);
  const oneHitPicks = oneHit
    .filter((name) => name.length >= 10 && name.length <= 26 && !/[()/,]/.test(name))
    .filter((_, index, list) => index % Math.max(1, Math.floor(list.length / 36)) === 0)
    .slice(0, 36);
  const dalNames = new Map();
  for (const x of allItems) {
    if (/\bdal\b/i.test(x.name)) dalNames.set(x.name, (dalNames.get(x.name) ?? 0) + 1);
  }
  const dosaDays = daysOf(/masala dosa/i);
  const iceCreamDaySet = daysOf(/ice\s*cream/i);
  const PIECE_RX = /\(\s*\d+\s*pcs?\s*\)/i;
  output.extras = {
    oneHit: { count: oneHit.length, total: dishIndex.length, names: oneHitPicks },
    dal: {
      servings: servings(/\bdal\b/i),
      names: dalNames.size,
      top: topEntries(dalNames, 16).map(([name, count]) => ({ name, count })),
    },
    protein: [
      { name: "Egg", count: servings(/\begg|omelet|bull.?s eye|\banda\b/i) },
      { name: "Paneer", count: servings(/pan+e+r/i) },
      { name: "Chicken", count: servings(/chicken/i) },
    ],
    desserts: [
      { name: "Cake", count: servings(/cake/i) },
      { name: "Sheera", count: servings(/sheera/i) },
      { name: "Ice cream", count: servings(/ice\s*cream/i) },
      { name: "Jalebi", count: servings(/jalebi/i) },
      { name: "Halwa", count: servings(/halwa/i) },
      { name: "Gulab jamun", count: servings(/gulab/i) },
    ].toSorted((a, b) => b.count - a.count),
    pieceCount: {
      servings: servings(PIECE_RX),
      dishes: dishIndex.filter((dish) => PIECE_RX.test(dish.n)).length,
    },
    regulars: dishIndex
      .toSorted((a, b) => b.c - a.c)
      .slice(0, 4)
      .map((dish) => ({ name: dish.n, count: dish.c })),
    dosa: { days: dosaDays.size, sundays: onDow(dosaDays, "Sunday") },
    iceCreamTuesdays: onDow(iceCreamDaySet, "Tuesday"),
    fishDays: daysOf(/fish|prawn|mackerel/i).size,
    teaCoffee: servings(/tea|coffee/i),
  };

  // ---- "fun" tallies suggested by the stats review; each is reproducible from allItems ----
  const mealKeyOf = (x) => `${x.date}|${x.meal}`;
  const mealsWith = (rx, meals) =>
    new Set(
      allItems.filter((x) => (!meals || meals.includes(x.meal)) && rx.test(x.name)).map(mealKeyOf),
    );
  const mainMeals = new Set(
    allItems.filter((x) => x.meal === "lunch" || x.meal === "dinner").map(mealKeyOf),
  );
  const CHICKEN_RX = /chicken|murgh|murgir/i;
  const chickenMeals = mealsWith(CHICKEN_RX);
  const mealDow = new Map(allItems.map((x) => [mealKeyOf(x), `${x.dow}|${x.meal}`]));
  const CHICKEN_SLOTS = ["Monday|dinner", "Wednesday|dinner", "Friday|dinner", "Sunday|lunch"];
  const lunchSets = new Map();
  for (const x of allItems) {
    if (x.meal !== "lunch") continue;
    if (!lunchSets.has(x.date)) lunchSets.set(x.date, new Set());
    lunchSets.get(x.date).add(canon(x.name));
  }
  const fullLunches = [...lunchSets.values()].filter((set) => set.size > 3);
  const canonCounts = new Map();
  for (const x of allItems)
    canonCounts.set(canon(x.name), (canonCounts.get(canon(x.name)) ?? 0) + 1);
  const wordCount = (rx) => allItems.filter((x) => rx.test(x.name)).length;
  const fruitByDow = new Map();
  for (const x of allItems) {
    if (x.meal !== "breakfast" || !x.name.includes("/") || !/egg|omelet|bull/i.test(x.name))
      continue;
    const fruit = x.name.split("/").at(-1).trim().toLowerCase();
    if (!fruitByDow.has(x.dow)) fruitByDow.set(x.dow, new Map());
    fruitByDow.get(x.dow).set(fruit, (fruitByDow.get(x.dow).get(fruit) ?? 0) + 1);
  }
  const breakfastDays = (dow) =>
    new Set(allItems.filter((x) => x.meal === "breakfast" && x.dow === dow).map((x) => x.date))
      .size;
  const sundayBreakfasts = new Map();
  for (const x of allItems) {
    if (x.meal !== "breakfast" || x.dow !== "Sunday") continue;
    if (!sundayBreakfasts.has(x.date)) sundayBreakfasts.set(x.date, []);
    sundayBreakfasts.get(x.date).push(x.name);
  }
  const SUNDAY_SIX = [/masala dosa/i, /poha/i, /egg/i, /sprout/i, /peanut butter/i, /flakes/i];
  const saturdayTeas = allItems.filter((x) => x.meal === "dinner" && /\btea\b|chai/i.test(x.name));
  const jamuns = allItems.filter((x) => /jam[ou]+n/i.test(x.name));
  const VERMICELLI = [
    "Semiya",
    "Seviya",
    "Vermicelli",
    "Sevai",
    "Seviyan",
    "Vermicili",
    "Vermecelli",
  ];
  const pieceWays = new Map();
  for (const x of allItems) {
    for (const hit of x.name.match(/[[(]\s*[!1]\s*pcs?\s*[\])]/gi) ?? []) {
      pieceWays.set(hit, (pieceWays.get(hit) ?? 0) + 1);
    }
  }
  const biryaniDaySet = daysOf(/bir[iy]+ani/i);
  const placeHits = PLACES.map(([name, rx]) => ({
    name,
    count: allItems.filter((x) => rx.test(x.name)).length,
  }))
    .filter((place) => place.count > 0)
    .toSorted((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  output.fun = {
    words: allItems.reduce((sum, x) => sum + x.name.split(/\s+/).filter(Boolean).length, 0),
    dalDays: daysOf(/\bdal\b|\bdai tadka/i).size,
    dalNames: new Set(
      allItems
        .filter((x) => /\bdal\b/i.test(x.name) && !x.name.includes(","))
        .map((x) => canon(x.name)),
    ).size,
    curdMeals: [...mealsWith(/curd/i, ["lunch", "dinner"])].length,
    mainMeals: mainMeals.size,
    plain: wordCount(/\bplain\b/i),
    runnersUp: [
      { name: "Hot", count: wordCount(/\bhot\b/i) },
      { name: "Mix", count: wordCount(/\bmix\b/i) },
      { name: "Masala", count: wordCount(/\bmasala\b/i) },
    ],
    lunches: fullLunches.length,
    distinctLunches: new Set(fullLunches.map((set) => [...set].toSorted().join("|"))).size,
    oneHitNames: [...canonCounts.values()].filter((count) => count === 1).length,
    distinctNames: canonCounts.size,
    places: placeHits,
    chicken: {
      meals: chickenMeals.size,
      onTimetable: [...chickenMeals].filter((key) => CHICKEN_SLOTS.includes(mealDow.get(key)))
        .length,
    },
    fruitDays: DAY_ORDER.map((dow) => {
      const [fruit, count] = topEntries(fruitByDow.get(dow) ?? new Map(), 1)[0] ?? ["", 0];
      return {
        day: dow,
        fruit,
        count,
        total: breakfastDays(dow),
        kinds: (fruitByDow.get(dow) ?? new Map()).size,
      };
    }),
    maltBreakfasts: calendarFlagCount(calFlags, CAL.maltBreakfast),
    cerealBreakfasts: calendarFlagCount(calFlags, CAL.cerealBreakfast),
    bothBreakfasts: [...calFlags.values()].filter(
      (bits) => (bits & CAL.maltBreakfast) !== 0 && (bits & CAL.cerealBreakfast) !== 0,
    ).length,
    sundayScript: {
      sundays: sundayBreakfasts.size,
      allSix: [...sundayBreakfasts.values()].filter((names) =>
        SUNDAY_SIX.every((rx) => names.some((name) => rx.test(name))),
      ).length,
    },
    saturdayTea: {
      saturdays: new Set(saturdayTeas.filter((x) => x.dow === "Saturday").map((x) => x.date)).size,
      kinds: new Set(saturdayTeas.map((x) => canon(x.name))).size,
    },
    jamun: {
      total: jamuns.length,
      sundayLunch: jamuns.filter((x) => x.dow === "Sunday" && x.meal === "lunch").length,
    },
    vermicelli: VERMICELLI.map((name) => ({
      name,
      count: allItems.filter((x) => new RegExp(`\\b${name}\\b`, "i").test(x.name)).length,
    })).filter((entry) => entry.count > 0),
    pieceWays: topEntries(pieceWays, 20).map(([name, count]) => ({ name, count })),
    biryani: {
      days: biryaniDaySet.size,
      specials: new Set(
        allItems.filter((x) => /^BIRI?YANI SPECIAL/.test(x.name)).map((x) => x.date),
      ).size,
    },
    yesToEverything: [
      { name: "cups of tea", count: mealsWith(/\btea\b|chai/i).size },
      { name: "dals", count: mealsWith(/\bdal\b/i, ["lunch", "dinner"]).size },
      {
        name: "plates of plain rice",
        count: mealsWith(/plain rice|steam rice|white rice/i, ["lunch", "dinner"]).size,
      },
      { name: "curds", count: mealsWith(/curd/i, ["lunch", "dinner"]).size },
      { name: "eggs", count: mealsWith(/\begg|omelet|bull.?s eye|\banda\b/i).size },
      { name: "masala dosas", count: mealsWith(/masala dosa/i).size },
      { name: "ice creams", count: mealsWith(/ice\s*cream/i).size },
      { name: "jalebis", count: mealsWith(/jalebi/i).size },
    ],
  };

  output.calendar = { start: calendarStart, days: calendarDays };

  await writeFile(
    path.join(path.dirname(OUT_PATH), "story-summary.json"),
    JSON.stringify(buildStory(output)) + "\n",
  );
  await writeFile(OUT_PATH, `${JSON.stringify(output)}\n`);
  console.log(
    `Generated ${OUT_PATH}: ${output.meta.normalWeeks} weeks, ${output.meta.totalDishSlots} dish slots, ${output.dishIndex.length} searchable dishes.`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  buildWrapped2026().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
