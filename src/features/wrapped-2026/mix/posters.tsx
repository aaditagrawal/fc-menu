import type { ReactNode } from "react";
import { Count } from "../Count";
import { CAL, STORY } from "../story";
import type { CalendarDay } from "../types";
import { Stage3D } from "./three/Stage3D";
import type { StageItem } from "./three/Stage3D";
import type { BeadTone, PropOptions } from "./three/props";
import css from "./mix.module.css";

export type Tone = "ink" | "paper" | "rose" | "yellow";

export const TONES: readonly Tone[] = [
  "ink", // 0 intro
  "yellow", // 1 meals
  "rose", // 2 dal attendance
  "paper", // 3 curd
  "ink", // 4 plain
  "yellow", // 5 no reruns
  "ink", // 6 one-hit wonders
  "paper", // 7 passport
  "rose", // 8 chicken timetable
  "yellow", // 9 fruit timetable
  "ink", // 10 boost vs cornflakes
  "yellow", // 11 sunday dosa
  "ink", // 12 saturday
  "paper", // 13 ice cream
  "rose", // 14 jamun
  "ink", // 15 chapathi
  "yellow", // 16 vermicelli
  "ink", // 17 one piece
  "paper", // 18 pulav
  "ink", // 19 biryani
  "yellow", // 20 tea
  "rose", // 21 feast
  "ink", // 22 finale
];

const X = STORY.extras;
const F = STORY.fun;
const has = (day: CalendarDay, flag: number) => (day.f & flag) !== 0;
const served = (day: CalendarDay) => has(day, CAL.served);

/* ---------- how each bead-board poster lights the year ---------- */
const lit =
  (flag: number, tone: BeadTone) =>
  (day: CalendarDay): BeadTone =>
    has(day, flag) ? tone : served(day) ? "dim" : "none";
const paintMeals = (day: CalendarDay): BeadTone => (served(day) ? "ink" : "gap");
const paintBreakfast = (day: CalendarDay): BeadTone => {
  if (has(day, CAL.maltBreakfast) && has(day, CAL.cerealBreakfast)) return "roseBig";
  if (has(day, CAL.maltBreakfast)) return "ink";
  if (has(day, CAL.cerealBreakfast)) return "yellow";
  return served(day) ? "dim" : "none";
};
const paintSaturday = (day: CalendarDay, index: number): BeadTone => {
  if (!served(day)) return "none";
  if (index % 7 !== 5) return "dim";
  return has(day, CAL.nonVegDinner) ? "roseBig" : "yellow";
};

const board = (backdrop: Tone, paint: (day: CalendarDay, index: number) => BeadTone) =>
  ({
    backdrop,
    days: STORY.calendar.map((day, index) =>
      index < STORY.firstIndex ? "none" : paint(day, index),
    ),
  }) satisfies PropOptions;

const MEALS_BOARD = board("yellow", paintMeals);
const BREAKFAST_BOARD = board("ink", paintBreakfast);
const DOSA_BOARD = board("yellow", lit(CAL.masalaDosa, "roseBig"));
const SATURDAY_BOARD = board("ink", paintSaturday);
const ICE_CREAM_BOARD = board("paper", lit(CAL.iceCream, "roseBig"));
const BIRYANI_BOARD = board("ink", lit(CAL.biryani, "yellowBig"));

/* ---------- prop options (module constants so the scenes are built once) ---------- */
const SHADE_OPTIONS = { colors: STORY.shades.map((shade) => shade.hex) } satisfies PropOptions;
const GLOBE_OPTIONS = { values: [F.places.length] } satisfies PropOptions;
const TIMETABLE_OPTIONS = { backdrop: "rose" } satisfies PropOptions;
const MALT_OPTIONS = {
  backdrop: "ink",
  values: STORY.malts.map((malt) => malt.count),
} satisfies PropOptions;
const MUGS_PAIR = [
  { prop: "mugs", options: MALT_OPTIONS, small: true },
  { prop: "year", options: BREAKFAST_BOARD },
] satisfies StageItem[];
const DOSA_PAIR = [
  { prop: "dosa", small: true },
  { prop: "year", options: DOSA_BOARD },
] satisfies StageItem[];
const VEG_PAIR = [
  { prop: "veg", small: true },
  { prop: "year", options: SATURDAY_BOARD },
] satisfies StageItem[];
const CONE_PAIR = [
  { prop: "cone", small: true },
  { prop: "year", options: ICE_CREAM_BOARD },
] satisfies StageItem[];
const BIRYANI_PAIR = [
  { prop: "biryani", small: true },
  { prop: "year", options: BIRYANI_BOARD },
] satisfies StageItem[];
const FEAST_DISHES = Math.max(0, STORY.feastItems.length - 1);
const FEAST_OPTIONS = { values: [FEAST_DISHES] } satisfies PropOptions;

/* ---------- derived copy ---------- */
const loop = (names: readonly string[]) =>
  [...names, ...names].map((name, index) => ({ key: `${index}-${name}`, name }));
const DAL_LOOP = loop(X.dal.top.map((dal) => dal.name));
const ONE_HIT_LOOP = loop(
  [...STORY.typos.filter((text) => text.length < 30), ...X.oneHit.names].slice(0, 18),
);
const TOP_PLACES = F.places.slice(0, 6);
const MONDAY_FRUIT = F.fruitDays.find((entry) => entry.day === "Monday");
const SHADE_TOTAL = Math.max(
  1,
  STORY.shades.reduce((sum, shade) => sum + shade.count, 0),
);
const SHADE_STRIPE = STORY.shades.map((shade) => ({
  key: shade.label,
  style: { width: `${(shade.count / SHADE_TOTAL) * 100}%`, background: shade.hex },
}));
const VERMICELLI_LINE = F.vermicelli.map((entry) => entry.name).join(". ");
const PIECE_LINE = F.pieceWays
  .filter((way) => way.name !== "(1 PC)")
  .slice(0, 5)
  .map((way) => way.name)
  .join("  ");
const YES_TEA = F.yesToEverything[0];

interface PosterProps {
  index: number;
  /** Appended under the words, e.g. the closing card's buttons. */
  extra?: ReactNode;
}

export function Poster({ index, extra }: PosterProps) {
  switch (index) {
    case 0:
      return (
        <>
          <div className={css.visual}>
            <Stage3D prop="thali" />
          </div>
          <div className={css.copy}>
            <div className={css.words}>
              <h1 className={css.lockup}>
                <span>
                  <span>The Indian Kitchen</span>
                </span>{" "}
                <span>
                  <span>Wrapped 2026</span>
                </span>
              </h1>
            </div>
            {extra}
          </div>
        </>
      );
    case 1:
      return (
        <>
          <div className={css.visual}>
            <Stage3D prop="year" options={MEALS_BOARD} />
          </div>
          <div className={css.copy}>
            <div className={css.words}>
              <Count value={STORY.meals} scrub className={css.number} />
              <p className={css.caption}>meals on the menu.</p>
              <p className={css.sub}>one bead a day</p>
            </div>
            {extra}
          </div>
        </>
      );
    case 2:
      return (
        <>
          <div className={css.visual}>
            <Stage3D prop="dal" />
          </div>
          <div className={css.copy}>
            <div className={css.drift} aria-hidden="true">
              <div className={css.driftRow}>
                {DAL_LOOP.map((entry) => (
                  <span key={entry.key}>{entry.name}</span>
                ))}
              </div>
            </div>
            <div className={css.words}>
              <p className={`${css.number} ${css.numberLong}`}>
                <Count value={F.dalDays} scrub />
                <span className={css.dim}>/{STORY.days}</span>
              </p>
              <p className={css.caption}>Dal didn’t miss a day.</p>
              <p className={css.sub}>under {F.dalNames} different names</p>
            </div>
            {extra}
          </div>
        </>
      );
    case 3:
      return (
        <>
          <div className={css.visual}>
            <Stage3D prop="curd" />
          </div>
          <div className={css.copy}>
            <div className={css.words}>
              <p className={`${css.number} ${css.numberLong}`}>
                <Count value={F.curdMeals} scrub />
                <span className={css.dim}>/{F.mainMeals}</span>
              </p>
              <p className={css.caption}>lunches and dinners came with curd.</p>
            </div>
            {extra}
          </div>
        </>
      );
    case 4:
      return (
        <>
          <div className={css.visual}>
            <Stage3D prop="plain" />
          </div>
          <div className={css.copy}>
            <div className={css.words}>
              <Count value={F.plain} scrub className={css.number} />
              <p className={css.caption}>times the menu said “Plain”.</p>
            </div>
            {extra}
          </div>
        </>
      );
    case 5:
      return (
        <>
          <div className={css.visual}>
            <Stage3D prop="rainbow" />
          </div>
          <div className={css.copy}>
            <div className={css.words}>
              <Count value={F.lunches} scrub className={css.number} />
              <p className={css.caption}>lunches. Never the exact same menu.</p>
            </div>
            {extra}
          </div>
        </>
      );
    case 6:
      return (
        <>
          <div className={css.visual}>
            <Stage3D prop="cloche" />
          </div>
          <div className={css.copy}>
            <div className={css.drift} aria-hidden="true">
              <div className={css.driftRow}>
                {ONE_HIT_LOOP.map((entry) => (
                  <span key={entry.key}>{entry.name}</span>
                ))}
              </div>
            </div>
            <div className={css.words}>
              <Count value={F.oneHitNames} scrub className={css.number} />
              <p className={css.caption}>dish names showed up once and vanished.</p>
            </div>
            {extra}
          </div>
        </>
      );
    case 7:
      return (
        <>
          <div className={css.visual}>
            <Stage3D prop="globe" options={GLOBE_OPTIONS} />
          </div>
          <div className={css.copy}>
            <div className={css.stamps} aria-hidden="true">
              {TOP_PLACES.map((place) => (
                <span key={place.name}>
                  {place.name} <b>{place.count}</b>
                </span>
              ))}
            </div>
            <div className={css.words}>
              <Count value={F.places.length} scrub className={css.number} />
              <p className={css.caption}>places name-dropped on the menu.</p>
            </div>
            {extra}
          </div>
        </>
      );
    case 8:
      return (
        <>
          <div className={css.visual}>
            <Stage3D prop="timetable" options={TIMETABLE_OPTIONS} />
          </div>
          <div className={css.copy}>
            <div className={css.words}>
              <p className={`${css.number} ${css.numberLong}`}>
                <Count value={F.chicken.onTimetable} scrub />
                <span className={css.dim}>/{F.chicken.meals}</span>
              </p>
              <p className={css.caption}>
                chicken meals stuck to Mon, Wed, Fri dinner or Sun lunch.
              </p>
            </div>
            {extra}
          </div>
        </>
      );
    case 9:
      return (
        <>
          <div className={css.visual}>
            <Stage3D prop="fruit" />
          </div>
          <div className={css.copy}>
            <div className={css.words}>
              <p className={css.number}>
                <Count value={MONDAY_FRUIT?.count ?? 0} scrub />
                <span className={css.dim}>/{MONDAY_FRUIT?.total ?? 0}</span>
              </p>
              <p className={css.caption}>
                Monday breakfasts came with watermelon. Even the fruit has a timetable.
              </p>
            </div>
            {extra}
          </div>
        </>
      );
    case 10:
      return (
        <>
          <div className={css.visual}>
            <Stage3D items={MUGS_PAIR} />
          </div>
          <div className={css.copy}>
            <div className={css.words}>
              <Count value={F.bothBreakfasts} scrub className={css.number} />
              <p className={css.caption}>mornings with both a malt drink and cornflakes.</p>
              <p className={css.sub}>
                ○ malt mornings · <span className={css.accentTwo}>●</span> cornflakes ·{" "}
                <span className={css.accent}>●</span> both
              </p>
            </div>
            {extra}
          </div>
        </>
      );
    case 11:
      return (
        <>
          <div className={css.visual}>
            <Stage3D items={DOSA_PAIR} />
          </div>
          <div className={css.copy}>
            <div className={css.words}>
              <p className={css.number}>
                <Count value={X.dosa.sundays} scrub />
                <span className={css.dim}>/{X.dosa.days}</span>
              </p>
              <p className={css.caption}>masala dosas landed on a Sunday. Every single one.</p>
            </div>
            {extra}
          </div>
        </>
      );
    case 12:
      return (
        <>
          <div className={css.visual}>
            <Stage3D items={VEG_PAIR} />
          </div>
          <div className={css.copy}>
            <div className={css.words}>
              <p className={css.number}>
                <Count value={STORY.saturdayVeg} scrub />
                <span className={css.dim}>/{STORY.saturdayTotal}</span>
              </p>
              <p className={css.caption}>Saturday dinners stayed pure veg.</p>
            </div>
            {extra}
          </div>
        </>
      );
    case 13:
      return (
        <>
          <div className={css.visual}>
            <Stage3D items={CONE_PAIR} />
          </div>
          <div className={css.copy}>
            <div className={css.words}>
              <Count value={STORY.iceCreamDays} scrub className={css.number} />
              <p className={css.caption}>ice cream days. {X.iceCreamTuesdays} were Tuesdays.</p>
            </div>
            {extra}
          </div>
        </>
      );
    case 14:
      return (
        <>
          <div className={css.visual}>
            <Stage3D prop="jamun" />
          </div>
          <div className={css.copy}>
            <div className={css.words}>
              <p className={css.number}>
                <Count value={F.jamun.sundayLunch} scrub />
                <span className={css.dim}>/{F.jamun.total}</span>
              </p>
              <p className={css.caption}>jamuns were at Sunday lunch.</p>
            </div>
            {extra}
          </div>
        </>
      );
    case 15:
      return (
        <>
          <div className={css.visual}>
            <Stage3D prop="chapathi" options={SHADE_OPTIONS} />
          </div>
          <div className={css.copy}>
            <div className={css.stripe} aria-hidden="true">
              {SHADE_STRIPE.map((band) => (
                <span key={band.key} style={band.style} />
              ))}
            </div>
            <div className={css.words}>
              <Count value={STORY.shades.length} scrub className={css.number} />
              <p className={css.caption}>shades of chapathi. Yes, one is pink.</p>
            </div>
            {extra}
          </div>
        </>
      );
    case 16:
      return (
        <>
          <div className={css.visual}>
            <Stage3D prop="noodles" />
          </div>
          <div className={css.copy}>
            <div className={css.words}>
              <Count value={F.vermicelli.length} scrub className={css.number} />
              <p className={css.caption}>names for the same vermicelli.</p>
              <p className={`${css.sub} ${css.subPlain}`}>{VERMICELLI_LINE}.</p>
            </div>
            {extra}
          </div>
        </>
      );
    case 17:
      return (
        <>
          <div className={css.visual}>
            <Stage3D prop="cookie" />
            <span className={css.rationStamp}>(1 PC)</span>
          </div>
          <div className={css.copy}>
            <div className={css.words}>
              <Count value={F.pieceWays.length} scrub className={css.number} />
              <p className={css.caption}>
                ways to write “one piece”. Maybe this was the real One Piece.
              </p>
              <p className={`${css.sub} ${css.subPlain}`}>{PIECE_LINE}</p>
            </div>
            {extra}
          </div>
        </>
      );
    case 18:
      return (
        <>
          <div className={css.visual}>
            <Stage3D prop="pulao" />
          </div>
          <div className={css.copy}>
            <div className={css.words}>
              <p className={css.number}>
                <span className={css.accent}>{STORY.pulav}</span>
                <span className={css.dim}>:</span>
                {STORY.pulao}
              </p>
              <p className={css.caption}>in favour of “Pulav”. “Pulao” kept it close.</p>
            </div>
            {extra}
          </div>
        </>
      );
    case 19:
      return (
        <>
          <div className={css.visual}>
            <Stage3D items={BIRYANI_PAIR} />
          </div>
          <div className={css.copy}>
            <div className={css.words}>
              <Count value={F.biryani.days} scrub className={css.number} />
              <p className={css.caption}>
                biryani days. {F.biryani.specials} came with an all-caps title card.
              </p>
            </div>
            {extra}
          </div>
        </>
      );
    case 20:
      return (
        <>
          <div className={css.visual}>
            <Stage3D prop="chai" />
          </div>
          <div className={css.copy}>
            <div className={css.words}>
              <Count value={YES_TEA?.count ?? 0} scrub className={css.number} />
              <p className={css.caption}>cups of tea, if you said yes every time.</p>
            </div>
            {extra}
          </div>
        </>
      );
    case 21:
      return (
        <>
          <div className={css.visual}>
            <Stage3D prop="feast" options={FEAST_OPTIONS} />
          </div>
          <div className={css.copy}>
            <div className={css.words}>
              <Count value={FEAST_DISHES} scrub className={css.number} />
              <p className={css.caption}>dishes in a single Sunday lunch.</p>
            </div>
            {extra}
          </div>
        </>
      );
    default:
      return (
        <div className={css.closing}>
          <h2>see you at dinner</h2>
          <p>Thank you for eating at The Indian Kitchen this year.</p>
          {extra}
        </div>
      );
  }
}
