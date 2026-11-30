"use client";

import { useCallback, useState } from "react";
import * as stylex from "@stylexjs/stylex";
import { sxc } from "@/lib/utils";

const styles = stylex.create({
  mono: {
    fontFamily: "var(--font-mono)",
  },
});

interface StatNumberProps {
  value: number;
  suffix?: string;
  prefix?: string;
  /** wrapped.css classes only (e.g. "accent-rose") */
  className?: string;
  style?: stylex.StyleXStyles;
  duration?: number;
}

export function StatNumber({
  value,
  suffix,
  prefix,
  className,
  style,
  duration = 800,
}: StatNumberProps) {
  const [displayValue, setDisplayValue] = useState(0);
  const attachCounter = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return;
      let frame = 0;
      const observer = new IntersectionObserver(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          observer.disconnect();
          const startTime = performance.now();
          const startValue = 0;
          const endValue = value;

          const animate = (currentTime: number) => {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);

            // Easing function: easeOutExpo
            const easeProgress = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
            const currentValue = Math.floor(startValue + (endValue - startValue) * easeProgress);

            setDisplayValue(currentValue);

            if (progress < 1) {
              frame = requestAnimationFrame(animate);
            }
          };

          frame = requestAnimationFrame(animate);
        },
        { threshold: 0.5 },
      );
      observer.observe(node);
      return () => {
        observer.disconnect();
        cancelAnimationFrame(frame);
      };
    },
    [value, duration],
  );

  return (
    <div
      ref={attachCounter}
      {...sxc(["stat-number", className].filter(Boolean).join(" "), styles.mono, style)}
    >
      {prefix}
      {displayValue.toLocaleString()}
      {suffix}
    </div>
  );
}
