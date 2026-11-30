"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import {
  ConeGlyph,
  CurdGlyph,
  FeastGlyph,
  HandiGlyph,
  JalebiGlyph,
  MoonGlyph,
  MugGlyph,
  PlateStackGlyph,
  RotiFanGlyph,
  ThaliGlyph,
} from "../art";
import { Count } from "../Count";
import { STORY } from "../story";
import shared from "../shared.module.css";
import css from "./reel.module.css";

type Tone = "ink" | "paper" | "rose" | "yellow";

const TONES: readonly Tone[] = [
  "ink",
  "yellow",
  "paper",
  "ink",
  "rose",
  "ink",
  "yellow",
  "paper",
  "ink",
  "rose",
  "ink",
];
const LAST = TONES.length - 1;
const SEGMENTS = TONES.map((_, index) => index);

function Poster({ index }: { index: number }) {
  switch (index) {
    case 0:
      return (
        <>
          <ThaliGlyph className={css.artBig} />
          <div className={css.words}>
            <p className={css.kicker}>Food Court 2 · Jan to Nov</p>
            <h1 className={css.title}>
              <span className={css.accent}>FC2</span>
              <br />
              Menu
              <br />
              Wrapped
            </h1>
            <p className={css.year}>2026</p>
          </div>
        </>
      );
    case 1:
      return (
        <>
          <PlateStackGlyph className={css.artBig} />
          <div className={css.words}>
            <Count value={STORY.meals} active className={css.number} />
            <p className={css.caption}>meals on the menu</p>
            <p className={css.sub}>
              {STORY.dishes.toLocaleString("en-US")} dishes · {STORY.weeks} weeks
            </p>
          </div>
        </>
      );
    case 2:
      return (
        <>
          <CurdGlyph className={css.artBig} />
          <div className={css.words}>
            <p className={css.number}>
              <Count value={STORY.mvp.count} active />
              <span className={css.accent}>×</span>
            </p>
            <p className={css.caption}>{STORY.mvp.name}. Undefeated.</p>
          </div>
        </>
      );
    case 3:
      return (
        <>
          <RotiFanGlyph className={css.artBig} shades={STORY.shades} />
          <div className={css.words}>
            <Count value={STORY.shades.length} active className={css.number} />
            <p className={css.caption}>shades of chapathi</p>
            <p className={css.sub}>yes, one of them is pink</p>
          </div>
        </>
      );
    case 4:
      return (
        <>
          <HandiGlyph className={css.artBig} />
          <div className={css.words}>
            <Count value={STORY.droughtDays} active className={css.number} />
            <p className={css.caption}>days without biryani</p>
            <p className={css.sub}>Mar 15 → Aug 7</p>
          </div>
        </>
      );
    case 5:
      return (
        <>
          <MoonGlyph className={css.artBig} />
          <div className={css.words}>
            <p className={css.number}>
              <Count value={STORY.saturdayVeg} active />
              <span className={css.dim}>/{STORY.saturdayTotal}</span>
            </p>
            <p className={css.caption}>Saturday dinners went fully veg</p>
          </div>
        </>
      );
    case 6:
      return (
        <>
          <div className={css.duo}>
            <ConeGlyph className={css.duoMain} />
            <JalebiGlyph className={css.duoSide} />
          </div>
          <div className={css.words}>
            <Count value={STORY.iceCreamDays} active className={css.number} />
            <p className={css.caption}>ice cream nights</p>
            <p className={css.sub}>+ {STORY.jalebiDays} days of jalebi</p>
          </div>
        </>
      );
    case 7:
      return (
        <>
          <div className={css.podium}>
            {STORY.malts.map((malt, maltIndex) => (
              <div key={malt.name} className={css.podiumSpot} data-lead={maltIndex === 0}>
                <MugGlyph className={css.mug} />
                <span className={css.podiumCount}>{malt.count}</span>
                <span className={css.podiumName}>{malt.name}</span>
              </div>
            ))}
          </div>
          <div className={css.words}>
            <p className={css.kicker}>The malt war</p>
            <p className={css.caption}>Boost took it.</p>
          </div>
        </>
      );
    case 8:
      return (
        <>
          <div className={css.duel} aria-hidden="true">
            <span className={css.duelTop}>PULAV</span>
            <span className={css.duelRope} />
            <span className={css.duelBottom}>PULAO</span>
          </div>
          <div className={css.words}>
            <p className={css.number}>
              <span className={css.accent}>{STORY.pulav}</span>
              <span className={css.dim}>:</span>
              <span className={css.accentTwo}>{STORY.pulao}</span>
            </p>
            <p className={css.caption}>One dish, two spellings. Nobody won.</p>
          </div>
        </>
      );
    case 9:
      return (
        <>
          <FeastGlyph className={css.artBig} count={STORY.feastCount} />
          <div className={css.words}>
            <Count value={STORY.feastCount} active className={css.number} />
            <p className={css.caption}>dishes in one Sunday lunch</p>
            <p className={css.sub}>Feb 22</p>
          </div>
        </>
      );
    default:
      return (
        <>
          <div className={css.recap}>
            <div className={css.recapCell}>
              <PlateStackGlyph className={css.recapArt} />
              <strong>{STORY.meals.toLocaleString("en-US")}</strong>
              <span>meals</span>
            </div>
            <div className={css.recapCell}>
              <HandiGlyph className={css.recapArt} />
              <strong>{STORY.droughtDays}</strong>
              <span>biryani-less days</span>
            </div>
            <div className={css.recapCell}>
              <ConeGlyph className={css.recapArt} />
              <strong>{STORY.iceCreamDays}</strong>
              <span>ice cream nights</span>
            </div>
            <div className={css.recapCell}>
              <CurdGlyph className={css.recapArt} />
              <strong>{STORY.mvp.count}×</strong>
              <span>curd &amp; pickle</span>
            </div>
          </div>
          <div className={css.words}>
            <h2 className={css.title}>That’s a wrap.</h2>
          </div>
        </>
      );
  }
}

export function ReelDeck() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const [previous, setPrevious] = useState<number | null>(null);
  const [held, setHeld] = useState(false);

  const go = useCallback((target: number, x?: number, y?: number) => {
    setCurrent((from) => {
      const next = Math.max(0, Math.min(LAST, target));
      if (next === from) return from;
      const root = rootRef.current;
      if (root) {
        root.style.setProperty("--ox", `${x ?? root.clientWidth / 2}px`);
        root.style.setProperty("--oy", `${y ?? root.clientHeight * 0.72}px`);
      }
      setPrevious(from);
      return next;
    });
  }, []);

  const handleTap = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      const box = event.currentTarget.getBoundingClientRect();
      const x = event.clientX - box.left;
      const y = event.clientY - box.top;
      if (x < box.width * 0.3) go(current - 1, x, y);
      else go(current + 1, x, y);
    },
    [current, go],
  );

  const handleHold = useCallback(() => setHeld(true), []);
  const handleRelease = useCallback(() => setHeld(false), []);
  const handleRevealed = useCallback((event: React.AnimationEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) setPrevious(null);
  }, []);
  const handleSegmentDone = useCallback(() => go(current + 1), [current, go]);
  const handleReplay = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation();
      go(0);
    },
    [go],
  );
  const stop = useCallback((event: React.MouseEvent<HTMLElement>) => event.stopPropagation(), []);

  const bindKeys = useCallback(
    (node: HTMLDivElement | null) => {
      rootRef.current = node;
      if (!node) return;
      const onKey = (event: KeyboardEvent) => {
        if (event.key === "ArrowRight" || event.key === " " || event.key === "ArrowDown") {
          event.preventDefault();
          go(current + 1);
        } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
          event.preventDefault();
          go(current - 1);
        }
      };
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    },
    [current, go],
  );

  return (
    <div
      ref={bindKeys}
      className={`${shared.root} ${css.root}`}
      data-held={held}
      onClick={handleTap}
      onPointerDown={handleHold}
      onPointerUp={handleRelease}
      onPointerCancel={handleRelease}
      onPointerLeave={handleRelease}
    >
      {previous !== null && (
        <div key={`under-${previous}`} className={css.poster} data-tone={TONES[previous]}>
          <div className={css.column}>
            <Poster index={previous} />
          </div>
        </div>
      )}
      <div
        key={current}
        className={`${css.poster} ${css.reveal}`}
        data-tone={TONES[current]}
        onAnimationEnd={handleRevealed}
      >
        <div className={css.column}>
          <Poster index={current} />
          {current === LAST && (
            <div className={`${shared.actions} ${css.actions}`}>
              <button
                type="button"
                className={`${shared.button} ${shared.buttonSolid}`}
                onClick={handleReplay}
              >
                <RotateCcw size={16} /> Replay
              </button>
              <Link href="/" className={shared.button} onClick={stop}>
                This week’s menu
              </Link>
            </div>
          )}
        </div>
      </div>

      <div className={css.chrome} data-tone={TONES[current]}>
        <div className={css.segments}>
          {SEGMENTS.map((segment) => (
            <span
              key={segment}
              className={css.segment}
              data-state={segment < current ? "done" : "todo"}
            >
              {segment === current && current !== LAST && (
                <span
                  key={current}
                  className={css.segmentFill}
                  onAnimationEnd={handleSegmentDone}
                />
              )}
              {segment === current && current === LAST && <span className={css.segmentFull} />}
            </span>
          ))}
        </div>
        <Link href="/wrapped-2026" className={css.brand} onClick={stop}>
          <span className={shared.brandDot} />
          FC2 Wrapped ’26
        </Link>
      </div>
    </div>
  );
}
