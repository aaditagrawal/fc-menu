import * as THREE from "three";
import { rampPoint, crossingPoint, type Crossing, type ReturnRamp } from "./features";
import { heightAt, localTrayHeight, pressRun } from "./surface";
import {
  HOME,
  PRESS,
  SPINES,
  TABLE,
  TRAY,
  poolZ,
  type Plate,
  bowlsFor,
  wellFor,
  type Well,
} from "./tray";

const TURN = 2 * Math.PI;
export const RIM_SEGMENTS = 24;
export const ROLLED_EDGE = { inset: -0.13, drop: 0.245 };
const CORNERS = [
  [1, 1],
  [-1, 1],
  [-1, -1],
  [1, -1],
];

export function roundedLoop(
  x: number,
  z: number,
  halfWidth: number,
  halfDepth: number,
  radius: number,
  segments = 15,
) {
  const result: THREE.Vector2[] = [];
  CORNERS.forEach(([dx, dz], corner) => {
    for (let step = 0; step <= segments; step++) {
      const angle = ((corner + step / segments) * TURN) / 4;
      result.push(
        new THREE.Vector2(
          x + dx * (halfWidth - radius) + radius * Math.cos(angle),
          z + dz * (halfDepth - radius) + radius * Math.sin(angle),
        ),
      );
    }
  });
  return result;
}

function circle(x: number, z: number, radius: number, sectors: number) {
  return Array.from({ length: sectors }, (_, index) => {
    const angle = (index / sectors) * TURN;
    return new THREE.Vector2(x + radius * Math.cos(angle), z + radius * Math.sin(angle));
  });
}

/** All top patches share exact contour vertices, with a hard normal at each pressed lip. */
class TrayMesh {
  readonly vertices: number[] = [];
  readonly finish: number[] = [];
  readonly indices: number[] = [];

  vertex(x: number, y: number, z: number, scratch: number, lip: number) {
    this.vertices.push(x, y, z);
    this.finish.push(scratch, lip);
  }

  loop(points: THREE.Vector2[], scratch = 0, lip = 0, height = heightAt) {
    const start = this.vertices.length / 3;
    for (const point of points)
      this.vertex(point.x, height(point.x, point.y), point.y, scratch, lip);
    return start;
  }

  up(a: number, b: number, c: number) {
    const { vertices } = this;
    const cross =
      (vertices[b * 3] - vertices[a * 3]) * (vertices[c * 3 + 2] - vertices[a * 3 + 2]) -
      (vertices[b * 3 + 2] - vertices[a * 3 + 2]) * (vertices[c * 3] - vertices[a * 3]);
    if (cross > 0) this.indices.push(a, c, b);
    else this.indices.push(a, b, c);
  }

  strip(first: number, last: number, count: number) {
    for (let i = 0; i < count; i++) {
      const next = (i + 1) % count;
      this.up(first + i, last + i, last + next);
      this.up(first + i, last + next, first + next);
    }
  }

  cap(outside: THREE.Vector2[], cutouts: THREE.Vector2[][] = [], height = heightAt) {
    const start = this.loop(outside, 0, 0, height);
    for (const loop of cutouts) this.loop(loop, 0, 0, height);
    // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- Three.js polygon triangulator.
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(outside, cutouts)) {
      this.up(start + a, start + b, start + c);
    }
  }

  geometry() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.vertices, 3));
    geometry.setAttribute("finish", new THREE.Float32BufferAttribute(this.finish, 2));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    return geometry;
  }
}

export function plateOutline(plate: Plate, inset = 0, segments = 15) {
  return roundedLoop(
    0,
    0,
    TRAY.halfWidth - inset,
    TRAY.halfDepth - inset,
    Math.max(0.05, plate.corner - inset),
    segments,
  );
}

function wellLoop(inset: number, segments: number, well: Well) {
  return roundedLoop(
    (well.minX + well.maxX) / 2,
    (well.minZ + well.maxZ) / 2,
    (well.maxX - well.minX) / 2 - inset,
    (well.maxZ - well.minZ) / 2 - inset,
    well.cornerRadius - inset,
    segments,
  );
}

export function wellOutline(plate: Plate, inset = 0, segments = 15) {
  const well = wellFor(plate);
  if (!well) return [];
  const rim = wellLoop(inset, segments, well);
  const folded = SPINES.some((spine) => spine.plate === plate);
  if (!folded) return rim;
  const outline: THREE.Vector2[] = [];
  for (let i = 0; i < rim.length; i++) {
    const current = rim[i],
      next = rim[(i + 1) % rim.length];
    // Each corner has one straight run to the next. Keep the same number of
    // samples on every contour so the pressed wall strips stitch together.
    const divisions =
      (i + 1) % (segments + 1) === 0
        ? Math.abs(current.x - next.x) > Math.abs(current.y - next.y)
          ? 64
          : 40
        : 1;
    for (let k = 0; k < divisions; k++) {
      const f = k / divisions,
        x = current.x + (next.x - current.x) * f,
        z = current.y + (next.y - current.y) * f;
      outline.push(new THREE.Vector2(x, plate.id === "tumblers" ? poolZ(x, z) : z));
    }
  }
  return outline;
}

function pressedPatch(
  mesh: TrayMesh,
  makeLoop: (inset: number) => THREE.Vector2[],
  run: number,
  bands: number,
  height = heightAt,
  scratchRadius = 0,
) {
  let previous = -1;
  for (let band = 0; band <= bands; band++) {
    const t = band / bands;
    const inset = run * (0.28 * t + 0.72 * t ** 1.65);
    const loop = makeLoop(inset);
    const start = mesh.loop(
      loop,
      scratchRadius > 0 ? scratchRadius - inset : 0,
      Math.exp(-inset * 8),
      height,
    );
    if (previous >= 0) mesh.strip(previous, start, loop.length);
    previous = start;
  }
  return previous;
}

// A rectangular lattice seats the floor inside its four rounded corners. Matching
// each lower contour sample keeps the curved floor and walls watertight.
function wellFloor(mesh: TrayMesh, plate: Plate, bounds: Well, inset: number, segments: number) {
  const left = bounds.minX + inset,
    right = bounds.maxX - inset,
    back = bounds.minZ + inset,
    front = bounds.maxZ - inset;
  const r = bounds.cornerRadius - inset;
  const vertex = (x: number, z: number) => {
    const bent = plate.id === "tumblers" ? poolZ(x, z) : z;
    const i = mesh.vertices.length / 3;
    mesh.vertex(x, localTrayHeight(x, bent, plate), bent, 0, 0);
    return i;
  };
  const panel = (x0: number, x1: number, z0: number, z1: number, nx: number, nz: number) => {
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        const p = vertex(x0 + ((x1 - x0) * i) / nx, z0 + ((z1 - z0) * j) / nz);
        if (i && j) {
          mesh.up(p, p - 1, p - nx - 1);
          mesh.up(p - 1, p - nx - 2, p - nx - 1);
        }
      }
  };
  const radial = Math.max(1, Math.ceil(r / 0.65));
  panel(left + r, right - r, back + r, front - r, 64, 40);
  panel(left + r, right - r, back, back + r, 64, radial);
  panel(left + r, right - r, front - r, front, 64, radial);
  panel(left, left + r, back + r, front - r, radial, 40);
  panel(right - r, right, back + r, front - r, radial, 40);
  for (const [corner, [dx, dz]] of CORNERS.entries()) {
    const x = dx > 0 ? right - r : left + r,
      z = dz > 0 ? front - r : back + r;
    const centre = vertex(x, z);
    let previous = centre;
    for (let ring = 1; ring <= radial; ring++) {
      const start = mesh.vertices.length / 3;
      for (let i = 0; i <= segments; i++) {
        const angle = ((corner + i / segments) * Math.PI) / 2;
        const current = vertex(
          x + ((r * ring) / radial) * Math.cos(angle),
          z + ((r * ring) / radial) * Math.sin(angle),
        );
        if (i) {
          mesh.up(current, current - 1, ring === 1 ? centre : previous + i - 1);
          if (ring > 1) mesh.up(current, previous + i - 1, previous + i);
        }
      }
      previous = start;
    }
  }
}

function rolledEdge(mesh: TrayMesh, plate: Plate, rim: (inset: number) => THREE.Vector2[]) {
  const n = rim(0).length;
  let upper = -1;
  for (const [inset, drop] of [
    [0, 0],
    [-0.064, -0.039],
    [-0.121, -0.051],
    [-0.167, -0.028],
    [-0.19, 0.027],
    [-0.19, 0.105],
    [-0.168, 0.19],
    [ROLLED_EDGE.inset, ROLLED_EDGE.drop],
  ]) {
    const lower = mesh.loop(
      rim(inset),
      0,
      0.45,
      (_x, z) => TRAY.rimHeight - drop + (plate.tilt ?? 0) * z,
    );
    if (upper >= 0) {
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        mesh.indices.push(upper + i, upper + j, lower + i, upper + j, lower + j, lower + i);
      }
    }
    upper = lower;
  }
}

function pressSheet(mesh: TrayMesh, detail: number, plate: Plate, offset: number) {
  const height = (x: number, z: number) => localTrayHeight(x, z, plate) + offset;
  const segments = Math.max(offset === 0 ? 32 : 12, Math.ceil(32 * detail));
  const sectors = Math.max(offset === 0 ? 68 : 36, Math.ceil(80 * detail));
  const rim = (inset: number) => plateOutline(plate, inset, RIM_SEGMENTS);
  const bounds = wellFor(plate);
  const well = (inset: number) => wellOutline(plate, inset, segments);
  const bowls = bowlsFor(plate);
  const rimRun = pressRun(TRAY.rimHeight, TRAY.rimLipAngle);
  const press = pressRun(PRESS.depth, PRESS.lipAngle);
  mesh.cap(
    rim(rimRun),
    [
      ...(bounds ? [well(0)] : []),
      ...bowls.map(({ x, z, radius }) => circle(x, z, radius, sectors)),
    ],
    height,
  );

  pressedPatch(mesh, rim, rimRun, Math.ceil(23 * detail), height);
  for (const { x, z, radius } of bowls) {
    const makeLoop = (inset: number) => circle(x, z, radius - inset, sectors);
    const inner = pressedPatch(
      mesh,
      makeLoop,
      press,
      Math.ceil((plate.id === "home" ? 24 : 34) * detail),
      height,
      radius,
    );
    const count = makeLoop(0).length;
    const centre = mesh.vertices.length / 3;
    mesh.vertex(x, height(x, z), z, 0, 0);
    for (let index = 0; index < count; index++)
      mesh.up(inner + index, inner + ((index + 1) % count), centre);
  }
  if (bounds) {
    pressedPatch(mesh, well, press, Math.ceil((plate.id === "home" ? 24 : 34) * detail), height);
    if (SPINES.some((spine) => spine.plate === plate))
      wellFloor(mesh, plate, bounds, press, segments);
    else mesh.cap(well(press), [], height);
  }
}

export function trayGeometry(detail = 1, plate = HOME, shell = true) {
  const mesh = new TrayMesh();
  pressSheet(mesh, detail, plate, 0);
  const topCount = mesh.vertices.length / 3;
  if (shell) rolledEdge(mesh, plate, (inset) => plateOutline(plate, inset, RIM_SEGMENTS));
  const geometry = mesh.geometry();
  const normals = geometry.getAttribute("normal");
  const n = new THREE.Vector3();
  const height = (x: number, z: number) => localTrayHeight(x, z, plate);
  const delta = 0.024;
  for (let i = 0; i < topCount; i++) {
    const x = mesh.vertices[i * 3],
      z = mesh.vertices[i * 3 + 2];
    n.set(
      height(x - delta, z) - height(x + delta, z),
      delta * 2,
      height(x, z - delta) - height(x, z + delta),
    ).normalize();
    normals.setXYZ(i, n.x, n.y, n.z);
  }
  return geometry;
}

/** The underside returns from the rolled lip and follows every pressed compartment. */
export function pressedUnderside(plate: Plate) {
  const mesh = new TrayMesh();
  const outer = plateOutline(plate, ROLLED_EDGE.inset, RIM_SEGMENTS);
  const rim = plateOutline(plate, 0, RIM_SEGMENTS);
  const rolled = (drop: number, z: number) => TRAY.rimHeight - drop + (plate.tilt ?? 0) * z;
  // Bury the very bottom of the pressed foot just below the sand surface.
  const thickness = TRAY.thickness + 0.035;
  mesh.loop(outer, 0, 0, (_x, z) => rolled(ROLLED_EDGE.drop, z));
  mesh.loop(rim, 0, 0, (_x, z) => rolled(thickness, z));
  for (let i = 0; i < rim.length; i++) {
    const next = (i + 1) % rim.length;
    mesh.indices.push(i, next, i + rim.length, next, next + rim.length, i + rim.length);
  }
  const undersideStart = mesh.indices.length;
  pressSheet(mesh, 0.25, plate, -thickness);
  for (let i = undersideStart; i < mesh.indices.length; i += 3) {
    const index = mesh.indices[i];
    mesh.indices[i] = mesh.indices[i + 1];
    mesh.indices[i + 1] = index;
  }
  const geometry = mesh.geometry();
  geometry.deleteAttribute("finish");
  return geometry;
}

// Each hem lies on the deck for a metre. Narrow the cloth at the landing so its
// corners clear the sidewall as they fold over the bead.
function hemWeight(distance: number) {
  const t = Math.max(0, Math.min(1, distance / 2.8));
  return 1 - t * t * (3 - 2 * t);
}

function clothHeight(y: number, distance: number) {
  return y + 0.046 + 0.066 * Math.exp(-(((distance - 0.09) / 0.17) ** 2));
}

export function returnGeometry(ramp: ReturnRamp) {
  const mesh = new TrayMesh();
  const uvs: number[] = [];
  const spans = 40;
  const along = [
    -1,
    -0.7,
    -0.42,
    -0.23,
    -0.1,
    0,
    0.1,
    0.22,
    0.4,
    ...Array.from({ length: 37 }, (_, i) => 0.4 + ((ramp.length - 0.4) * (i + 1)) / 37),
  ];
  const rows = along.length - 1;
  for (let row = 0; row <= rows; row++) {
    for (let span = 0; span <= spans; span++) {
      const distance = along[row];
      const across = (span / spans - 0.5) * (ramp.width - 4.0 * hemWeight(distance));
      const [x, z] = rampPoint(ramp, distance, across);
      mesh.vertex(x, clothHeight(heightAt(x, z), distance), z, 0, 0);
      uvs.push(span / spans, 1 - (distance + 1) / (ramp.length + 1));
    }
  }
  for (let row = 0; row < rows; row++) {
    for (let span = 0; span < spans; span++) {
      const vertex = row * (spans + 1) + span;
      mesh.up(vertex, vertex + 1, vertex + spans + 1);
      mesh.up(vertex + 1, vertex + spans + 2, vertex + spans + 1);
    }
  }
  const geometry = mesh.geometry();
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  return geometry;
}

export function tabletopGeometry() {
  const mesh = new TrayMesh();
  const { halfWidth: x, halfDepth: z } = TABLE;
  mesh.cap(
    [
      new THREE.Vector2(-x, -z),
      new THREE.Vector2(x, -z),
      new THREE.Vector2(x, z),
      new THREE.Vector2(-x, z),
    ],
    [],
    () => TABLE.y,
  );
  return mesh.geometry();
}

export function crossingGeometry(link: Crossing) {
  const mesh = new TrayMesh();
  const uvs: number[] = [];
  const spans = 32;
  const centreStart = crossingPoint(link, link.cross, 0);
  const centreEnd = crossingPoint(link, link.cross, 1);
  const length = Math.hypot(centreEnd[0] - centreStart[0], centreEnd[2] - centreStart[2]);
  const hem = [-1, -0.65, -0.35, -0.17, 0, 0.1, 0.22, 0.42];
  const distances = [
    ...hem,
    ...Array.from({ length: 12 }, (_, i) => 0.42 + ((length - 0.84) * (i + 1)) / 13),
    ...hem.toReversed().map((d) => length - d),
  ];
  const rows = distances.length - 1;
  for (let span = 0; span <= spans; span++) {
    for (let row = 0; row <= rows; row++) {
      const along = distances[row];
      const edgeDistance = Math.min(along, length - along);
      const cross =
        link.cross + (span / spans - 0.5) * (link.width - 3.3 * hemWeight(edgeDistance));
      const t = Math.max(0, Math.min(1, along / length));
      let [x, y, z] = crossingPoint(link, cross, t);
      if (along < 0 || along > length) {
        const offset = along < 0 ? along : along - length;
        if (link.alongX) x += offset;
        else z += offset;
        y = heightAt(x, z);
      }
      mesh.vertex(x, clothHeight(y, edgeDistance), z, 0, 0);
      uvs.push(span / spans, (along + 1) / (length + 2));
      if (row === 0 || span === 0) continue;
      const v = span * (rows + 1) + row;
      mesh.up(v, v - 1, v - rows - 1);
      mesh.up(v - 1, v - rows - 2, v - rows - 1);
    }
  }
  const geo = mesh.geometry();
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}
