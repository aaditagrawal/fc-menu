import { causewayAt, causewayY, duneRise } from "./beachRoutes";
import { landingRise } from "./landing";
import { sandHeight } from "./shoreline";
import {
  HOME,
  PLATES,
  PRESS,
  TRAY,
  bowlsFor,
  unbendPoolZ,
  spineRise,
  wellFor,
  type Plate,
  type PlateId,
} from "./tray";

/**
 * The single source of truth for the ground: the renderer meshes this function and the skater
 * rides it, so what you see is exactly what you skate.
 */

export type Zone =
  | "table"
  | "deck"
  | "rim"
  | "well"
  | `bowl:${string}`
  | `${"deck" | "rim" | "well"}:${PlateId}`;

const radians = (degrees: number) => (degrees * Math.PI) / 180;

export function pressRun(depth: number, lipAngle: number) {
  const angle = radians(lipAngle);
  return (depth * Math.sin(angle)) / (1 - Math.cos(angle));
}

/**
 * Cross-section of a pressed wall: a circular arc that leaves the flat floor tangentially and
 * reaches `lipAngle` at the top. `inset` is the horizontal distance in from the lip; the result is
 * how far below the lip the surface sits (0 at the lip, `depth` on the floor).
 */
function pressedDrop(inset: number, depth: number, lipAngle: number) {
  const angle = radians(lipAngle);
  const arc = depth / (1 - Math.cos(angle));
  const run = pressRun(depth, lipAngle);
  if (inset >= run) return depth;
  if (inset <= 0) return 0;
  const drop = depth - (arc - Math.sqrt(arc * arc - (run - inset) ** 2));
  // Ease the first 26 cm of each pressed shoulder into the flat sheet.
  const t = Math.min(1, inset / 0.26);
  return drop * t * (2 - t);
}

/** Signed distance to a rounded rectangle centred on (cx, cz): negative inside. */
function roundedBox(
  x: number,
  z: number,
  cx: number,
  cz: number,
  halfX: number,
  halfZ: number,
  corner: number,
) {
  const dx = Math.abs(x - cx) - (halfX - corner);
  const dz = Math.abs(z - cz) - (halfZ - corner);
  const outside = Math.hypot(Math.max(dx, 0), Math.max(dz, 0));
  return outside + Math.min(Math.max(dx, dz), 0) - corner;
}

/** Distance in from the tray's outer edge: positive on the tray, negative out on the table. */
export function trayInset(x: number, z: number, plate: Plate = HOME) {
  return -roundedBox(x, z, 0, 0, TRAY.halfWidth, TRAY.halfDepth, plate.corner);
}

/** Distance in from the main transition lip. */
export function wellInset(x: number, z: number, plate = HOME) {
  const well = wellFor(plate);
  if (!well) return -Infinity;
  return -roundedBox(
    x,
    plate.id === "tumblers" ? unbendPoolZ(x, z) : z,
    (well.minX + well.maxX) / 2,
    (well.minZ + well.maxZ) / 2,
    (well.maxX - well.minX) / 2,
    (well.maxZ - well.minZ) / 2,
    well.cornerRadius,
  );
}

const AROUND = Math.hypot(TRAY.halfWidth, TRAY.halfDepth);
const PRESS_RUN = pressRun(PRESS.depth, PRESS.lipAngle);
const RIM_RUN = pressRun(TRAY.rimHeight, TRAY.rimLipAngle);

function findPlate(x: number, z: number) {
  for (const plate of PLATES) {
    const dx = x - plate.centre[0];
    const dz = z - plate.centre[1];
    if (Math.abs(dx) > AROUND || Math.abs(dz) > AROUND) continue;
    const cos = Math.cos(plate.rotation);
    const sin = Math.sin(plate.rotation);
    if (trayInset(dx * cos - dz * sin, dx * sin + dz * cos, plate) >= -1e-9) return plate;
  }
  return null;
}

export function plateAt(x: number, z: number): PlateId | null {
  return findPlate(x, z)?.id ?? null;
}

export function pressHeight(x: number, z: number, plate: Plate) {
  const inset = Math.max(0, trayInset(x, z, plate));
  const rim =
    inset >= RIM_RUN ? 0 : TRAY.rimHeight - pressedDrop(inset, TRAY.rimHeight, TRAY.rimLipAngle);
  const well = wellInset(x, z, plate);
  let relief = well > 0 ? pressedDrop(well, PRESS.depth, PRESS.lipAngle) : 0;
  for (const bowl of bowlsFor(plate)) {
    const dx = x - bowl.x;
    const dz = z - bowl.z;
    const distance = dx * dx + dz * dz;
    if (distance < bowl.radius * bowl.radius) {
      const reach = bowl.radius - Math.sqrt(distance);
      relief += reach >= PRESS_RUN ? PRESS.depth : pressedDrop(reach, PRESS.depth, PRESS.lipAngle);
    }
  }
  return rim + (plate.tilt ?? 0) * z + (plate.id === "flipped" ? relief : -relief);
}

export function localTrayHeight(x: number, z: number, plate: Plate) {
  return pressHeight(x, z, plate) + spineRise(x, z, plate);
}

/** Height of the sand or the pressed breakfast plate under the wheels. */
export function heightAt(x: number, z: number) {
  const ramp = causewayAt(x, z);
  const apron = ramp
    ? causewayY(
        (x - ramp.x) * ramp.nx + (z - ramp.z) * ramp.nz,
        (x - ramp.x) * ramp.nz - (z - ramp.z) * ramp.nx,
      )
    : -Infinity;
  const plate = findPlate(x, z);
  if (!plate) return Math.max(apron, sandHeight(x, z) + landingRise(x, z) + duneRise(x, z));
  const dx = x - plate.centre[0];
  const dz = z - plate.centre[1];
  const cos = Math.cos(plate.rotation);
  const sin = Math.sin(plate.rotation);
  return Math.max(
    apron,
    plate.deckHeight + localTrayHeight(dx * cos - dz * sin, dx * sin + dz * cos, plate),
  );
}

const STEP = 0.05;

/** Unit surface normal at (x, z), written into `out` as [nx, ny, nz]. */
export function normalAt(x: number, z: number, out: [number, number, number] = [0, 1, 0]) {
  // A plate's outer edge is the only break in the ground: the bare rim is a
  // wall, and even beside a causeway shoulder it can stand a few tenths of a
  // metre proud. Sample only the side of that edge the wheel is on, so an
  // adjacent wall cannot tilt the contact normal or launch the bike.
  const plate = findPlate(x, z);
  const y = heightAt(x, z);
  function slope(dx: number, dz: number) {
    const aheadSide = findPlate(x + dx, z + dz) === plate;
    const behindSide = findPlate(x - dx, z - dz) === plate;
    if (aheadSide && behindSide)
      return (heightAt(x + dx, z + dz) - heightAt(x - dx, z - dz)) / (2 * STEP);
    if (aheadSide) return (heightAt(x + dx, z + dz) - y) / STEP;
    if (behindSide) return (y - heightAt(x - dx, z - dz)) / STEP;
    return 0;
  }
  const slopeX = slope(STEP, 0);
  const slopeZ = slope(0, STEP);
  const length = Math.hypot(slopeX, 1, slopeZ);
  out[0] = -slopeX / length;
  out[1] = 1 / length;
  out[2] = -slopeZ / length;
  return out;
}

/** Which part of the park (x, z) is over; used for scoring, sounds and signage. */
export function zoneAt(x: number, z: number): Zone {
  const plate = findPlate(x, z);
  if (!plate) return "table";
  const dx = x - plate.centre[0];
  const dz = z - plate.centre[1];
  const cos = Math.cos(plate.rotation);
  const sin = Math.sin(plate.rotation);
  const localX = dx * cos - dz * sin;
  const localZ = dx * sin + dz * cos;
  for (const bowl of bowlsFor(plate)) {
    if (Math.hypot(localX - bowl.x, localZ - bowl.z) < bowl.radius) {
      return plate.id === "home" ? `bowl:${bowl.id}` : `bowl:${plate.id}:${bowl.id}`;
    }
  }
  const surface =
    wellInset(localX, localZ, plate) > 0
      ? "well"
      : trayInset(localX, localZ, plate) < RIM_RUN
        ? "rim"
        : "deck";
  return plate.id === "home" ? surface : `${surface}:${plate.id}`;
}
