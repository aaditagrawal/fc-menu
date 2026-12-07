import { TABLE } from "./tray";

export const SHORE_BANDS = [
  [0, 0, "#e5c69f"],
  [0.18, 0, "#e5c69f"],
  [0.43, -0.56, "#e5c69f"],
  [0.64, -1.73, "#e2bb9e"],
  [0.8, -2.75, "#cfae9d"],
  [0.9, -3.29, "#d3b9ad"],
  [0.94, -3.47, "#e6d6c8"],
  [1, -4.15, "#aac9c7"],
] as const;

export function shoreRadius(a: number) {
  const x = Math.abs(Math.cos(a)) / TABLE.halfWidth;
  const z = Math.abs(Math.sin(a)) / TABLE.halfDepth;
  const eastSpit = 32 * Math.max(0, Math.cos(a)) ** 8;
  return (
    eastSpit +
    1.36 / Math.cbrt(x ** 3 + z ** 3) +
    5.5 * Math.sin(3 * a + 0.5) +
    2.2 * Math.sin(5 * a)
  );
}

export function terraceRadius(a: number) {
  return (
    1 / Math.max(Math.abs(Math.cos(a)) / TABLE.halfWidth, Math.abs(Math.sin(a)) / TABLE.halfDepth) -
    0.14
  );
}

export function sandHeight(x: number, z: number) {
  if (Math.abs(x) <= TABLE.halfWidth && Math.abs(z) <= TABLE.halfDepth) return TABLE.y;
  const a = Math.atan2(z, x);
  const terrace = terraceRadius(a);
  const u = (Math.hypot(x, z) - terrace) / (shoreRadius(a) - terrace);
  for (let i = 1; i < SHORE_BANDS.length; i++) {
    const [b, end] = SHORE_BANDS[i];
    if (u > b) continue;
    const [l, start] = SHORE_BANDS[i - 1];
    return TABLE.y - 0.025 + start + ((end - start) * (u - l)) / (b - l);
  }
  return TABLE.y - 4.175;
}
