"use client";

import { useCallback, useRef, useState, type PointerEvent } from "react";
import { ArrowBigUp, LoaderCircle, Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { boot } from "./game/boot";
import css from "./park.module.css";

type Engine = ReturnType<typeof boot>;
type Drag = {
  id: number;
  x: number;
  y: number;
  origin: number;
  travel: number;
  moved: boolean;
  charging: boolean;
  steerOnly: boolean;
  delay: number;
};

export function PlatePark() {
  const game = useRef<Engine | null>(null);
  const buttonPress = useRef<number | null>(null);
  const drag = useRef<Drag | null>(null);
  const [phase, setPhase] = useState<"loading" | "playing" | "paused" | "failed">("loading");
  const [muted, setMuted] = useState(false);

  const mountGame = useCallback((element: HTMLCanvasElement | null) => {
    if (!element) return;
    try {
      game.current = boot(element, (hud) => {
        if (hud.paused) {
          if (drag.current) clearTimeout(drag.current.delay);
          buttonPress.current = null;
          drag.current = null;
        }
        setPhase(hud.paused ? "paused" : "playing");
        setMuted(hud.muted);
      });
      game.current.start("free");
    } catch {
      setPhase("failed");
    }
    return () => {
      if (drag.current) clearTimeout(drag.current.delay);
      game.current?.dispose();
      game.current = null;
    };
  }, []);

  function jump() {
    game.current?.press("jump");
    game.current?.release("jump");
  }

  function startDrag(e: PointerEvent<HTMLCanvasElement>) {
    if (phase !== "playing" || e.button !== 0 || drag.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      origin: e.clientX,
      travel: Math.max(38, Math.min(84, e.currentTarget.clientWidth * 0.13)),
      moved: false,
      charging: false,
      steerOnly: buttonPress.current !== null,
      delay: window.setTimeout(() => {
        const hand = drag.current;
        if (
          !hand ||
          hand.moved ||
          hand.steerOnly ||
          hand.id !== e.pointerId ||
          buttonPress.current !== null
        )
          return;
        hand.charging = true;
        game.current?.press("jump");
      }, 140),
    };
  }
  function moveDrag(e: PointerEvent<HTMLCanvasElement>) {
    const hand = drag.current;
    if (!hand || hand.id !== e.pointerId) return;
    if (!hand.moved && Math.hypot(e.clientX - hand.x, e.clientY - hand.y) < 8) return;
    if (!hand.moved) {
      clearTimeout(hand.delay);
      if (hand.charging) game.current?.cancelJump();
      hand.charging = false;
      hand.moved = true;
    }
    const direction = Math.max(-1, Math.min(1, (e.clientX - hand.origin) / hand.travel));
    // The thumb can reverse direction immediately after a long swipe.
    hand.origin = e.clientX - direction * hand.travel;
    game.current?.setTouch(direction, 0);
  }
  function endDrag(e: PointerEvent<HTMLCanvasElement>, released: boolean) {
    const hand = drag.current;
    if (!hand || hand.id !== e.pointerId) return;
    drag.current = null;
    clearTimeout(hand.delay);
    game.current?.setTouch(0, 0);
    const still = !hand.moved && Math.hypot(e.clientX - hand.x, e.clientY - hand.y) < 8;
    if (hand.charging) {
      if (released && still) game.current?.release("jump");
      else game.current?.cancelJump();
    } else if (released && still && !hand.steerOnly && buttonPress.current === null) jump();
  }

  return (
    <div
      className={css.root}
      onKeyDown={(event) => {
        if (
          event.target instanceof HTMLButtonElement &&
          (event.key === "Enter" || event.key === " ")
        )
          event.stopPropagation();
      }}
    >
      <canvas
        ref={mountGame}
        className={css.canvas}
        aria-label="Plate Park BMX. Drag to steer, tap to hop, hold and release for height, and tap again in the air for a trick. Keyboard controls are left and right arrows to steer and Space to hop."
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={(e) => endDrag(e, true)}
        onPointerCancel={(e) => endDrag(e, false)}
        onLostPointerCapture={(e) => endDrag(e, false)}
        onContextMenu={(e) => e.preventDefault()}
      />
      {(phase === "playing" || phase === "paused") && (
        <div className={css.tools}>
          <button aria-label={muted ? "Unmute" : "Mute"} onClick={() => game.current?.mute()}>
            {muted ? <VolumeX /> : <Volume2 />}
          </button>
          {phase === "playing" && (
            <button aria-label="Pause" onClick={() => game.current?.pause()}>
              <Pause />
            </button>
          )}
        </div>
      )}
      {phase === "playing" && (
        <button
          className={css.jump}
          aria-label="Jump"
          onPointerDown={(event) => {
            if (buttonPress.current !== null || event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            if (drag.current) {
              clearTimeout(drag.current.delay);
              if (drag.current.charging) game.current?.cancelJump();
              drag.current.charging = false;
              drag.current.steerOnly = true;
            }
            buttonPress.current = event.pointerId;
            game.current?.press("jump");
          }}
          onPointerUp={(event) => {
            if (buttonPress.current !== event.pointerId) return;
            buttonPress.current = null;
            game.current?.release("jump");
          }}
          onLostPointerCapture={(event) => {
            if (buttonPress.current !== event.pointerId) return;
            buttonPress.current = null;
            game.current?.cancelJump();
          }}
          onClick={(event) => {
            if (event.detail === 0) jump();
          }}
        >
          <ArrowBigUp />
        </button>
      )}
      {phase === "paused" && (
        <div className={css.center}>
          <button aria-label="Resume" onClick={() => game.current?.pause()}>
            <Play />
          </button>
          <button aria-label="Restart" onClick={() => game.current?.start("free")}>
            <RotateCcw />
          </button>
          <small className={css.credit}>Built with help from GPT 6.2 Astra.</small>
        </div>
      )}
      {phase === "failed" && (
        <div className={css.center}>
          <button aria-label="Reload game" onClick={() => location.reload()}>
            <RotateCcw />
          </button>
        </div>
      )}
      {phase === "loading" && (
        <output className={css.loading} aria-label="Loading park">
          <LoaderCircle />
        </output>
      )}
    </div>
  );
}
