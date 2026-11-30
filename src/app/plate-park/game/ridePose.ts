import type { Rider } from "./physics";

export type RidePose = Pick<Rider, "x" | "y" | "z" | "heading" | "lean">;

// Render between the last two completed physics ticks, including across the ±π heading seam.
export function sampleRidePose(from: RidePose, to: RidePose, t: number, out: RidePose) {
  out.x = from.x + (to.x - from.x) * t;
  out.y = from.y + (to.y - from.y) * t;
  out.z = from.z + (to.z - from.z) * t;
  out.lean = from.lean + (to.lean - from.lean) * t;
  const turn = to.heading - from.heading;
  out.heading = from.heading + Math.atan2(Math.sin(turn), Math.cos(turn)) * t;
}

export function rememberRidePose(rider: RidePose, out: RidePose) {
  out.x = rider.x;
  out.y = rider.y;
  out.z = rider.z;
  out.heading = rider.heading;
  out.lean = rider.lean;
}
