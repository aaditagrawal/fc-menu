import { LANDING, CANOE } from "./landing";
import { HIGH_STACK, HOME, TABLE, TRAY, platePoint, type Plate, type PlateId } from "./tray";

export interface Rail {
  outside?: readonly [number, number];
  id: string;
  from: readonly [number, number, number];
  to: readonly [number, number, number];
}
export interface Pillar {
  id: string;
  x: number;
  z: number;
  radius: number;
  top: number;
}
export interface Spawn {
  id: string;
  x: number;
  z: number;
  heading: number;
  plate?: PlateId;
}

export interface ReturnRamp {
  id: string;
  plate: Plate;
  edge: "front" | "back";
  across: number;
  width: number;
  length: number;
  lip: number;
}

function rampLip(ramp: ReturnRamp, x: number) {
  const corner = ramp.plate.corner;
  const overhang = Math.max(0, Math.abs(x) - (TRAY.halfWidth - corner));
  const inset = corner - Math.sqrt(Math.max(0, corner * corner - overhang * overhang));
  return ramp.lip - Math.sign(ramp.lip) * inset;
}

export function rampPoint(ramp: ReturnRamp, distance: number, across: number): [number, number] {
  const direction = ramp.edge === "front" ? 1 : -1;
  const x = ramp.across + across;
  return platePoint(ramp.plate, x, rampLip(ramp, x) + distance * direction);
}

function smooth(value: number) {
  const unit = Math.max(0, Math.min(1, value));
  return unit * unit * (3 - 2 * unit);
}

export const SPOON_RAILS: Rail[] = [];
export const LANDING_RAIL: Rail = {
  id: "boat-landing",
  outside: [0, 1],
  from: [LANDING.x - 7.8, TABLE.y + LANDING.rise, LANDING.z + 1.22],
  to: [LANDING.x + 7.8, TABLE.y + LANDING.rise, LANDING.z + 1.22],
};
export const RAILS: Rail[] = [...SPOON_RAILS, LANDING_RAIL];
export const CUP_SITES: {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
}[] = [];
export const PALMS = [
  { x: -38, z: -19, height: 11.5, radius: 1.7 },
  { x: -45, z: -29, height: 8.4, radius: 1.3 },
  { x: 48, z: -44, height: 9.6, radius: 1.45 },
];

export const CAFE = { x: -55, z: -10, width: 35, depth: 12 };

export const COFFEE = { x: 5, z: -54, floor: HIGH_STACK.deckHeight, radius: 9.5 };
export const FISH_BASKETS = [
  { x: -32.2, z: -55.8, radius: 0.67, height: 0.92 },
  { x: -33.5, z: -55.0, radius: 0.49, height: 0.66 },
];
export const PILLARS: Pillar[] = [
  ...FISH_BASKETS.map(({ x, z, radius, height }, i) => ({
    id: "basket-" + i,
    x,
    z,
    radius,
    top: TABLE.y + height,
  })),
  ...Array.from({ length: 9 }, (_, i) => {
    const offset = (i - 4) * 1.12;
    return {
      id: "hull-" + i,
      x: CANOE.x + offset * Math.cos(CANOE.yaw),
      z: CANOE.z - offset * Math.sin(CANOE.yaw),
      radius: 0.89 - 0.031 * offset * offset,
      top: TABLE.y + 0.8,
    };
  }),
  ...PALMS.map(({ x, z, radius }, index) => ({
    id: `planter-${index}`,
    x,
    z,
    radius,
    top: TABLE.y + 0.68,
  })),
  ...PALMS.map(({ x, z, height }, index) => ({
    id: `trunk-${index}`,
    x,
    z,
    radius: 0.45,
    top: TABLE.y + height,
  })),
];

export const SPAWNS: Spawn[] = [
  { id: "deck", x: -14.5, z: 22.5, heading: 0.9, plate: HOME.id },
  { id: "well", x: 7, z: 3, heading: Math.PI / 2, plate: HOME.id },
  { id: "front-approach", x: -10, z: 43, heading: 0 },
];

export interface Crossing {
  from: Plate;
  to: Plate;
  alongX: boolean;
  cross: number;
  width: number;
}

function crossingEdge(plate: Plate, alongX: boolean, direction: number, cross: number) {
  const [x, z] = plate.centre;
  const cos = Math.cos(plate.rotation),
    sin = Math.sin(plate.rotation);
  const tangent = alongX
    ? x + (direction * TRAY.halfWidth + (cross - z) * sin) / cos
    : z + (direction * TRAY.halfDepth - (cross - x) * sin) / cos;
  const localX = ((alongX ? tangent : cross) - x) * cos - ((alongX ? cross : tangent) - z) * sin;
  const localZ = ((alongX ? tangent : cross) - x) * sin + ((alongX ? cross : tangent) - z) * cos;
  const cornerX = Math.sign(localX) * (TRAY.halfWidth - plate.corner);
  const cornerZ = Math.sign(localZ) * (TRAY.halfDepth - plate.corner);
  if (alongX ? Math.abs(localZ) <= Math.abs(cornerZ) : Math.abs(localX) <= Math.abs(cornerX)) {
    return tangent;
  }
  const [cx, cz] = platePoint(plate, cornerX, cornerZ);
  const offset = cross - (alongX ? cz : cx);
  return (alongX ? cx : cz) + direction * Math.sqrt(Math.max(0, plate.corner ** 2 - offset ** 2));
}

export function crossingPoint(link: Crossing, across: number, t: number): [number, number, number] {
  const a = crossingEdge(link.from, link.alongX, 1, across);
  const b = crossingEdge(link.to, link.alongX, -1, across);
  const along = a + (b - a) * t;
  const x = link.alongX ? along : across,
    z = link.alongX ? across : along;
  const crest = (plate: Plate, edge: number) => {
    const localZ = link.alongX
      ? (edge - plate.centre[0]) * Math.sin(plate.rotation) +
        (across - plate.centre[1]) * Math.cos(plate.rotation)
      : (across - plate.centre[0]) * Math.sin(plate.rotation) +
        (edge - plate.centre[1]) * Math.cos(plate.rotation);
    return plate.deckHeight + TRAY.rimHeight + (plate.tilt ?? 0) * localZ;
  };
  const y0 = crest(link.from, a),
    y1 = crest(link.to, b);
  const envelope = smooth((link.width / 2 - Math.abs(across - link.cross)) / 1.55);
  const height = y0 + (y1 - y0) * smooth(t) - Math.sin(t * Math.PI) ** 2 * 0.33;
  return [x, TABLE.y + (height - TABLE.y) * envelope, z];
}
