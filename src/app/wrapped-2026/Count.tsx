"use client";

import { useCallback, useMemo } from "react";
import shared from "./shared.module.css";

interface CountProps {
  value: number;
  /** Timed mode only: the roll runs each time this turns true. */
  active?: boolean;
  className?: string;
  /**
   * Follow the `--roll` custom property (0 to 1) of an ancestor instead of a clock, so the digits
   * scrub with the deck and run backwards when it does.
   */
  scrub?: boolean;
}

const format = (value: number) => value.toLocaleString("en-US");

interface Glyph {
  key: string;
  text: string;
  /** Digits counted from the right, 0 for units; -1 for separators. */
  place: number;
}

function glyphs(text: string) {
  const list: Glyph[] = [];
  let place = text.replaceAll(/\D/g, "").length;
  for (const char of text) {
    const digit = char >= "0" && char <= "9";
    if (digit) place -= 1;
    list.push({ key: `${list.length}${char}`, text: char, place: digit ? place : -1 });
  }
  return list;
}

/** One odometer wheel: spins up from 0, the units wheel lapping twice, and stops on its digit. */
function Wheel({ digit, place }: { digit: number; place: number }) {
  const laps = place === 0 ? 2 : place === 1 ? 1 : 0;
  const steps = laps * 10 + digit;
  const faces = useMemo(
    () => Array.from({ length: steps + 1 }, (_, step) => ({ key: step, text: String(step % 10) })),
    [steps],
  );
  const wind = useCallback(
    (node: HTMLSpanElement | null) => {
      node?.style.setProperty("--n", String(steps));
      node?.style.setProperty("--place", String(place));
    },
    [steps, place],
  );
  return (
    <span className={shared.wheel}>
      <span className={shared.wheelGhost}>{digit}</span>
      <span className={shared.wheelFaces} ref={wind}>
        {faces.map((face) => (
          <span key={face.key}>{face.text}</span>
        ))}
      </span>
    </span>
  );
}

/** A number that rolls into place like an odometer; only transforms move, never the text. */
export function Count({ value, active = true, className, scrub = false }: CountProps) {
  const text = format(value);
  const list = useMemo(() => glyphs(text), [text]);
  const mode = scrub ? shared.countScrub : active ? shared.countTimed : "";
  return (
    <span className={`${shared.count} ${mode} ${className ?? ""}`}>
      <span className={shared.srOnly}>{text}</span>
      <span aria-hidden="true" key={scrub ? "scrub" : String(active)}>
        {list.map((glyph) =>
          glyph.place < 0 ? (
            <span key={glyph.key}>{glyph.text}</span>
          ) : (
            <Wheel key={glyph.key} digit={Number(glyph.text)} place={glyph.place} />
          ),
        )}
      </span>
    </span>
  );
}
