"use client";

import { type CSSProperties, useCallback, useRef, useState } from "react";
import { TONES } from "../mix/posters";
import shared from "../shared.module.css";
import mix from "../mix/mix.module.css";
import { LAST, Progress, Scene, aimedAtControl, prefersStill, useDeckClock } from "./deck";
import css from "./scroll.module.css";

export function ScrollDeck() {
  const scroller = useRef<HTMLDivElement>(null);
  const destination = useRef<number | null>(null);
  const press = useRef<{ x: number; y: number } | null>(null);
  const [current, setCurrent] = useState(0);
  const clock = useDeckClock();

  const jump = useCallback((index: number) => {
    const el = scroller.current;
    if (!el) return;
    const target = Math.max(0, Math.min(LAST, index));
    destination.current = target;
    const top = target * el.clientHeight;
    el.scrollTo({
      top,
      behavior:
        prefersStill() || Math.abs(el.scrollTop - top) > el.clientHeight * 2 ? "instant" : "smooth",
    });
  }, []);

  const step = useCallback(
    (direction: number) => {
      const el = scroller.current;
      if (el) jump((destination.current ?? Math.round(el.scrollTop / el.clientHeight)) + direction);
    },
    [jump],
  );

  const replay = useCallback(() => {
    jump(0);
    scroller.current?.focus({ preventScroll: true });
  }, [jump]);

  const attachScroller = useCallback(
    (el: HTMLDivElement | null) => {
      scroller.current = el;
      if (!el) return;
      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.intersectionRatio >= 0.5 && entry.target instanceof HTMLElement)
              setCurrent(Number(entry.target.dataset.index));
          }
        },
        { root: el, threshold: [0.5] },
      );
      for (const slide of el.children) observer.observe(slide);
      const onKey = (event: KeyboardEvent) => {
        if (event.altKey || event.ctrlKey || event.metaKey || aimedAtControl(event)) return;
        switch (event.key) {
          case "ArrowRight":
          case "ArrowDown":
          case "PageDown":
            step(1);
            break;
          case "ArrowLeft":
          case "ArrowUp":
          case "PageUp":
            step(-1);
            break;
          case " ":
            step(event.shiftKey ? -1 : 1);
            break;
          case "Home":
            jump(0);
            break;
          case "End":
            jump(LAST);
            break;
          default:
            return;
        }
        event.preventDefault();
      };
      window.addEventListener("keydown", onKey);
      return () => {
        observer.disconnect();
        window.removeEventListener("keydown", onKey);
      };
    },
    [jump, step],
  );

  const progressStyle: CSSProperties & { "--p": number } = { "--p": current };
  return (
    <div className={`${shared.root} ${mix.root}`}>
      <div
        ref={attachScroller}
        className={css.scroller}
        tabIndex={-1}
        aria-roledescription="carousel"
        aria-label="The Indian Kitchen Wrapped 2026"
        onWheel={() => {
          destination.current = null;
        }}
        onPointerDown={(event) => {
          press.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerCancel={() => {
          press.current = null;
          destination.current = null;
        }}
        onClick={(event) => {
          const start = press.current;
          press.current = null;
          if (
            !start ||
            event.button !== 0 ||
            (event.target instanceof Element && event.target.closest("a,button")) ||
            Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10 ||
            window.getSelection()?.toString()
          )
            return;
          const bounds = event.currentTarget.getBoundingClientRect();
          step(event.clientX < bounds.left + bounds.width / 2 ? -1 : 1);
        }}
      >
        {TONES.map((_, index) => (
          <div key={index} className={css.stop} data-index={index}>
            <Scene
              index={index}
              clock={clock}
              current={index === current}
              onReplay={replay}
              native
            />
          </div>
        ))}
      </div>
      <div style={progressStyle}>
        <Progress tone={TONES[current]} />
      </div>
    </div>
  );
}
