import type * as THREE from "three";

/**
 * The seam between the two halves of Plate Park.
 *
 *   world/ + look/  build what you see: the tray, the table, the sky, the props, the materials.
 *   game/           runs what you do: the skater, physics, tricks, camera, input, score.
 *
 * Both sides read world/tray.ts, world/surface.ts and world/features.ts for the ground itself.
 */

export interface World {
  /** Add to the scene; contains everything static plus anything the world animates itself. */
  root: THREE.Object3D;
  /** Advance ambient animation. `time` is seconds since start, `delta` seconds since last frame. */
  update: (time: number, delta: number) => void;
  /** Push the player's live numbers to any in-world scoreboards. Called when the HUD changes. */
  showHud?: (hud: HudState) => void;
  dispose: () => void;
}

/** Live numbers the React HUD draws. The game mutates one object and calls `onHud` when it changes. */
export interface HudState {
  score: number;
  /** Points banked in the trick line still in progress (0 when no line is open). */
  combo: number;
  multiplier: number;
  /** Name of the trick just landed or in progress, "" when idle. */
  trick: string;
  /** Seconds left in a timed run, or null in free skate. */
  timeLeft: number | null;
  speed: number;
  best: number;
  phase: "title" | "playing" | "bailed" | "finished";
}

export interface GameHandle {
  start: (mode: "run" | "free") => void;
  /** Virtual controls for touch: steer in [-1, 1], push in [-1, 1] (negative brakes). */
  setTouch: (steer: number, push: number) => void;
  press: (button: "jump" | "trick" | "grind") => void;
  release: (button: "jump" | "trick" | "grind") => void;
  dispose: () => void;
}
