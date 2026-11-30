"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import {
  INTRO_MS,
  LAST,
  Progress,
  Scene,
  aimedAtControl,
  bezier,
  introEase,
  placeDeck,
  prefersStill,
  tween,
  useDeckClock,
} from "../scroll/deck";
import { TONES } from "./posters";
import shared from "../shared.module.css";
import css from "./mix.module.css";

/** One step of the deck: a slow lift-off, a quick middle and a long, soft landing. */
const STEP_MS = 1050;
const stepEase = bezier(0.55, 0, 0.1, 1);
/** Turning back mid-step is already moving, so it only needs the landing. */
const turnEase = bezier(0.2, 0.55, 0.1, 1);
/** A press longer than this is a hold (pause), not a tap. */
const HOLD_MS = 320;

/**
 * The tap shell: the same scenes as the scroll shell, but the deck position is tweened from one
 * poster to the next. Going back runs the very same tween in reverse.
 */
export function MixDeck() {
  const deckRef = useRef<HTMLDivElement>(null);
  const clock = useDeckClock();
  const [current, setCurrent] = useState(0);
  const [pair, setPair] = useState<number | null>(null);
  const [top, setTop] = useState(-1);
  const [held, setHeld] = useState(false);
  const motion = useRef({
    position: 0,
    from: 0,
    to: 0,
    intro: 0,
    moving: false,
    pressedAt: 0,
    stop: () => {},
    stopIntro: () => {},
  });

  const apply = useCallback(() => {
    const state = motion.current;
    const position = state.position - state.intro;
    placeDeck(deckRef.current, clock, position);
    setTop(Math.min(LAST, Math.floor(position + 0.38)));
  }, [clock]);

  const settle = useCallback(() => {
    const state = motion.current;
    state.moving = false;
    state.position = state.to;
    apply();
    setPair(null);
  }, [apply]);

  const go = useCallback(
    (target: number) => {
      const state = motion.current;
      const next = Math.max(0, Math.min(LAST, target));
      const turning = state.moving && next === state.from;
      state.stop();
      if (state.moving && !turning) settle();
      const start = state.position;
      if (next === start) return;
      setCurrent(next);
      if (Math.abs(next - start) > 1) {
        // Far jumps cut straight to the poster.
        state.moving = false;
        state.position = next;
        state.from = next;
        state.to = next;
        setPair(null);
        apply();
        return;
      }
      state.from = turning ? state.to : Math.round(start);
      state.to = next;
      state.moving = true;
      setPair(Math.min(Math.floor(start), next));
      const ease = turning ? turnEase : stepEase;
      // Reduced motion keeps only a short cross-fade.
      const length = prefersStill() ? 320 : STEP_MS * Math.max(0.45, Math.abs(next - start));
      state.stop = tween(
        length,
        (progress) => {
          state.position = start + (next - start) * ease(progress);
          apply();
        },
        settle,
      );
    },
    [apply, settle],
  );

  const playIntro = useCallback(() => {
    const state = motion.current;
    state.stopIntro();
    if (prefersStill()) {
      state.intro = 0;
      apply();
      return;
    }
    state.intro = 1;
    apply();
    state.stopIntro = tween(INTRO_MS, (progress) => {
      state.intro = 1 - introEase(progress);
      apply();
    });
  }, [apply]);

  const mountDeck = useCallback(
    (node: HTMLDivElement | null) => {
      deckRef.current = node;
      if (!node) return;
      const state = motion.current;
      playIntro();
      return () => {
        state.stop();
        state.stopIntro();
      };
    },
    [playIntro],
  );

  const handleReplay = useCallback(() => {
    const state = motion.current;
    state.stop();
    state.moving = false;
    state.position = 0;
    state.from = 0;
    state.to = 0;
    setCurrent(0);
    setPair(null);
    playIntro();
  }, [playIntro]);

  const handleTap = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (performance.now() - motion.current.pressedAt > HOLD_MS) return;
      const box = event.currentTarget.getBoundingClientRect();
      go(current + (event.clientX - box.left < box.width * 0.3 ? -1 : 1));
    },
    [current, go],
  );
  const handlePress = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    motion.current.pressedAt = performance.now();
    setHeld(true);
  }, []);
  const handleRelease = useCallback(() => setHeld(false), []);
  const handleTimer = useCallback(() => go(current + 1), [current, go]);

  const bindKeys = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return;
      const onKey = (event: KeyboardEvent) => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const key = event.key;
        if ((key === " " || key === "Enter") && aimedAtControl(event)) return;
        let target: number | null = null;
        if (key === "ArrowRight" || key === "ArrowDown" || key === " " || key === "PageDown") {
          target = current + (event.shiftKey && key === " " ? -1 : 1);
        } else if (key === "ArrowLeft" || key === "ArrowUp" || key === "PageUp") {
          target = current - 1;
        } else if (key === "Home") target = 0;
        else if (key === "End") target = LAST;
        if (target === null) return;
        event.preventDefault();
        go(target);
      };
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    },
    [current, go],
  );

  // Both posters are needed only during a transition.
  const low = pair ?? current;
  const mounted = pair !== null && low < LAST ? [low, low + 1] : [low];
  const timer = useMemo(() => ({ current, onDone: handleTimer }), [current, handleTimer]);

  return (
    <div
      ref={bindKeys}
      className={`${shared.root} ${css.root}`}
      data-held={held}
      aria-roledescription="carousel"
      aria-label="The Indian Kitchen Wrapped 2026"
      onClick={handleTap}
      onPointerDown={handlePress}
      onPointerUp={handleRelease}
      onPointerCancel={handleRelease}
      onPointerLeave={handleRelease}
    >
      <div ref={mountDeck} className={css.deck}>
        {mounted.map((index) => (
          <Scene
            key={index}
            index={index}
            clock={clock}
            current={index === current}
            onReplay={handleReplay}
          />
        ))}
      </div>
      <Progress tone={TONES[top]} timed={timer} hidden={held} />
    </div>
  );
}
