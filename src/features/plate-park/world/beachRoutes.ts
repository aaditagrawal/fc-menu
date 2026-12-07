import { TABLE, TRAY } from "./tray";

export const CAUSEWAYS = [
  { x: -8, z: TRAY.halfDepth, nx: 0, nz: 1 },
  { x: 9, z: -TRAY.halfDepth, nx: 0, nz: -1 },
  { x: TRAY.halfWidth, z: 12, nx: 1, nz: 0 },
  { x: -TRAY.halfWidth, z: 6, nx: -1, nz: 0 },
] as const;
export const APRON = { inner: -2.5, outer: 17, halfWidth: 9, ridingHalfWidth: 5.5 };
export const crest = TRAY.rimHeight + 0.11;
function smooth(t: number) {
  const v = Math.min(1, Math.max(0, t));
  return v * v * (3 - 2 * v);
}
export function causewayAt(x: number, z: number) {
  for (const ramp of CAUSEWAYS) {
    const dx = x - ramp.x,
      dz = z - ramp.z;
    const along = dx * ramp.nx + dz * ramp.nz,
      across = dx * ramp.nz - dz * ramp.nx;
    if (along >= APRON.inner && along <= APRON.outer && Math.abs(across) <= APRON.halfWidth)
      return ramp;
  }
}
export function causewayY(along: number, across: number) {
  const spine =
    along < 0
      ? crest * smooth(1 - along / APRON.inner)
      : crest + (TABLE.y - crest) * smooth(along / APRON.outer);
  const shoulder = smooth(
    (Math.abs(across) - APRON.ridingHalfWidth) / (APRON.halfWidth - APRON.ridingHalfWidth),
  );
  return spine - (crest - TABLE.y + 0.08) * shoulder;
}

export const ROLLERS = { x: 70, z: 12, halfWidth: 4.6, halfLength: 18 };
export function duneRise(x: number, z: number) {
  const across = Math.abs(x - ROLLERS.x),
    along = z - ROLLERS.z;
  if (across >= ROLLERS.halfWidth || Math.abs(along) >= ROLLERS.halfLength) return 0;
  const wave = Math.sin(((along + ROLLERS.halfLength) * Math.PI) / 9);
  return (
    1.35 *
    wave *
    wave *
    smooth((ROLLERS.halfWidth - across) / 2.8) *
    smooth((ROLLERS.halfLength - Math.abs(along)) / 3)
  );
}
export const FLOAT_GATES = [
  { x: 81, z: 23 },
  { x: 87, z: 11 },
  { x: 81, z: -1 },
  { x: 85, z: -13 },
] as const;
