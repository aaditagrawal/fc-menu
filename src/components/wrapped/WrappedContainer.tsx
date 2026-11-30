"use client";

import { useCallback, useRef, useState } from "react";
import * as stylex from "@stylexjs/stylex";
import { sxc } from "@/lib/utils";

const styles = stylex.create({
  // Was `hidden sm:flex`. Note: like the original Tailwind utilities, this
  // loses to the unlayered `.nav-dots { display: flex }` rule in wrapped.css.
  navDisplay: {
    display: {
      default: "none",
      "@media (min-width: 640px)": "flex",
    },
  },
});

interface WrappedContainerProps {
  children: React.ReactNode;
  slideCount: number;
}

export function WrappedContainer({ children, slideCount }: WrappedContainerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeSlide, setActiveSlide] = useState(0);

  const attachScroller = useCallback(
    (container: HTMLDivElement | null) => {
      containerRef.current = container;
      if (!container) return;
      const handleKeyDown = (e: KeyboardEvent) => {
        const activeSlide = Math.round(container.scrollTop / Math.max(1, container.clientHeight));

        if (e.key === "ArrowDown" || e.key === " ") {
          e.preventDefault();
          const nextSlide = Math.min(activeSlide + 1, slideCount - 1);
          container.scrollTo({
            top: nextSlide * container.clientHeight,
            behavior: "smooth",
          });
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          const prevSlide = Math.max(activeSlide - 1, 0);
          container.scrollTo({
            top: prevSlide * container.clientHeight,
            behavior: "smooth",
          });
        }
      };

      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    },
    [slideCount],
  );

  const scrollToSlide = (index: number) => {
    const container = containerRef.current;
    if (!container) return;
    container.scrollTo({
      top: index * container.clientHeight,
      behavior: "smooth",
    });
  };

  return (
    <>
      <div
        ref={attachScroller}
        onScroll={(event) =>
          setActiveSlide(
            Math.round(
              event.currentTarget.scrollTop / Math.max(1, event.currentTarget.clientHeight),
            ),
          )
        }
        className="wrapped-container"
      >
        {children}
      </div>

      {/* Navigation dots */}
      <div {...sxc("nav-dots", styles.navDisplay)}>
        {Array.from({ length: slideCount }).map((_, i) => (
          <button
            key={i}
            className={`nav-dot ${i === activeSlide ? "active" : ""}`}
            onClick={() => scrollToSlide(i)}
            aria-label={`Go to slide ${i + 1}`}
          />
        ))}
      </div>
    </>
  );
}
