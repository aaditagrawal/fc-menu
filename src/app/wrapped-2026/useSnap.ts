"use client";

import { useCallback, useRef, useState } from "react";

/** Tracks which full-height snap section a vertical scroller is resting on. */
export function useSnap(count: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  const goTo = useCallback(
    (target: number) => {
      const el = ref.current;
      if (!el) return;
      const clamped = Math.max(0, Math.min(count - 1, target));
      el.scrollTo({ top: clamped * el.clientHeight, behavior: "smooth" });
    },
    [count],
  );

  const attachScroller = useCallback(
    (el: HTMLDivElement | null) => {
      ref.current = el;
      if (!el) return;
      const onScroll = () => {
        const next = Math.round(el.scrollTop / Math.max(1, el.clientHeight));
        setIndex(Math.max(0, Math.min(count - 1, next)));
      };
      el.addEventListener("scroll", onScroll, { passive: true });

      const onKey = (event: KeyboardEvent) => {
        if (event.key === "ArrowDown" || event.key === " " || event.key === "PageDown") {
          event.preventDefault();
          goTo(Math.round(el.scrollTop / Math.max(1, el.clientHeight)) + 1);
        } else if (event.key === "ArrowUp" || event.key === "PageUp") {
          event.preventDefault();
          goTo(Math.round(el.scrollTop / Math.max(1, el.clientHeight)) - 1);
        }
      };
      window.addEventListener("keydown", onKey);
      return () => {
        el.removeEventListener("scroll", onScroll);
        window.removeEventListener("keydown", onKey);
      };
    },
    [goTo, count],
  );

  return { ref: attachScroller, index, goTo };
}
