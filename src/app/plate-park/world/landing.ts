// A low laterite boat landing at the fishing canoe. Both tapered ends are rideable.
export const LANDING = { x: -25, z: -49, length: 24, width: 3.4, rise: 1.15 };
export const CANOE = { x: -26, z: -59.5, yaw: -0.21 };

function ease(t: number) {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
}

export function landingRise(x: number, z: number) {
  const across = LANDING.width / 2 - Math.abs(z - LANDING.z);
  const along = LANDING.length / 2 - Math.abs(x - LANDING.x);
  if (across <= 0 || along <= 0) return 0;
  return LANDING.rise * ease(across / (z > LANDING.z ? 0.53 : 0.85)) * ease(along / 4.2);
}
