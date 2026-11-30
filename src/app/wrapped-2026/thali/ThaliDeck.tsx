"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { ChevronDown, RotateCcw } from "lucide-react";
import { Count } from "../Count";
import { STORY } from "../story";
import { useSnap } from "../useSnap";
import shared from "../shared.module.css";
import css from "./thali.module.css";

const SCENES = [
  "intro",
  "meals",
  "curd",
  "chapathi",
  "biryani",
  "saturday",
  "sweet",
  "malt",
  "spelling",
  "feast",
  "finale",
] as const;

const SCENE_INDEXES = SCENES.map((_, index) => index);
const STACK = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const ORBIT_TONES = [css.fillRose, css.fillYellow, css.fillInk, css.fillPaper];
const CAL_SPAN = Math.max(1, STORY.calendar.length - 1);

function round(value: number) {
  return Math.round(value * 10) / 10;
}

function onRing(dayIndex: number, radius: number) {
  const angle = ((-90 + (dayIndex / CAL_SPAN) * 330) * Math.PI) / 180;
  return { x: round(200 + Math.cos(angle) * radius), y: round(200 + Math.sin(angle) * radius) };
}

function ringArc(fromIndex: number, toIndex: number, radius: number): string {
  const from = onRing(fromIndex, radius);
  const to = onRing(toIndex, radius);
  const large = ((toIndex - fromIndex) / CAL_SPAN) * 330 > 180 ? 1 : 0;
  return `M${from.x.toFixed(1)} ${from.y.toFixed(1)} A${radius} ${radius} 0 ${large} 1 ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
}

function spiral(turns: number, maxRadius: number): string {
  const steps = Math.round(turns * 30);
  const points: string[] = [];
  for (let step = 0; step <= steps; step += 1) {
    const progress = step / steps;
    const angle = progress * turns * Math.PI * 2;
    const radius = 4 + progress * (maxRadius - 4);
    points.push(
      `${step === 0 ? "M" : "L"}${(200 + Math.cos(angle) * radius).toFixed(1)} ${(200 + Math.sin(angle) * radius).toFixed(1)}`,
    );
  }
  return points.join(" ");
}

const YEAR_RING = ringArc(STORY.firstIndex, CAL_SPAN, 158);
const DROUGHT_ARC = ringArc(STORY.droughtFromIndex, STORY.droughtToIndex, 158);
const SIGHTINGS = STORY.biryaniIndexes.map((dayIndex) => onRing(dayIndex, 158));
const RING_START = onRing(STORY.firstIndex, 180);
const RING_END = onRing(CAL_SPAN, 180);
const CURD_SWIRL = spiral(2.5, 70);
const FOAM_SWIRL = spiral(2, 52);
const SHADE_DOTS = STORY.shades.map((shade, index) => {
  const angle = ((150 - (index / Math.max(1, STORY.shades.length - 1)) * 120) * Math.PI) / 180;
  return { ...shade, x: round(200 + Math.cos(angle) * 172), y: round(200 + Math.sin(angle) * 172) };
});
const SATURDAYS = Array.from({ length: STORY.saturdayTotal }, (_, index) => ({
  x: round(200 + (index - (STORY.saturdayTotal - 1) / 2) * 8.6),
  veg: index < STORY.saturdayVeg,
}));
const FEAST = Array.from({ length: STORY.feastCount }, (_, index) => {
  const angle = (index / STORY.feastCount) * Math.PI * 2 - Math.PI / 2;
  return { x: round(200 + Math.cos(angle) * 150), y: round(200 + Math.sin(angle) * 150) };
});
const SHADE_FILLS = STORY.shades.map((shade) => ({ fill: shade.hex }));
const MALT_WIDTHS = STORY.malts.map((malt) => ({
  width: `${(malt.count / Math.max(1, ...STORY.malts.map((other) => other.count))) * 100}%`,
}));

function delay(index: number, step = 45) {
  return { transitionDelay: `${350 + index * step}ms` };
}

export function ThaliDeck() {
  const { ref, index: scene, goTo } = useSnap(SCENES.length);
  const [shadeIndex, setShadeIndex] = useState(0);
  const onChapathi = SCENES[scene] === "chapathi";

  const cycleShades = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return;
      if (!onChapathi) return;
      const timer = window.setInterval(() => {
        setShadeIndex((current) => (current + 1) % STORY.shades.length);
      }, 850);
      return () => window.clearInterval(timer);
    },
    [onChapathi],
  );

  const handleRail = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      goTo(Number(event.currentTarget.dataset.scene));
    },
    [goTo],
  );
  const handleReplay = useCallback(() => goTo(0), [goTo]);
  const handleNext = useCallback(() => goTo(scene + 1), [goTo, scene]);

  const shade = STORY.shades[shadeIndex];
  const on = (name: (typeof SCENES)[number]) => SCENES[scene] === name;

  return (
    <div className={`${shared.root} ${css.root}`} data-scene={SCENES[scene]}>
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
        <svg viewBox="0 0 400 400" className={css.art} aria-hidden="true">
          {/* Pieces that sit underneath the plate. */}
          <g className={css.layer} data-on={on("sweet")}>
            <path d="M146 176 L254 176 L200 352 Z" className={css.fillYellow} />
            <path
              d="M166 176 L214 306 M200 176 L230 256 M234 176 L186 306 M200 176 L170 256"
              className={css.hair}
            />
          </g>
          <g className={css.layer} data-on={on("malt")}>
            <path d="M292 172 h22 a28 28 0 0 1 0 56 h-22" className={css.handle} />
            <circle cx="200" cy="200" r="102" className={css.fillPaper} />
          </g>

          {/* The one plate that carries the whole year. */}
          <circle
            cx="200"
            cy="200"
            r="100"
            className={css.disc}
            style={onChapathi ? SHADE_FILLS[shadeIndex] : undefined}
          />

          <g className={css.layer} data-on={on("intro") || on("finale")}>
            <circle cx="200" cy="200" r="112" className={css.hair} />
            <g className={on("finale") ? css.gone : css.turn}>
              <circle
                cx="200"
                cy="122"
                r="27"
                className={`${css.fillRose} ${css.pop}`}
                style={delay(0)}
              />
              <circle
                cx="278"
                cy="200"
                r="27"
                className={`${css.fillYellow} ${css.pop}`}
                style={delay(1)}
              />
              <circle
                cx="200"
                cy="278"
                r="27"
                className={`${css.fillInk} ${css.pop}`}
                style={delay(2)}
              />
              <circle
                cx="122"
                cy="200"
                r="27"
                className={`${css.fillPaper} ${css.pop}`}
                style={delay(3)}
              />
              <circle
                cx="200"
                cy="200"
                r="32"
                className={`${css.fillPaper} ${css.pop}`}
                style={delay(4)}
              />
              <path d="M186 200 h28 M200 186 v28" className={css.hair} />
            </g>
            <g className={on("finale") ? css.face : css.gone}>
              <circle cx="162" cy="178" r="10" className={css.fillInkFlat} />
              <circle cx="238" cy="178" r="10" className={css.fillInkFlat} />
              <path d="M150 226 Q200 280 250 226" className={css.smile} />
              <circle cx="132" cy="222" r="14" className={css.blush} />
              <circle cx="268" cy="222" r="14" className={css.blush} />
            </g>
          </g>

          <g className={css.layer} data-on={on("meals")}>
            {STACK.map((plate) => (
              <ellipse
                key={plate}
                cx="200"
                cy={310 - plate * 25}
                rx="120"
                ry="20"
                className={`${plate === STACK.length ? css.fillRose : css.fillPaper} ${css.fall}`}
                style={delay(plate, 60)}
              />
            ))}
          </g>

          <g className={css.layer} data-on={on("curd")}>
            <circle cx="200" cy="200" r="92" className={css.hair} />
            <path d={CURD_SWIRL} className={css.hair} />
            <g className={css.wobble}>
              <circle
                cx="252"
                cy="150"
                r="32"
                className={`${css.fillRose} ${css.pop}`}
                style={delay(2)}
              />
              <circle
                cx="242"
                cy="140"
                r="6"
                className={`${css.fillYellow} ${css.pop}`}
                style={delay(5)}
              />
              <circle
                cx="262"
                cy="160"
                r="5"
                className={`${css.fillYellow} ${css.pop}`}
                style={delay(6)}
              />
            </g>
          </g>

          <g className={css.layer} data-on={onChapathi}>
            <ellipse cx="170" cy="160" rx="16" ry="10" className={css.char} />
            <ellipse cx="238" cy="188" rx="12" ry="8" className={css.char} />
            <ellipse cx="196" cy="246" rx="18" ry="11" className={css.char} />
            <ellipse cx="150" cy="222" rx="8" ry="6" className={css.char} />
            <ellipse cx="248" cy="250" rx="9" ry="6" className={css.char} />
            {SHADE_DOTS.map((dot, dotIndex) => (
              <circle
                key={dot.label}
                cx={dot.x}
                cy={dot.y}
                r="9"
                fill={dot.hex}
                className={`${css.swatch} ${css.pop}`}
                data-current={dotIndex === shadeIndex}
                style={delay(dotIndex, 35)}
              />
            ))}
          </g>

          <g className={css.layer} data-on={on("biryani")}>
            <path d={YEAR_RING} className={css.ring} />
            <path d={DROUGHT_ARC} pathLength={1} className={css.drought} />
            {SIGHTINGS.map((point, pointIndex) => (
              <circle
                key={`${point.x}-${point.y}`}
                cx={point.x}
                cy={point.y}
                r="8"
                className={`${css.fillYellow} ${css.pop}`}
                style={delay(pointIndex, 90)}
              />
            ))}
            <text x={RING_START.x + 6} y={RING_START.y + 4} className={css.tick}>
              JAN
            </text>
            <text x={RING_END.x - 6} y={RING_END.y + 4} textAnchor="end" className={css.tick}>
              NOV
            </text>
            <circle cx="182" cy="214" r="3" className={css.fillInkFlat} />
            <circle cx="214" cy="190" r="2.5" className={css.fillInkFlat} />
            <circle cx="206" cy="222" r="2" className={css.fillInkFlat} />
          </g>

          <g className={css.layer} data-on={on("saturday")}>
            <circle cx="246" cy="150" r="82" className={css.bite} />
            <path
              d="M0 -12 L3 -3 L12 0 L3 3 L0 12 L-3 3 L-12 0 L-3 -3 Z"
              transform="translate(268 132)"
              className={`${css.fillInkFlat} ${css.twinkle}`}
            />
            <path
              d="M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2 Z"
              transform="translate(232 178)"
              className={`${css.fillInkFlat} ${css.twinkle}`}
            />
            <path
              d="M0 -6 L2 -2 L6 0 L2 2 L0 6 L-2 2 L-6 0 L-2 -2 Z"
              transform="translate(300 190)"
              className={`${css.fillInkFlat} ${css.twinkle}`}
            />
            {SATURDAYS.map((night, nightIndex) => (
              <circle
                key={night.x}
                cx={night.x}
                cy="352"
                r="3.2"
                className={`${night.veg ? css.fillYellowFlat : css.fillRoseFlat} ${css.pop}`}
                style={delay(nightIndex, 18)}
              />
            ))}
          </g>

          <g className={css.layer} data-on={on("sweet")}>
            <path d="M158 118 Q168 92 198 90" className={css.shine} />
            <circle
              cx="224"
              cy="122"
              r="5"
              className={`${css.fillYellow} ${css.pop}`}
              style={delay(3)}
            />
            <circle
              cx="184"
              cy="160"
              r="5"
              className={`${css.fillPaper} ${css.pop}`}
              style={delay(4)}
            />
            <circle
              cx="232"
              cy="162"
              r="5"
              className={`${css.fillPaper} ${css.pop}`}
              style={delay(5)}
            />
            <circle
              cx="200"
              cy="130"
              r="4"
              className={`${css.fillYellow} ${css.pop}`}
              style={delay(6)}
            />
          </g>

          <g className={css.layer} data-on={on("malt")}>
            <path d={FOAM_SWIRL} className={`${css.foam} ${css.turn}`} />
          </g>

          <g className={css.layer} data-on={on("spelling")}>
            <text
              x="30"
              y="234"
              textLength="240"
              lengthAdjust="spacingAndGlyphs"
              className={css.word}
            >
              PULA
            </text>
            <circle cx="312" cy="200" r="17" className={css.hole} />
            <g className={css.swap}>
              <circle cx="312" cy="200" r="40" className={css.hole} />
              <text x="312" y="234" textAnchor="middle" className={`${css.word} ${css.wordRose}`}>
                V
              </text>
            </g>
          </g>

          <g className={css.layer} data-on={on("feast")}>
            <circle cx="200" cy="200" r="44" className={css.hair} />
            <g className={css.turn}>
              {FEAST.map((bowl, bowlIndex) => (
                <circle
                  key={`${bowl.x}-${bowl.y}`}
                  cx={bowl.x}
                  cy={bowl.y}
                  r="17"
                  className={`${ORBIT_TONES[bowlIndex % ORBIT_TONES.length]} ${css.pop}`}
                  style={delay(bowlIndex, 40)}
                />
              ))}
            </g>
          </g>
        </svg>

        <div className={css.copy}>
          <div className={css.block} data-on={on("intro")}>
            <p className={shared.kicker}>Food Court 2 · Jan to Nov</p>
            <h1 className={css.title}>
              <span className={shared.rose}>FC2</span> Menu Wrapped
            </h1>
            <p className={`${css.year} ${shared.yellow}`}>2026</p>
          </div>

          <div className={css.block} data-on={on("meals")}>
            <p className={shared.kicker}>Meals on the menu</p>
            <Count value={STORY.meals} active={on("meals")} className={shared.number} />
            <p className={shared.sub}>
              {STORY.dishes.toLocaleString("en-US")} dishes · {STORY.weeks} weeks
            </p>
          </div>

          <div className={css.block} data-on={on("curd")}>
            <p className={shared.kicker}>The MVP</p>
            <p className={shared.number}>
              <Count value={STORY.mvp.count} active={on("curd")} />
              <span className={shared.rose}>×</span>
            </p>
            <p className={shared.caption}>{STORY.mvp.name}</p>
          </div>

          <div ref={cycleShades} className={css.block} data-on={onChapathi}>
            <p className={shared.kicker}>{shade?.label ?? "Chapathi"}</p>
            <Count value={STORY.shades.length} active={onChapathi} className={shared.number} />
            <p className={shared.caption}>shades of chapathi</p>
          </div>

          <div className={css.block} data-on={on("biryani")}>
            <p className={shared.kicker}>The drought</p>
            <Count
              value={STORY.droughtDays}
              active={on("biryani")}
              className={`${shared.number} ${shared.rose}`}
            />
            <p className={shared.caption}>days without biryani</p>
          </div>

          <div className={css.block} data-on={on("saturday")}>
            <p className={shared.kicker}>Saturday night</p>
            <p className={shared.number}>
              <Count value={STORY.saturdayVeg} active={on("saturday")} />
              <span className={css.fraction}>/{STORY.saturdayTotal}</span>
            </p>
            <p className={shared.caption}>dinners went fully veg</p>
          </div>

          <div className={css.block} data-on={on("sweet")}>
            <p className={shared.kicker}>Ice cream nights</p>
            <Count value={STORY.iceCreamDays} active={on("sweet")} className={shared.number} />
            <p className={shared.sub}>+ {STORY.jalebiDays} days of jalebi</p>
          </div>

          <div className={css.block} data-on={on("malt")}>
            <p className={shared.kicker}>The malt war</p>
            <div className={css.bars}>
              {STORY.malts.map((malt, maltIndex) => (
                <div key={malt.name} className={css.bar} data-lead={maltIndex === 0}>
                  <span className={css.barName}>{malt.name}</span>
                  <span className={css.barTrack}>
                    <span className={css.barFill} style={MALT_WIDTHS[maltIndex]} />
                  </span>
                  <span className={css.barCount}>{malt.count}</span>
                </div>
              ))}
            </div>
          </div>

          <div className={css.block} data-on={on("spelling")}>
            <p className={shared.kicker}>One dish, two spellings</p>
            <p className={shared.number}>
              <span className={shared.rose}>{STORY.pulav}</span>
              <span className={css.fraction}> : </span>
              <span className={shared.yellow}>{STORY.pulao}</span>
            </p>
            <p className={shared.caption}>Nobody won.</p>
          </div>

          <div className={css.block} data-on={on("feast")}>
            <p className={shared.kicker}>Sunday, Feb 22</p>
            <Count value={STORY.feastCount} active={on("feast")} className={shared.number} />
            <p className={shared.caption}>dishes in a single lunch</p>
          </div>

          <div className={css.block} data-on={on("finale")}>
            <h2 className={css.title}>That’s a wrap.</h2>
            <div className={shared.actions}>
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
            data-on={sceneIndex === scene}
            data-scene={sceneIndex}
            onClick={handleRail}
            aria-label={`Scene ${sceneIndex + 1}`}
          />
        ))}
      </nav>
    </div>
  );
}
