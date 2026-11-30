"use client";

import Link from "next/link";
import { type CSSProperties, useCallback, useMemo, useState } from "react";
import { ArrowUpRight, Bike } from "lucide-react";
import { Poster, TONES } from "../mix/posters";
import type { Tone } from "../mix/posters";
import { SceneOffset, PosterStill, ActivePoster } from "../mix/three/Stage3D";
import css from "../mix/mix.module.css";

/* Pieces shared by both shells. Each poster is a Scene placed by the deck position (--p): the
   scroll shell derives it from scrollTop, the tap shell tweens it. */

export const LAST = TONES.length - 1;
const STOPS = TONES.map((_, index) => index);

/** The deck position as the 3D stages read it, without a React render per frame. */
export interface DeckClock {
  position: number;
}

export function useDeckClock() {
  const [clock] = useState<DeckClock>(() => ({ position: 0 }));
  return clock;
}

/** Puts the deck at `position`: one custom property for CSS, one field for WebGL. */
export function placeDeck(stage: HTMLElement | null, clock: DeckClock, position: number) {
  clock.position = position;
  stage?.style.setProperty("--p", position.toFixed(4));
}

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
export { still as prefersStill };

const axis = (t: number, one: number, two: number) =>
  3 * one * t * (1 - t) ** 2 + 3 * two * t ** 2 * (1 - t) + t ** 3;

/** A CSS-style cubic-bezier easing curve. */
export function bezier(x1: number, y1: number, x2: number, y2: number) {
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let low = 0;
    let high = 1;
    let t = x;
    for (let step = 0; step < 24; step += 1) {
      const at = axis(t, x1, x2);
      if (Math.abs(at - x) < 1e-5) break;
      if (at < x) low = t;
      else high = t;
      t = (low + high) / 2;
    }
    return axis(t, y1, y2);
  };
}

/** Runs `onFrame` from 0 to 1 over `duration`; returns a function that cancels it. */
export function tween(duration: number, onFrame: (progress: number) => void, onDone?: () => void) {
  let frame = 0;
  const startedAt = performance.now();
  const step = (now: number) => {
    const progress = Math.min(1, (now - startedAt) / duration);
    onFrame(progress);
    if (progress < 1) frame = requestAnimationFrame(step);
    else onDone?.();
  };
  frame = requestAnimationFrame(step);
  return () => cancelAnimationFrame(frame);
}

/** The opening beat: the title's dome rises out of a blank sheet of paper. */
export const INTRO_MS = 1500;
export const introEase = bezier(0.45, 0, 0.15, 1);

/** Ignore deck keys aimed at a control, so Space and Enter still press buttons. */
export function aimedAtControl(event: KeyboardEvent) {
  return (
    event.target instanceof HTMLElement &&
    event.target.closest("a, button, input, textarea, select") !== null
  );
}

interface EndActionsProps {
  onReplay: () => void;
}

function EndActions({ onReplay }: EndActionsProps) {
  // The tap shell advances on any click; the buttons must not.
  const keep = useCallback((event: React.MouseEvent<HTMLElement>) => event.stopPropagation(), []);
  const replay = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation();
      onReplay();
    },
    [onReplay],
  );
  return (
    <div className={css.closingLinks}>
      <Link href="/plate-park" className={css.ride} onClick={keep}>
        <Bike size={20} aria-hidden="true" /> Play Plate Park{" "}
        <ArrowUpRight size={16} aria-hidden="true" />
      </Link>
      <div className={css.secondaryLinks}>
        <button type="button" onClick={replay}>
          Replay
        </button>
        <Link href="/" onClick={keep}>
          This week’s menu
        </Link>
      </div>
    </div>
  );
}

interface SceneProps {
  native?: boolean;
  index: number;
  clock: DeckClock;
  /** The poster the deck is on (or heading to); only it takes focus and pointer input. */
  current: boolean;
  onReplay: () => void;
}

export function Scene({ index, clock, current, onReplay, native }: SceneProps) {
  const style: CSSProperties & { "--i": number } = { "--i": index };
  const offset = useCallback(() => (native ? 0 : index - clock.position), [index, clock, native]);
  const extra = useMemo(
    () => (index === LAST ? <EndActions onReplay={onReplay} /> : undefined),
    [index, onReplay],
  );
  return (
    <section
      style={style}
      className={css.scene}
      data-tone={TONES[index]}
      data-current={current}
      data-native={native}
      inert={!current}
      aria-roledescription="slide"
      aria-label={`${index + 1} of ${TONES.length}`}
    >
      <div className={css.fringe} aria-hidden="true" />
      <div className={css.sheet}>
        <div className={css.column}>
          <SceneOffset.Provider value={offset}>
            <PosterStill.Provider value={native ? index : null}>
              <ActivePoster.Provider value={current}>
                <Poster index={index} extra={extra} />
              </ActivePoster.Provider>
            </PosterStill.Provider>
          </SceneOffset.Provider>
        </div>
      </div>
    </section>
  );
}

function Segment({ index, state }: { index: number; state?: string }) {
  const pin = useCallback(
    (node: HTMLElement | null) => node?.style.setProperty("--k", String(index)),
    [index],
  );
  return (
    <span className={css.segment}>
      <i ref={pin} data-state={state} />
    </span>
  );
}

interface ProgressProps {
  /** The tone of whichever poster is under the bar right now. */
  tone: Tone | undefined;
  /** Tap shell: the poster on screen, its segment running a timer. Omit to scrub with --p. */
  timed?: { current: number; onDone: () => void };
  hidden?: boolean;
}

/** One segment per poster across the top, coloured to read on the poster beneath it. */
export function Progress({ tone, timed, hidden }: ProgressProps) {
  const done = timed?.onDone;
  return (
    <div className={css.chrome} data-tone={tone} data-hidden={hidden} aria-hidden="true">
      <div className={css.segments}>
        {STOPS.map((stop) => {
          if (!timed) return <Segment key={stop} index={stop} />;
          if (stop !== timed.current || stop === LAST) {
            return (
              <Segment key={stop} index={stop} state={stop <= timed.current ? "done" : "todo"} />
            );
          }
          return (
            <span key={`${stop}-now`} className={css.segment}>
              <i data-state="now" onAnimationEnd={done} />
            </span>
          );
        })}
      </div>
    </div>
  );
}
