"use client";

import Link from "next/link";
import { useCallback } from "react";
import { ChevronDown, RotateCcw } from "lucide-react";
import {
  ConeGlyph,
  CurdGlyph,
  FeastGlyph,
  HandiGlyph,
  JalebiGlyph,
  MoonGlyph,
  MugGlyph,
  PlateStackGlyph,
  ThaliGlyph,
} from "../art";
import { Count } from "../Count";
import { CAL, STORY } from "../story";
import type { CalendarDay } from "../types";
import { useSnap } from "../useSnap";
import shared from "../shared.module.css";
import css from "./dots.module.css";

const SCENES = [
  "intro",
  "meals",
  "curd",
  "biryani",
  "saturday",
  "icecream",
  "jalebi",
  "boost",
  "spelling",
  "feast",
  "finale",
] as const;
type Scene = (typeof SCENES)[number];

const SCENE_INDEXES = SCENES.map((_, index) => index);
const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const WEEKS = Array.from({ length: Math.ceil(STORY.calendar.length / 7) }, (_, week) => week);
/** A diagonal ripple: each dot waits a little longer the further it is from the first Monday. */
const RIPPLE = STORY.calendar.map((_, index) => ({
  transitionDelay: `${(index % 7) * 14 + Math.floor(index / 7) * 11}ms`,
}));

function has(day: CalendarDay, flag: number): boolean {
  return (day.f & flag) !== 0;
}

/** The look of one day in one scene: off, dim, ink, rose, yellow, plus optional size. */
function look(scene: Scene, day: CalendarDay, index: number): string {
  if (index < STORY.firstIndex) return css.none;
  const served = has(day, CAL.served);
  if (scene === "intro") return css.dim;
  if (!served) return scene === "meals" ? css.gap : css.off;
  switch (scene) {
    case "meals":
      return css.ink;
    case "curd":
      return css.rose;
    case "biryani":
      if (has(day, CAL.biryani)) return `${css.yellow} ${css.big}`;
      return index > STORY.droughtFromIndex && index < STORY.droughtToIndex ? css.rose : css.dim;
    case "saturday":
      if (index % 7 !== 5) return css.dim;
      return has(day, CAL.nonVegDinner) ? `${css.rose} ${css.big}` : css.yellow;
    case "icecream":
      return has(day, CAL.iceCream) ? `${css.rose} ${css.big}` : css.dim;
    case "jalebi":
      return has(day, CAL.jalebi) ? `${css.yellow} ${css.big}` : css.dim;
    case "boost":
      return has(day, CAL.boost) ? `${css.yellow} ${css.big}` : css.dim;
    case "spelling": {
      const pulav = has(day, CAL.pulav);
      const pulao = has(day, CAL.pulao);
      if (pulav && pulao) return css.ink;
      if (pulav) return css.rose;
      return pulao ? css.yellow : css.dim;
    }
    case "feast":
      return index === STORY.feastIndex ? `${css.rose} ${css.huge}` : css.dim;
    default:
      return day.n >= 36 ? `${css.ink} ${css.big}` : day.n >= 32 ? css.ink : css.mid;
  }
}

export function DotsDeck() {
  const { ref, index, goTo } = useSnap(SCENES.length);
  const scene: Scene = SCENES[index] ?? "intro";
  const on = (name: Scene) => scene === name;

  const handleRail = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      goTo(Number(event.currentTarget.dataset.scene));
    },
    [goTo],
  );
  const handleReplay = useCallback(() => goTo(0), [goTo]);
  const handleNext = useCallback(() => goTo(index + 1), [goTo, index]);

  return (
    <div className={`${shared.root} ${css.root}`} data-scene={scene}>
      <div ref={ref} className={css.scroller}>
        {SCENES.map((name) => (
          <section key={name} className={css.snap} />
        ))}
      </div>

      <Link href="/wrapped-2026" className={shared.brand}>
        <span className={shared.brandDot} />
        FC2 Wrapped ’26
      </Link>

      <div className={css.stage}>
        <div className={css.year} aria-hidden="true">
          <div className={css.weekdays}>
            {WEEKDAYS.map((label, day) => (
              <span key={day} data-hot={on("saturday") && day === 5}>
                {label}
              </span>
            ))}
          </div>
          <div className={css.months}>
            {WEEKS.map((week) => (
              <span key={week}>{STORY.monthStarts.get(week) ?? ""}</span>
            ))}
          </div>
          <div className={css.grid}>
            {STORY.calendar.map((day, dayIndex) => (
              <i
                key={dayIndex}
                className={`${css.dot} ${look(scene, day, dayIndex)}`}
                style={RIPPLE[dayIndex]}
              />
            ))}
          </div>
        </div>

        <div className={css.copy}>
          <div className={css.block} data-on={on("intro")}>
            <ThaliGlyph className={css.icon} />
            <p className={shared.kicker}>Every day, Jan to Nov</p>
            <h1 className={css.title}>
              <span className={shared.rose}>FC2</span> Menu Wrapped
            </h1>
            <p className={`${css.yearLabel} ${shared.yellow}`}>2026</p>
          </div>

          <div className={css.block} data-on={on("meals")}>
            <PlateStackGlyph className={css.icon} />
            <Count value={STORY.meals} active={on("meals")} className={shared.number} />
            <p className={shared.caption}>meals across {STORY.days} days</p>
            <p className={shared.sub}>○ {STORY.gapDays} days of summer silence</p>
          </div>

          <div className={css.block} data-on={on("curd")}>
            <CurdGlyph className={css.icon} />
            <p className={shared.number}>
              <Count value={STORY.mvp.count} active={on("curd")} />
              <span className={shared.rose}>×</span>
            </p>
            <p className={shared.caption}>{STORY.mvp.name}. Undefeated.</p>
          </div>

          <div className={css.block} data-on={on("biryani")}>
            <HandiGlyph className={css.icon} />
            <Count
              value={STORY.droughtDays}
              active={on("biryani")}
              className={`${shared.number} ${shared.rose}`}
            />
            <p className={shared.caption}>days without biryani</p>
            <p className={shared.sub}>
              <span className={shared.yellow}>●</span> the {STORY.biryaniIndexes.length} days it
              showed up
            </p>
          </div>

          <div className={css.block} data-on={on("saturday")}>
            <MoonGlyph className={css.icon} />
            <p className={shared.number}>
              <Count value={STORY.saturdayVeg} active={on("saturday")} />
              <span className={css.fraction}>/{STORY.saturdayTotal}</span>
            </p>
            <p className={shared.caption}>Saturday dinners went fully veg</p>
            <p className={shared.sub}>
              <span className={shared.rose}>●</span> the rebels
            </p>
          </div>

          <div className={css.block} data-on={on("icecream")}>
            <ConeGlyph className={css.icon} />
            <Count value={STORY.iceCreamDays} active={on("icecream")} className={shared.number} />
            <p className={shared.caption}>ice cream nights</p>
            <p className={shared.sub}>Tuesday is the lucky night</p>
          </div>

          <div className={css.block} data-on={on("jalebi")}>
            <JalebiGlyph className={css.icon} />
            <Count value={STORY.jalebiDays} active={on("jalebi")} className={shared.number} />
            <p className={shared.caption}>days of jalebi</p>
          </div>

          <div className={css.block} data-on={on("boost")}>
            <MugGlyph className={css.icon} />
            <Count
              value={STORY.malts[0]?.count ?? 0}
              active={on("boost")}
              className={shared.number}
            />
            <p className={shared.caption}>mornings of Hot Boost</p>
            <p className={shared.sub}>
              {STORY.malts
                .slice(1)
                .map((malt) => `${malt.name} ${malt.count}`)
                .join(" · ")}
            </p>
          </div>

          <div className={css.block} data-on={on("spelling")}>
            <p className={css.wordmark}>
              <span className={shared.rose}>PULAV</span>
              <span className={shared.yellow}>PULAO</span>
            </p>
            <p className={shared.number}>
              <span className={shared.rose}>{STORY.pulav}</span>
              <span className={css.fraction}>:</span>
              <span className={shared.yellow}>{STORY.pulao}</span>
            </p>
            <p className={shared.caption}>One dish, two spellings.</p>
          </div>

          <div className={css.block} data-on={on("feast")}>
            <FeastGlyph className={css.icon} count={STORY.feastCount} />
            <Count value={STORY.feastCount} active={on("feast")} className={shared.number} />
            <p className={shared.caption}>dishes in one lunch</p>
            <p className={shared.sub}>Sunday, Feb 22</p>
          </div>

          <div className={css.block} data-on={on("finale")}>
            <h2 className={css.title}>That’s a wrap.</h2>
            <p className={shared.sub}>
              {STORY.dishes.toLocaleString("en-US")} dishes, one dot at a time
            </p>
            <div className={`${shared.actions} ${css.actions}`}>
              <button
                type="button"
                className={`${shared.button} ${shared.buttonSolid}`}
                onClick={handleReplay}
              >
                <RotateCcw size={16} /> Replay
              </button>
              <Link href="/" className={shared.button}>
                This week’s menu
              </Link>
            </div>
          </div>
        </div>
      </div>

      <button
        type="button"
        className={css.next}
        data-hidden={on("finale")}
        onClick={handleNext}
        aria-label="Next"
      >
        <ChevronDown size={22} />
      </button>

      <nav className={shared.rail} aria-label="Scenes">
        {SCENE_INDEXES.map((sceneIndex) => (
          <button
            key={sceneIndex}
            type="button"
            className={shared.railDot}
            data-on={sceneIndex === index}
            data-scene={sceneIndex}
            onClick={handleRail}
            aria-label={`Scene ${sceneIndex + 1}`}
          />
        ))}
      </nav>
    </div>
  );
}
