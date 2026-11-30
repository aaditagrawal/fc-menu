import type { CSSProperties } from "react";
import css from "./art.module.css";
import type { RotiShade } from "./story";

interface GlyphProps {
  className?: string;
}

/** Cascade position for the entrance animations in art.module.css. */
const STEP: readonly CSSProperties[] = Array.from({ length: 20 }, (_, index) => ({
  animationDelay: `${index * 60 + 120}ms`,
}));

function cls(...names: Array<string | undefined>): string {
  return names.filter(Boolean).join(" ");
}

function round(value: number) {
  return Math.round(value * 10) / 10;
}

function spiral(cx: number, cy: number, turns: number, maxRadius: number): string {
  const steps = Math.round(turns * 28);
  const points: string[] = [];
  for (let step = 0; step <= steps; step += 1) {
    const progress = step / steps;
    const angle = progress * turns * Math.PI * 2;
    const radius = 2 + progress * (maxRadius - 2);
    const x = (cx + Math.cos(angle) * radius).toFixed(2);
    const y = (cy + Math.sin(angle) * radius).toFixed(2);
    points.push(`${step === 0 ? "M" : "L"}${x} ${y}`);
  }
  return points.join(" ");
}

const JALEBI_PATH = spiral(50, 50, 3.25, 36);
const SWIRL_PATH = spiral(50, 52, 2.25, 20);
const SPARKLE = "M0 -6 L1.6 -1.6 L6 0 L1.6 1.6 L0 6 L-1.6 1.6 L-6 0 L-1.6 -1.6 Z";

export function ThaliGlyph({ className }: GlyphProps) {
  return (
    <svg viewBox="0 0 100 100" className={cls(css.glyph, className)} aria-hidden="true">
      <circle cx="50" cy="50" r="46" className={css.paper} />
      <circle cx="50" cy="50" r="40" className={css.faint} />
      <g className={css.spin}>
        <circle cx="50" cy="24" r="10" className={cls(css.rose, css.pop)} style={STEP[0]} />
        <circle cx="76" cy="50" r="10" className={cls(css.yellow, css.pop)} style={STEP[1]} />
        <circle cx="50" cy="76" r="10" className={cls(css.ink, css.pop)} style={STEP[2]} />
        <circle cx="24" cy="50" r="10" className={cls(css.paper, css.pop)} style={STEP[3]} />
        <circle cx="50" cy="50" r="12" className={cls(css.paper, css.pop)} style={STEP[4]} />
        <path d="M44 50 h12 M50 44 v12" className={css.faint} />
      </g>
    </svg>
  );
}

export function PlateStackGlyph({ className }: GlyphProps) {
  return (
    <svg viewBox="0 0 100 100" className={cls(css.glyph, className)} aria-hidden="true">
      {[0, 1, 2, 3, 4, 5].map((plate) => (
        <ellipse
          key={plate}
          cx="50"
          cy={86 - plate * 13}
          rx="40"
          ry="9"
          className={cls(plate === 5 ? css.rose : css.paper, css.drop)}
          style={STEP[plate]}
        />
      ))}
    </svg>
  );
}

export function CurdGlyph({ className }: GlyphProps) {
  return (
    <svg viewBox="0 0 100 100" className={cls(css.glyph, className)} aria-hidden="true">
      <circle cx="50" cy="52" r="42" className={css.paper} />
      <circle cx="50" cy="52" r="33" className={css.faint} />
      <path d={SWIRL_PATH} pathLength={1} className={cls(css.faint, css.draw)} />
      <g className={css.bob}>
        <circle cx="68" cy="36" r="13" className={cls(css.rose, css.pop)} style={STEP[4]} />
        <circle cx="64" cy="33" r="2.4" className={cls(css.yellow, css.pop)} style={STEP[6]} />
        <circle cx="72" cy="40" r="2" className={cls(css.yellow, css.pop)} style={STEP[7]} />
      </g>
    </svg>
  );
}

interface RotiFanProps extends GlyphProps {
  shades: readonly RotiShade[];
}

export function RotiFanGlyph({ className, shades }: RotiFanProps) {
  const last = Math.max(1, shades.length - 1);
  return (
    <svg viewBox="0 0 100 100" className={cls(css.glyph, className)} aria-hidden="true">
      {shades.map((shade, index) => {
        const progress = index / last;
        const angle = Math.PI * (1.08 - progress * 1.16);
        return (
          <circle
            key={shade.label}
            cx={round(50 + Math.cos(angle) * 30)}
            cy={round(66 - Math.sin(angle) * 30)}
            r="17"
            fill={shade.hex}
            className={cls(css.shade, css.pop)}
            style={STEP[index]}
          />
        );
      })}
    </svg>
  );
}

export function HandiGlyph({ className }: GlyphProps) {
  return (
    <svg viewBox="0 0 100 100" className={cls(css.glyph, className)} aria-hidden="true">
      <path d="M20 50 Q14 90 50 90 Q86 90 80 50 Z" className={css.yellow} />
      <path d="M30 66 Q50 74 70 66" className={css.faint} />
      <rect x="14" y="43" width="72" height="9" rx="4.5" className={css.paper} />
      <g className={css.bob}>
        <path d="M26 43 Q50 16 74 43 Z" className={css.rose} />
        <circle cx="50" cy="24" r="4.5" className={css.ink} />
      </g>
    </svg>
  );
}

export function MoonGlyph({ className }: GlyphProps) {
  return (
    <svg viewBox="0 0 100 100" className={cls(css.glyph, className)} aria-hidden="true">
      <path d="M58 12 A40 40 0 1 0 90 62 A31 31 0 1 1 58 12 Z" className={css.yellow} />
      <g transform="translate(78 24)">
        <path d={SPARKLE} className={cls(css.ink, css.twinkle)} />
      </g>
      <g transform="translate(64 44) scale(0.6)">
        <path d={SPARKLE} className={cls(css.ink, css.twinkle)} style={STEP[4]} />
      </g>
      <g transform="translate(90 46) scale(0.5)">
        <path d={SPARKLE} className={cls(css.ink, css.twinkle)} style={STEP[9]} />
      </g>
      <path
        d="M30 80 Q30 62 46 58 Q46 76 30 80 Z"
        className={cls(css.rose, css.pop)}
        style={STEP[3]}
      />
    </svg>
  );
}

export function ConeGlyph({ className }: GlyphProps) {
  return (
    <svg viewBox="0 0 100 100" className={cls(css.glyph, className)} aria-hidden="true">
      <path d="M30 48 L70 48 L50 96 Z" className={css.yellow} />
      <path d="M38 48 L56 82 M50 48 L61 70 M62 48 L44 82 M50 48 L39 70" className={css.faint} />
      <g className={css.bob}>
        <circle cx="50" cy="32" r="24" className={cls(css.rose, css.drop)} />
        <path d="M34 26 Q38 14 50 13" className={css.faint} />
        <circle cx="58" cy="22" r="2" className={cls(css.yellow, css.pop)} style={STEP[5]} />
        <circle cx="44" cy="38" r="2" className={cls(css.paper, css.pop)} style={STEP[6]} />
        <circle cx="62" cy="38" r="2" className={cls(css.paper, css.pop)} style={STEP[7]} />
      </g>
    </svg>
  );
}

export function JalebiGlyph({ className }: GlyphProps) {
  return (
    <svg viewBox="0 0 100 100" className={cls(css.glyph, className)} aria-hidden="true">
      <path d={JALEBI_PATH} pathLength={1} className={cls(css.jalebiBack, css.draw)} />
      <path d={JALEBI_PATH} pathLength={1} className={cls(css.jalebiFront, css.draw)} />
    </svg>
  );
}

export function MugGlyph({ className }: GlyphProps) {
  return (
    <svg viewBox="0 0 100 100" className={cls(css.glyph, className)} aria-hidden="true">
      <path d="M70 52 h6 a11 11 0 0 1 0 22 h-6" className={css.line} />
      <rect x="22" y="40" width="50" height="50" rx="9" className={css.paper} />
      <path d="M22 54 h50 v27 a9 9 0 0 1 -9 9 h-32 a9 9 0 0 1 -9 -9 Z" className={css.yellow} />
      {[36, 47, 58].map((x, index) => (
        <path
          key={x}
          d={`M${x} 32 q-5 -6 0 -12 q5 -6 0 -12`}
          pathLength={1}
          className={cls(css.line, css.steam)}
          style={STEP[index]}
        />
      ))}
    </svg>
  );
}

interface OrbitProps extends GlyphProps {
  count: number;
}

const ORBIT_FILLS = [css.rose, css.yellow, css.ink, css.paper];

export function FeastGlyph({ className, count }: OrbitProps) {
  return (
    <svg viewBox="0 0 100 100" className={cls(css.glyph, className)} aria-hidden="true">
      <circle cx="50" cy="50" r="20" className={css.paper} />
      <circle cx="50" cy="50" r="14" className={css.faint} />
      <g className={css.spin}>
        {Array.from({ length: count }, (_, index) => {
          const angle = (index / count) * Math.PI * 2 - Math.PI / 2;
          return (
            <circle
              key={index}
              cx={round(50 + Math.cos(angle) * 38)}
              cy={round(50 + Math.sin(angle) * 38)}
              r="5.6"
              className={cls(ORBIT_FILLS[index % ORBIT_FILLS.length], css.pop)}
              style={STEP[index]}
            />
          );
        })}
      </g>
    </svg>
  );
}
