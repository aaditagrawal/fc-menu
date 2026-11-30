"use client";

import { useCallback, useState } from "react";

interface CountUpProps {
  value: number;
  prefix?: string;
  suffix?: string;
  duration?: number;
  className?: string;
}

export function CountUp({
  value,
  prefix = "",
  suffix = "",
  duration = 750,
  className,
}: CountUpProps) {
  const [display, setDisplay] = useState<number>(value);

  const animate = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return;
      const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (prefersReduced) {
        setDisplay(value);
        return;
      }

      let rafId = 0;
      const start = performance.now();

      const tick = (now: number) => {
        const progress = Math.min(1, (now - start) / duration);
        const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
        setDisplay(Math.round(value * eased));
        if (progress < 1) {
          rafId = requestAnimationFrame(tick);
        }
      };

      rafId = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(rafId);
    },
    [value, duration],
  );

  return (
    <div ref={animate} className={className}>
      {prefix}
      {display.toLocaleString()}
      {suffix}
    </div>
  );
}
