import { HIGH_STACK, TABLE } from "./tray";
import type { Rail } from "./features";

// Straight seats double as low grind ledges. Each is placed on a level terrace.
export const benches = [
  { x: -17.6, z: -1.2, floor: 0, angle: 1.57 },
  { x: -6, z: 22, floor: 0, angle: 0 },
  { x: 25, z: -64, floor: HIGH_STACK.deckHeight, angle: 1.54 },
  { x: -9, z: -75, floor: HIGH_STACK.deckHeight, angle: -0.17 },
  { x: 118, z: -61, floor: TABLE.y, angle: 1.57 },
  { x: 118, z: -49, floor: TABLE.y, angle: 1.57 },
  { x: -27, z: 42, floor: TABLE.y, angle: -0.23 },
];

export const benchRails: Rail[] = benches.map(({ x, z, floor, angle }, i) => {
  const dx = 2.6 * Math.cos(angle),
    dz = -2.6 * Math.sin(angle);
  return {
    id: "bench-" + i,
    from: [x - dx, floor + 0.66, z - dz],
    to: [x + dx, floor + 0.66, z + dz],
  };
});
