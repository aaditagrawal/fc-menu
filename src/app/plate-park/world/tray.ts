/**
 * The Indian Kitchen's steel meal tray, measured off photos and scaled up so a skater ~1.7 units
 * tall treats each katori depression as a skate bowl.
 *
 * Axes: +x right, +y up, +z toward the diner (front edge). The tray is centred on the origin and
 * its flat deck sits at y = 0. Units are "skater metres".
 */

export interface Bowl {
  /** Stable id used for zones, scoring and signage. */
  id: string;
  x: number;
  z: number;
  radius: number;
}

export const TRAY = {
  halfWidth: 35.35,
  halfDepth: 25,
  /** Rounded outer corners. */
  cornerRadius: 6,
  /** The rolled rim rises this far above the deck at the very edge. */
  rimHeight: 1.35,
  /** Steepest angle (degrees from horizontal) the rim reaches at its lip. */
  rimLipAngle: 62,
  /** The tray is a thin sheet: its underside follows the pressed steel this far below the surface. */
  thickness: 0.24,
} as const;

/** Every round and rectangular depression is pressed to the same depth. */
export const PRESS = {
  depth: 3.4,
  /** Steepest wall angle at the lip, degrees from horizontal. */
  lipAngle: 70,
} as const;

/** Three round bowls down the left edge (growing toward the front), three more along the back. */
export const BOWLS: readonly Bowl[] = [
  { id: "left-back", x: -24.5, z: -16.5, radius: 5.8 },
  { id: "left-mid", x: -24.5, z: -3.2, radius: 6.2 },
  { id: "left-front", x: -24.5, z: 11.2, radius: 6.6 },
  { id: "back-1", x: -8, z: -16.5, radius: 5.6 },
  { id: "back-2", x: 6.5, z: -16.5, radius: 5.6 },
  { id: "back-3", x: 21, z: -16.5, radius: 5.6 },
];

/** The big rectangular well that fills the front-right of the tray. */
export const WELL = {
  minX: -15,
  maxX: 30,
  minZ: -8,
  maxZ: 21,
  cornerRadius: 5,
} as const;

/** The mess table the tray sits on. */
export const TABLE = {
  y: -PRESS.depth - TRAY.thickness,
  halfWidth: 64,
  halfDepth: 56,
} as const;

export type PlateId = "home" | "spoons" | "high-stack" | "tumblers" | "flipped" | "tilted";

export interface Plate {
  id: PlateId;
  name: string;
  number: string;
  centre: readonly [number, number];
  deckHeight: number;
  rotation: number;
  accent: string;
  corner: number;
  tilt?: number;
}

const designs: readonly Plate[] = [
  {
    id: "home",
    name: "Home",
    number: "01",
    centre: [0, 0],
    deckHeight: 0,
    rotation: 0,
    accent: "#f0349c",
    corner: 10,
  },
  {
    id: "spoons",
    name: "Spoons",
    number: "02",
    centre: [-76, 0],
    deckHeight: 0.25,
    rotation: -0.045,
    accent: "#ffc400",
    corner: 17,
  },
  {
    id: "high-stack",
    name: "High Stack",
    number: "03",
    centre: [0, -58],
    deckHeight: 3.65,
    rotation: 0.035,
    accent: "#5b6cff",
    corner: 24.4,
  },
  {
    id: "tumblers",
    name: "Tumblers",
    number: "04",
    centre: [76, -7],
    deckHeight: 0.2,
    rotation: 0.05,
    accent: "#9be3c3",
    corner: 13,
  },
  {
    id: "flipped",
    name: "Flipped",
    number: "05",
    centre: [-76, -58],
    deckHeight: -0.9,
    rotation: 0.026,
    accent: "#ff7a59",
    corner: 22,
  },
  {
    id: "tilted",
    name: "Tilted",
    number: "06",
    centre: [76, -65],
    deckHeight: 1.6,
    rotation: -0.03,
    accent: "#5b6cff",
    corner: 24,
    tilt: 0.06,
  },
];

export const [HOME, SPOONS, HIGH_STACK, TUMBLERS, FLIPPED, TILTED] = designs;
export const PLATES: readonly Plate[] = [HOME];

export interface Well {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  cornerRadius: number;
}

const COMPARTMENTS = {
  home: { bowls: BOWLS, well: WELL },
  spoons: {
    bowls: [{ id: "clover", x: -23.4, z: -3.2, radius: 7.9 }],
    well: { minX: -13, maxX: 30, minZ: -11, maxZ: 20, cornerRadius: 10 },
  },
  "high-stack": { bowls: [{ id: "west-pool", x: -19.5, z: -7.3, radius: 9.4 }], well: null },
  tumblers: {
    bowls: [{ id: "dipper", x: -26.5, z: -13, radius: 5.3 }],
    well: { minX: -21, maxX: 31, minZ: -16, maxZ: 20, cornerRadius: 13.8 },
  },
  flipped: {
    bowls: [
      { id: "hip", x: 1.2, z: 1, radius: 15.1 },
      { id: "side-hip", x: -21.9, z: 8.9, radius: 7.9 },
      { id: "corner-hip", x: 21.8, z: -10.8, radius: 6.3 },
    ],
    well: null,
  },
  tilted: {
    bowls: [],
    well: { minX: -29.2, maxX: 29.2, minZ: -20.1, maxZ: 20.1, cornerRadius: 19.95 },
  },
} satisfies Record<PlateId, { bowls: readonly Bowl[]; well: Well | null }>;
export function bowlsFor(plate: Plate) {
  return COMPARTMENTS[plate.id].bowls;
}
export function wellFor(plate: Plate) {
  return COMPARTMENTS[plate.id].well;
}

export function platePoint(plate: Plate, x: number, z: number): [number, number] {
  const cos = Math.cos(plate.rotation);
  const sin = Math.sin(plate.rotation);
  return [plate.centre[0] + cos * x + sin * z, plate.centre[1] - sin * x + cos * z];
}

// The two lobes share one continuous transition. Compressing the southern wall
// more strongly than the northern wall bends the pool around its shallow hip.
function poolEdges(x: number) {
  const north = -16 - 4.2 * Math.exp(-(x * x) / 95);
  const south = 20 - 12.2 * Math.exp(-((x - 1.5) ** 2) / 92) + 1.15 * Math.sin(x * 0.13);
  return { north, south };
}
export function poolZ(x: number, unbentZ: number) {
  const { north, south } = poolEdges(x);
  return north + ((unbentZ + 16) * (south - north)) / 36;
}
export function unbendPoolZ(x: number, z: number) {
  const { north, south } = poolEdges(x);
  return -16 + ((z - north) * 36) / (south - north);
}
export interface Spine {
  plate: Plate;
  start: number;
  end: number;
  halfWidth: number;
  height: number;
  centre: (x: number, t: number) => number;
}

const EAST_SPINE: Spine = {
  plate: TUMBLERS,
  start: -15,
  end: 14,
  halfWidth: 3.25,
  height: 2.15,
  centre: (x) => -5.1 + 2.05 * Math.sin((x + 12) * 0.13),
};
export const SPINES = [EAST_SPINE];

export function spineRise(x: number, z: number, plate: Plate) {
  const spine = plate.id === "tumblers" ? EAST_SPINE : null;
  if (!spine || x <= spine.start || x >= spine.end) return 0;
  const t = (x - spine.start) / (spine.end - spine.start);
  const w = Math.sin(Math.PI * t) ** 0.65;
  const v = (z - spine.centre(x, t)) / (w * spine.halfWidth);
  if (Math.abs(v) >= 1) return 0;
  return spine.height * w * w * (1 - v * v) ** 2;
}
