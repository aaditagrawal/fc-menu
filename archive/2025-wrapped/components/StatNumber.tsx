"use client";

import { useCallback, useState } from "react";
import { cn } from "@/lib/utils";

interface StatNumberProps {
  value: number;
  suffix?: string;
  prefix?: string;
  className?: string;
  duration?: number;
}

export function StatNumber({ value, suffix, prefix, className, duration = 1500 }: StatNumberProps) {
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
    <div ref={attachCounter} className={cn("stat-number font-mono", className)}>
      {prefix}
      {displayValue.toLocaleString()}
      {suffix}
    </div>
  );
}
