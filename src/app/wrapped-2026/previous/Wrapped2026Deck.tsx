"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Pause,
  Play,
  RotateCcw,
  Search,
} from "lucide-react";
import type { Wrapped2026Data } from "../types";
import { CountUp } from "./components/CountUp";
import { DishSearchModal } from "./components/DishSearchModal";
import { renderWrappedPosterPng } from "./components/SummaryPosterPng";
import styles from "./wrapped2026.module.css";

interface Wrapped2026DeckProps {
  data: Wrapped2026Data;
}

const SLIDE_THEMES = [
  styles.themeIntro,
  styles.themeScale,
  styles.themeStaple,
  styles.themeVariety,
  styles.themeRoti,
  styles.themeSweets,
  styles.themeWeekdays,
  styles.themeBiryani,
  styles.themeFeast,
  styles.themeDrinks,
  styles.themeTypos,
  styles.themeJain,
  styles.themeFinale,
] as const;

const TOTAL_SLIDES = SLIDE_THEMES.length;

const MARQUEE_TEXT =
  "MASALA DOSA  /  BEETROOT CHAPATHI  /  ICE CREAM  /  HOT BOOST  /  PANEER TIKKA  /  LEMOMON THYME PULAO  /  JALEBI  /  PLAIN CURD & PICKLE  /  ";

function MetricBar({ value, max, fill }: { value: number; max: number; fill: string }) {
  const width = Math.max(8, Math.round((value / Math.max(1, max)) * 300));
  return (
    <svg viewBox="0 0 300 10" className={styles.barSvg} aria-hidden="true">
      <rect width="300" height="10" rx="5" fill="rgba(255,255,255,0.16)" />
      <rect width={width} height="10" rx="5" fill={fill} />
    </svg>
  );
}

export function Wrapped2026Deck({ data }: Wrapped2026DeckProps) {
  const [index, setIndex] = useState<number>(0);
  const [autoPlay, setAutoPlay] = useState<boolean>(false);
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  const goNext = useCallback(() => {
    setIndex((prev) => Math.min(TOTAL_SLIDES - 1, prev + 1));
  }, []);

  const goPrev = useCallback(() => {
    setIndex((prev) => Math.max(0, prev - 1));
  }, []);

  const handleRestart = useCallback(() => {
    setIndex(0);
    setAutoPlay(false);
  }, []);

  const handleJump = useCallback((event: React.MouseEvent<HTMLButtonElement>) => {
    const target = Number(event.currentTarget.dataset.slide);
    if (!Number.isNaN(target) && target >= 0 && target < TOTAL_SLIDES) {
      setIndex(target);
    }
  }, []);

  const handleToggleAuto = useCallback(() => {
    setAutoPlay((prev) => !prev);
  }, []);

  const handleOpenSearch = useCallback(() => {
    setAutoPlay(false);
    setSearchOpen(true);
  }, []);

  const handleCloseSearch = useCallback(() => {
    setSearchOpen(false);
  }, []);

  const handleDownloadPoster = useCallback(() => {
    const pngUrl = renderWrappedPosterPng(data);
    if (!pngUrl) return;
    const link = document.createElement("a");
    link.href = pngUrl;
    link.download = "fc2-wrapped-2026.png";
    link.click();
  }, [data]);

  const handleTouchStart = useCallback((event: React.TouchEvent<HTMLDivElement>) => {
    const touch = event.touches[0];
    if (!touch) return;
    touchStartX.current = touch.clientX;
    touchStartY.current = touch.clientY;
  }, []);

  const handleTouchEnd = useCallback(
    (event: React.TouchEvent<HTMLDivElement>) => {
      if (searchOpen) return;
      const touch = event.changedTouches[0];
      if (!touch || touchStartX.current === null || touchStartY.current === null) return;
      const dx = touch.clientX - touchStartX.current;
      const dy = touch.clientY - touchStartY.current;
      touchStartX.current = null;
      touchStartY.current = null;
      if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy)) return;
      if (dx < 0) goNext();
      else goPrev();
    },
    [goNext, goPrev, searchOpen],
  );

  // Keyboard navigation
  const bindKeys = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return;
      const onKeyDown = (event: KeyboardEvent) => {
        if (searchOpen) {
          if (event.key === "Escape") setSearchOpen(false);
          return;
        }
        if (event.key === "ArrowRight" || event.key === "ArrowDown" || event.key === " ") {
          event.preventDefault();
          setIndex((prev) => Math.min(TOTAL_SLIDES - 1, prev + 1));
        } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
          event.preventDefault();
          setIndex((prev) => Math.max(0, prev - 1));
        }
      };
      window.addEventListener("keydown", onKeyDown);
      return () => window.removeEventListener("keydown", onKeyDown);
    },
    [searchOpen],
  );

  // Optional auto-play timer (stops cleanly on final slide)
  const scheduleAdvance = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return;
      if (!autoPlay || searchOpen) return;
      const timer = window.setInterval(() => {
        setIndex((prev) => {
          if (prev >= TOTAL_SLIDES - 1) {
            setAutoPlay(false);
            return prev;
          }
          return prev + 1;
        });
      }, 6500);
      return () => window.clearInterval(timer);
    },
    [autoPlay, searchOpen],
  );

  const themeClass = SLIDE_THEMES[index] ?? styles.themeIntro;
  const { meta, biryaniChronicle, biggestMeal, jainUniverse, multiverse, rotiPalette, weekdays } =
    data;
  const topRotis = rotiPalette.filter((r) => r.id !== "plain").slice(0, 8);
  const topDrinks = multiverse.drinks.slice(0, 5);
  const maxDrink = Math.max(1, ...topDrinks.map((d) => d.count));

  return (
    <div
      ref={bindKeys}
      className={`${styles.stage} ${themeClass}`}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div ref={scheduleAdvance} className={styles.ambientGlow} aria-hidden="true" />

      {index === 0 && (
        <div className={styles.marqueeWrap} aria-hidden="true">
          <div className={styles.marqueeTrack}>
            {MARQUEE_TEXT}
            {MARQUEE_TEXT}
          </div>
        </div>
      )}

      {/* Story Progress & Top HUD */}
      <header className={styles.topHud}>
        <div className={styles.progressTrack} role="tablist" aria-label="Wrapped slides">
          {SLIDE_THEMES.map((themeKey, i) => {
            const stateClass =
              i === index
                ? styles.progressSegmentActive
                : i < index
                  ? styles.progressSegmentDone
                  : "";
            return (
              <button
                key={themeKey}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={`Slide ${i + 1} of ${TOTAL_SLIDES}`}
                data-slide={i}
                onClick={handleJump}
                className={`${styles.progressSegment} ${stateClass}`}
              />
            );
          })}
        </div>

        <div className={styles.hudRow}>
          <div className={styles.hudGroup}>
            <Link href="/" className={styles.hudBtn}>
              <ArrowLeft size={13} aria-hidden="true" />
              Menu
            </Link>
            <span className={styles.hudCounter}>
              {String(index + 1).padStart(2, "0")} / {TOTAL_SLIDES}
            </span>
          </div>

          <div className={styles.hudGroup}>
            <button
              type="button"
              onClick={handleOpenSearch}
              className={styles.hudBtn}
              aria-label="Search any 2026 dish"
            >
              <Search size={13} aria-hidden="true" />
              Find dish
            </button>
            <button
              type="button"
              onClick={handleToggleAuto}
              className={styles.hudBtn}
              aria-pressed={autoPlay}
            >
              {autoPlay ? (
                <Pause size={13} aria-hidden="true" />
              ) : (
                <Play size={13} aria-hidden="true" />
              )}
              {autoPlay ? "Pause" : "Auto"}
            </button>
          </div>
        </div>
      </header>

      {/* Active Story Slide */}
      <main className={styles.slideViewport}>
        <div key={index} className={styles.slideInner}>
          {/* SLIDE 01: INTRO */}
          {index === 0 && (
            <>
              <span className={`${styles.kickerPill} ${styles.stagger1}`}>
                Food Court 2 / Manipal / 2026
              </span>
              <h1 className={`${styles.heroTitle} ${styles.stagger2}`}>
                FC2 <span className={styles.heroAccent}>Wrapped</span>
                <br />
                2026
              </h1>
              <p className={`${styles.setupLine} ${styles.stagger3}`}>
                Feb 2 to Nov 29. Two semesters, {meta.normalWeeks} weeks, and every single meal that
                kept campus standing.
              </p>
              <div className={`${styles.ctaRow} ${styles.stagger4}`}>
                <button type="button" onClick={goNext} className={styles.ctaPrimary}>
                  Unwrap 2026
                  <ArrowRight size={17} aria-hidden="true" />
                </button>
              </div>
            </>
          )}

          {/* SLIDE 02: TOTAL SCALE */}
          {index === 1 && (
            <>
              <span className={`${styles.kickerPill} ${styles.stagger1}`}>
                First, the big number
              </span>
              <p className={`${styles.setupLine} ${styles.stagger1}`}>
                This year, the kitchen clocked in for
              </p>
              <CountUp value={meta.totalMeals} className={styles.giantNumber} />
              <div className={`${styles.giantUnit} ${styles.stagger2}`}>
                Meals served across {meta.normalDays} days
              </div>
              <div className={`${styles.grid4} ${styles.stagger3}`}>
                <div className={styles.miniCard}>
                  <span className={styles.miniNum}>266</span>
                  <span className={styles.miniLabel}>Breakfasts</span>
                </div>
                <div className={styles.miniCard}>
                  <span className={styles.miniNum}>273</span>
                  <span className={styles.miniLabel}>Lunches</span>
                </div>
                <div className={styles.miniCard}>
                  <span className={styles.miniNum}>273</span>
                  <span className={styles.miniLabel}>Snacks</span>
                </div>
                <div className={styles.miniCard}>
                  <span className={styles.miniNum}>273</span>
                  <span className={styles.miniLabel}>Dinners</span>
                </div>
              </div>
              <p className={`${styles.punchline} ${styles.stagger4}`}>
                {meta.totalDishSlots.toLocaleString()} dish slots plated in total. Plus 7 mysterious
                March mornings where breakfast simply vanished from the schedule.
              </p>
            </>
          )}

          {/* SLIDE 03: THE UNSTOPPABLE CONSTANT */}
          {index === 2 && (
            <>
              <span className={`${styles.kickerPill} ${styles.stagger1}`}>
                Undefeated Hall of Famer
              </span>
              <p className={`${styles.setupLine} ${styles.stagger1}`}>
                Menus changed. Semesters ended. One duo never clocked out.
              </p>
              <h2 className={`${styles.slideHeading} ${styles.stagger2}`}>
                Plain Curd &amp; Pickle
              </h2>
              <CountUp value={meta.curdPickleTax} suffix="x" className={styles.giantNumber} />
              <div className={`${styles.chipCloud} ${styles.stagger3}`}>
                <span className={styles.chip}>Plain Rice: 342x</span>
                <span className={styles.chip}>Butter n Mix Jam: 252x</span>
                <span className={styles.chip}>Tea, Coffee, Hot Milk: 249x</span>
                <span className={styles.chip}>Coconut Chutney: 175x</span>
                <span className={styles.chip}>Cornflakes &amp; Cold Milk: 114x</span>
              </div>
              <p className={`${styles.punchline} ${styles.stagger4}`}>
                Exams, monsoon floods, or festival feasts, the curd bowl held the line every single
                day.
              </p>
            </>
          )}

          {/* SLIDE 04: VARIETY EXPLOSION */}
          {index === 3 && (
            <>
              <span className={`${styles.kickerPill} ${styles.stagger1}`}>Range Check</span>
              <p className={`${styles.setupLine} ${styles.stagger1}`}>
                Think it felt repetitive? FC2 printed
              </p>
              <CountUp value={meta.uniqueExactItems} className={styles.giantNumber} />
              <div className={`${styles.giantUnit} ${styles.stagger2}`}>
                Distinct menu items in 2026
              </div>
              <div className={`${styles.grid3} ${styles.stagger3}`}>
                {multiverse.varieties.slice(0, 6).map((v) => (
                  <div key={v.label} className={styles.miniCard}>
                    <span className={styles.miniNum}>{v.count}</span>
                    <span className={styles.miniLabel}>{v.label}</span>
                  </div>
                ))}
              </div>
              <p className={`${styles.punchline} ${styles.stagger4}`}>
                You could eat something completely new at every single meal for almost two years.
              </p>
            </>
          )}

          {/* SLIDE 05: 12 SHADES OF CHAPATHI */}
          {index === 4 && (
            <>
              <span className={`${styles.kickerPill} ${styles.stagger1}`}>
                Flatbread Chromatics
              </span>
              <h2 className={`${styles.slideHeading} ${styles.stagger1}`}>12 shades of chapathi</h2>
              <p className={`${styles.setupLine} ${styles.stagger2}`}>
                Plain wheat dough was only the warmup. FC2 turned the tawa into a Pantone swatch
                book.
              </p>
              <div className={`${styles.swatchGrid} ${styles.stagger3}`}>
                {topRotis.map((swatch) => (
                  <div key={swatch.id} className={styles.swatchTile}>
                    <svg
                      viewBox="0 0 180 44"
                      className={styles.swatchTop}
                      aria-hidden="true"
                      preserveAspectRatio="none"
                    >
                      <rect width="180" height="44" fill={swatch.swatchHex} />
                    </svg>
                    <div className={styles.swatchInfo}>
                      <span className={styles.swatchTitle}>{swatch.label}</span>
                      <span className={styles.swatchNum}>{swatch.count}x</span>
                    </div>
                  </div>
                ))}
              </div>
              <p className={`${styles.punchline} ${styles.stagger4}`}>
                From shock-pink Beetroot Chapathi (24x) to Curry Leaves (25x) and Mint/Pudina (63x),
                the color wheel never rested.
              </p>
            </>
          )}

          {/* SLIDE 06: SWEET VICTORIES */}
          {index === 5 && (
            <>
              <span className={`${styles.kickerPill} ${styles.stagger1}`}>Sweet Endings</span>
              <h2 className={`${styles.slideHeading} ${styles.stagger1}`}>
                The nights worth sprinting downstairs for
              </h2>
              <div className={`${styles.grid3} ${styles.stagger2}`}>
                <div className={styles.miniCard}>
                  <CountUp value={meta.iceCreamDays} className={styles.miniNum} />
                  <span className={styles.miniLabel}>Ice Cream Nights</span>
                  <span className={styles.miniDetail}>60% landed on Tuesday dinner</span>
                </div>
                <div className={styles.miniCard}>
                  <CountUp value={meta.jalebiDays} className={styles.miniNum} />
                  <span className={styles.miniLabel}>Jalebi Days</span>
                  <span className={styles.miniDetail}>Peak Sunday lunch celebration</span>
                </div>
                <div className={styles.miniCard}>
                  <CountUp value={115} className={styles.miniNum} />
                  <span className={styles.miniLabel}>Cake &amp; Pastry Drops</span>
                  <span className={styles.miniDetail}>Policed strictly to (1 PC)</span>
                </div>
              </div>
              <div className={`${styles.chipCloud} ${styles.stagger3}`}>
                <span className={styles.chipAccent}>Boost Burfi (2x)</span>
                <span className={styles.chipAccent}>Horlicks Burfi (1x)</span>
                <span className={styles.chip}>Pineapple Sheera (14x)</span>
                <span className={styles.chip}>Gulab &amp; Kala Jamun (13x)</span>
                <span className={styles.chip}>Chocolate Fantasy (1x)</span>
                <span className={styles.chip}>Sip-Up (3x)</span>
              </div>
              <p className={`${styles.punchline} ${styles.stagger4}`}>
                Yes, the kitchen really turned both Boost and Horlicks into solid burfi.
              </p>
            </>
          )}

          {/* SLIDE 07: WEEKLY PLOT TWIST */}
          {index === 6 && (
            <>
              <span className={`${styles.kickerPill} ${styles.stagger1}`}>Weekly Plot Twist</span>
              <h2 className={`${styles.slideHeading} ${styles.stagger1}`}>
                Sunday peaked. Saturday went full herbal spa.
              </h2>
              <div className={`${styles.grid2} ${styles.stagger2}`}>
                <div className={styles.miniCardLeft}>
                  <span className={styles.miniLabel}>Sunday / Peak Civilization</span>
                  <span className={styles.miniNum}>100% Dosa</span>
                  <p className={styles.miniDetail}>
                    Every single Masala Dosa morning, 100% of Assorted Sprouts, 70% of Focaccia
                    Bread, and double non-veg at lunch (79%) and dinner (95%).
                  </p>
                </div>
                <div className={styles.miniCardLeft}>
                  <span className={styles.miniLabel}>Saturday Night / Secret Veg Spa</span>
                  <span className={styles.miniNum}>90% Veg</span>
                  <p className={styles.miniDetail}>
                    Only 4 non-veg Saturday dinners all year (3 of them in November), paired with
                    100% of the year&apos;s Pineapple Tea and Lemon Tea.
                  </p>
                </div>
              </div>
              <div className={`${styles.weekStrip} ${styles.stagger3}`}>
                {weekdays.map((w) => {
                  const isDip = w.day === "Saturday";
                  return (
                    <div key={w.day} className={isDip ? styles.weekCellDrop : styles.weekCell}>
                      <span className={styles.miniLabel}>{w.short}</span>
                      <strong>{w.nonVegPct.dinner}%</strong>
                    </div>
                  );
                })}
              </div>
              <p className={`${styles.punchline} ${styles.stagger4}`}>
                Non-veg dinner rate by weekday. Spot the Saturday crater.
              </p>
            </>
          )}

          {/* SLIDE 08: THE 145-DAY BIRYANI SAGA */}
          {index === 7 && (
            <>
              <span className={`${styles.kickerPill} ${styles.stagger1}`}>
                Rarest Treasure of 2026
              </span>
              <p className={`${styles.setupLine} ${styles.stagger1}`}>
                Between March 15 and August 7, campus endured
              </p>
              <CountUp value={biryaniChronicle.longestDroughtDays} className={styles.giantNumber} />
              <div className={`${styles.giantUnit} ${styles.stagger2}`}>
                Straight days without Biryani
              </div>

              <svg
                viewBox="0 0 600 72"
                className={`${styles.timelineSvg} ${styles.stagger3}`}
                role="img"
                aria-label="Timeline of all 6 biryani days in 2026 showing the 145 day gap from March 15 to August 7"
              >
                <line
                  x1="28"
                  y1="32"
                  x2="572"
                  y2="32"
                  stroke="rgba(255,247,239,0.32)"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <line
                  x1="125"
                  y1="32"
                  x2="380"
                  y2="32"
                  stroke="#FFD45E"
                  strokeWidth="6"
                  strokeDasharray="8 6"
                />
                <text
                  x="252"
                  y="18"
                  textAnchor="middle"
                  fill="#FFD45E"
                  fontSize="12"
                  fontFamily="var(--font-geist-mono), monospace"
                  fontWeight="700"
                >
                  145-DAY DROUGHT
                </text>
                {[
                  { x: 56, label: "Feb 11" },
                  { x: 125, label: "Mar 15" },
                  { x: 380, label: "Aug 7" },
                  { x: 432, label: "Sep 2" },
                  { x: 492, label: "Sep 27" },
                  { x: 556, label: "Oct 28" },
                ].map((pt) => (
                  <g key={pt.label}>
                    <circle
                      cx={pt.x}
                      cy={32}
                      r={8}
                      fill="#FFD45E"
                      stroke="#1C120D"
                      strokeWidth="2.5"
                    />
                    <text
                      x={pt.x}
                      y={58}
                      textAnchor="middle"
                      fill="#FFF7EF"
                      fontSize="11"
                      fontFamily="var(--font-geist-mono), monospace"
                      fontWeight="600"
                    >
                      {pt.label}
                    </text>
                  </g>
                ))}
              </svg>

              <p className={`${styles.punchline} ${styles.stagger4}`}>
                Only {biryaniChronicle.totalDays} biryani days all year. When Hyderabadi Chicken
                Biriyani finally returned, they announced it in ALL CAPS.
              </p>
            </>
          )}

          {/* SLIDE 09: GREATEST SINGLE MEAL */}
          {index === 8 && (
            <>
              <span className={`${styles.kickerPill} ${styles.stagger1}`}>
                Crown Jewel / {biggestMeal.date}
              </span>
              <p className={`${styles.setupLine} ${styles.stagger1}`}>
                The single biggest spread of the year put
              </p>
              <CountUp value={biggestMeal.itemCount} className={styles.giantNumber} />
              <div className={`${styles.giantUnit} ${styles.stagger2}`}>
                Items on one Sunday lunch tray
              </div>
              <div className={`${styles.chipCloud} ${styles.stagger3}`}>
                <span className={styles.chipAccent}>Oven Roasted Chicken</span>
                <span className={styles.chipAccent}>Paneer Ghee Roast</span>
                <span className={styles.chipAccent}>Cone Ice Cream</span>
                <span className={styles.chip}>Kasturi Chicken</span>
                <span className={styles.chip}>Paneer Maharaja</span>
                <span className={styles.chip}>Lemomon Thyme Pulao</span>
                <span className={styles.chip}>Fruit Custard Trifle</span>
                <span className={styles.chip}>Jalebi</span>
                <span className={styles.chip}>Orange Lemonade</span>
              </div>
              <p className={`${styles.punchline} ${styles.stagger4}`}>
                Honorary mention to the 3 mystery nights that refused to list a single dish: TIK
                FUSION 2.0, ONAM SPECIAL LUNCH, and PAV BHAJI SPECIAL DINNER.
              </p>
            </>
          )}

          {/* SLIDE 10: BEVERAGE WARS & BREAKFAST BARTER */}
          {index === 9 && (
            <>
              <span className={`${styles.kickerPill} ${styles.stagger1}`}>
                4:30 PM &amp; 8:00 AM
              </span>
              <h2 className={`${styles.slideHeading} ${styles.stagger1}`}>
                Boost won the malt war
              </h2>
              <p className={`${styles.setupLine} ${styles.stagger2}`}>
                Until April 27, 4:30 PM was poshly named &quot;Refreshing Hi Tea&quot;. Then the
                monocle came off and it became &quot;Snacks&quot;.
              </p>
              <div className={`${styles.barStack} ${styles.stagger3}`}>
                {topDrinks.map((drink) => (
                  <div key={drink.name} className={styles.barRow}>
                    <span className={styles.barLabel}>{drink.name}</span>
                    <span className={styles.barCount}>{drink.count}x</span>
                    <MetricBar value={drink.count} max={maxDrink} fill="#FFE28A" />
                  </div>
                ))}
              </div>
              <p className={`${styles.punchline} ${styles.stagger4}`}>
                Breakfast veg trade rate: Banana (67), Watermelon (46), Papaya (34), Sweet Lemon
                (32), and on Sep 23, one literal stalk of Sugarcane.
              </p>
            </>
          )}

          {/* SLIDE 11: SPELLING CHAOS HALL OF FAME */}
          {index === 10 && (
            <>
              <span className={`${styles.kickerPill} ${styles.stagger1}`}>
                Unfiltered Menu Energy
              </span>
              <h2 className={`${styles.slideHeading} ${styles.stagger1}`}>
                Autocorrect never stood a chance
              </h2>
              <div className={`${styles.grid2} ${styles.stagger2}`}>
                <div className={styles.miniCardLeft}>
                  <span className={styles.miniLabel}>65 vs 64 Civil War</span>
                  <span className={styles.miniNum}>Pulav / Pulao</span>
                  <span className={styles.miniDetail}>
                    Plus 1 night of &quot;Achari Pula&quot;, 6 &quot;Orenge&quot; vs 6
                    &quot;Orange&quot;, and 4 ways to spell Gujarati.
                  </span>
                </div>
                <div className={styles.miniCardLeft}>
                  <span className={styles.miniLabel}>Shift + 1 Slip</span>
                  <span className={styles.miniNum}>(! PC) Cake</span>
                  <span className={styles.miniDetail}>
                    &quot;Blueberry Slice Cake (! PC)&quot;, &quot;Lemomon Thyme Pulao&quot;, and 10
                    unexplained plates of Bread Pulao.
                  </span>
                </div>
              </div>
              <div className={`${styles.chipCloud} ${styles.stagger3}`}>
                <span className={styles.chipAccent}>Onion Cubes: 23 &quot;Special&quot; tags</span>
                <span className={styles.chip}>Make Your Own Sandwich (41x)</span>
                <span className={styles.chip}>Seafood in coastal Manipal: 5x all year</span>
              </div>
              <p className={`${styles.punchline} ${styles.stagger4}`}>
                Longest &quot;dish&quot; of 2026: &quot;Menu may change if agricultural produce is
                not available on perticular day&quot; (Mar 22 lunch).
              </p>
            </>
          )}

          {/* SLIDE 12: JAIN PARALLEL UNIVERSE */}
          {index === 11 && (
            <>
              <span className={`${styles.kickerPill} ${styles.stagger1}`}>
                Parallel Timeline / {jainUniverse.overlapDays} Days
              </span>
              <p className={`${styles.setupLine} ${styles.stagger1}`}>
                Over at the Jain counter, diners quietly collected
              </p>
              <CountUp
                value={jainUniverse.paneerLiftPct}
                prefix="+"
                suffix="%"
                className={styles.giantNumber}
              />
              <div className={`${styles.giantUnit} ${styles.stagger2}`}>
                More paneer than the normal menu
              </div>
              <div className={`${styles.grid3} ${styles.stagger3}`}>
                <div className={styles.miniCard}>
                  <span className={styles.miniNum}>{jainUniverse.jainPaneer}</span>
                  <span className={styles.miniLabel}>
                    Jain Paneer vs {jainUniverse.normalPaneer}
                  </span>
                </div>
                <div className={styles.miniCard}>
                  <span className={styles.miniNum}>{jainUniverse.jainRawBanana}</span>
                  <span className={styles.miniLabel}>Raw Banana Dishes</span>
                </div>
                <div className={styles.miniCard}>
                  <span className={styles.miniNum}>
                    {(jainUniverse.liveKitchenTags + jainUniverse.mainKitchenTags).toLocaleString()}
                  </span>
                  <span className={styles.miniLabel}>Counter Tags</span>
                </div>
              </div>
              <p className={`${styles.punchline} ${styles.stagger4}`}>
                Honest shoutout to Sep 21, when Aloo Methi Dry and Garlic Chutney accidentally
                infiltrated the Jain feed for one wild week.
              </p>
            </>
          )}

          {/* SLIDE 13: CELEBRATORY FINALE & SHAREABLE POSTER */}
          {index === 12 && (
            <>
              <span className={`${styles.kickerPill} ${styles.stagger1}`}>That&apos;s a Wrap!</span>
              <h2 className={`${styles.slideHeading} ${styles.stagger1}`}>2026, served hot.</h2>

              <div className={`${styles.finaleCard} ${styles.stagger2}`}>
                <div className={styles.finaleTop}>
                  <span>FOOD COURT 2 // MANIPAL</span>
                  <span>2026 WRAPPED</span>
                </div>
                <div className={styles.finaleStatsGrid}>
                  <div className={styles.finaleStatBox}>
                    <div className={styles.finaleNum}>{meta.totalMeals.toLocaleString()}</div>
                    <div className={styles.finaleSub}>Meals Served</div>
                  </div>
                  <div className={styles.finaleStatBox}>
                    <div className={styles.finaleNum}>{meta.uniqueExactItems.toLocaleString()}</div>
                    <div className={styles.finaleSub}>Unique Menu Items</div>
                  </div>
                  <div className={styles.finaleStatBox}>
                    <div className={styles.finaleNum}>{meta.iceCreamDays} Nights</div>
                    <div className={styles.finaleSub}>Ice Cream Served</div>
                  </div>
                  <div className={styles.finaleStatBox}>
                    <div className={styles.finaleNum}>
                      {biryaniChronicle.longestDroughtDays} Days
                    </div>
                    <div className={styles.finaleSub}>Biryani Drought</div>
                  </div>
                  <div className={styles.finaleStatBox}>
                    <div className={styles.finaleNum}>12 Shades</div>
                    <div className={styles.finaleSub}>Flavored Chapathis</div>
                  </div>
                  <div className={styles.finaleStatBox}>
                    <div className={styles.finaleNum}>+{jainUniverse.paneerLiftPct}%</div>
                    <div className={styles.finaleSub}>Jain Paneer Bonus</div>
                  </div>
                </div>
              </div>

              <div className={`${styles.ctaRow} ${styles.stagger3}`}>
                <button type="button" onClick={handleDownloadPoster} className={styles.ctaPrimary}>
                  <Download size={16} aria-hidden="true" />
                  Save Story Card PNG
                </button>
                <button type="button" onClick={handleOpenSearch} className={styles.ctaSecondary}>
                  <Search size={16} aria-hidden="true" />
                  Look up your favorite dish
                </button>
                <button type="button" onClick={handleRestart} className={styles.ctaSecondary}>
                  <RotateCcw size={15} aria-hidden="true" />
                  Replay
                </button>
              </div>
            </>
          )}
        </div>
      </main>

      {/* Bottom Story Navigation */}
      <footer className={styles.bottomNav}>
        <button
          type="button"
          onClick={goPrev}
          disabled={index === 0}
          className={styles.navBtn}
          aria-label="Previous slide"
        >
          <ChevronLeft size={16} aria-hidden="true" />
          Back
        </button>

        <span className={styles.navHint}>Use arrow keys, spacebar, or swipe</span>

        {index < TOTAL_SLIDES - 1 ? (
          <button type="button" onClick={goNext} className={styles.navBtn} aria-label="Next slide">
            Next
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        ) : (
          <Link href="/" className={styles.navBtn}>
            Live Menu
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        )}
      </footer>

      {searchOpen && <DishSearchModal dishes={data.dishIndex} onClose={handleCloseSearch} />}
    </div>
  );
}
