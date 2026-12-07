import { equal, ok } from "node:assert";
import { test } from "node:test";
import * as THREE from "three";
import { APRON, CAUSEWAYS } from "./beachRoutes";
import { plateBody } from "./plate-body";
import { PILLARS, SPAWNS } from "./features";
import {
  pressedUnderside,
  trayGeometry,
  wellOutline,
  plateOutline,
  RIM_SEGMENTS,
  ROLLED_EDGE,
} from "./mesh";
import { heightAt, normalAt, plateAt, pressHeight, zoneAt, localTrayHeight } from "./surface";
import {
  bowlsFor,
  wellFor,
  FLIPPED,
  HIGH_STACK,
  HOME,
  PLATES,
  SPOONS,
  SPINES,
  TABLE,
  TILTED,
  TUMBLERS,
  platePoint,
  type Plate,
} from "./tray";

test("the trays and table have finite heights and unit normals", () => {
  for (let x = -TABLE.halfWidth; x <= TABLE.halfWidth; x += 1.25) {
    for (let z = -TABLE.halfDepth; z <= TABLE.halfDepth; z += 1.25) {
      ok(Number.isFinite(heightAt(x, z)), `${x}, ${z}`);
      ok(Math.abs(Math.hypot(...normalAt(x, z)) - 1) < 1e-8);
    }
  }
});

test("spawns clear the obstacles and the rim", () => {
  const clearance = 0.4;
  for (const { id, x, z, plate } of SPAWNS) {
    ok(Math.abs(x) + clearance < TABLE.halfWidth && Math.abs(z) + clearance < TABLE.halfDepth, id);
    ok(plateAt(x, z) === (plate ?? null), id);
    ok(
      PILLARS.every((pillar) => Math.hypot(x - pillar.x, z - pillar.z) > pillar.radius + clearance),
      id,
    );
    ok(normalAt(x, z)[1] > 0.64, id);
  }
  for (const plate of PLATES)
    ok(
      SPAWNS.some((spawn) => spawn.plate === plate.id),
      plate.id,
    );
  const deck = SPAWNS.find((spawn) => spawn.id === "deck");
  ok(deck && zoneAt(deck.x, deck.z) === "deck");
});

test("the thali has three bowls down the left and four across the top with one shared corner", () => {
  const bowls = bowlsFor(HOME);
  const leftX = Math.min(...bowls.map((b) => b.x));
  const topZ = Math.min(...bowls.map((b) => b.z));
  equal(bowls.length, 6);
  equal(new Set(bowls.map((b) => `${b.x},${b.z}`)).size, 6);
  equal(bowls.filter((b) => b.x === leftX).length, 3);
  equal(bowls.filter((b) => b.z === topZ).length, 4);
  equal(bowls.filter((b) => b.x === leftX && b.z === topZ).length, 1);
  for (const { x, z } of bowls) {
    ok(heightAt(x, z) < HOME.deckHeight);
    ok(PILLARS.every((p) => Math.hypot(x - p.x, z - p.z) > p.radius));
  }
});

test("each rotated tray is continuous at its bowl and well lips", () => {
  const delta = 0.002;
  for (const plate of PLATES) {
    for (const bowl of bowlsFor(plate)) {
      for (let i = 0; i < 24; i++) {
        const angle = (i * Math.PI) / 12;
        const sample = (epsilon: number) =>
          heightAt(
            ...platePoint(
              plate,
              bowl.x + Math.cos(angle) * (bowl.radius + epsilon),
              bowl.z + Math.sin(angle) * (bowl.radius + epsilon),
            ),
          );
        ok(Math.abs(sample(-delta) - sample(delta)) < 0.02, `${plate.id} ${bowl.id}`);
      }
    }
    const well = wellFor(plate);
    if (!well) continue;
    for (const z of [-1, 1, 10, 14]) {
      const outside = heightAt(...platePoint(plate, well.minX - delta, z));
      const inside = heightAt(...platePoint(plate, well.minX + delta, z));
      ok(Math.abs(inside - outside) < 0.02, plate.id);
    }
  }
});

test("the breakfast plate sits alone on level sand", () => {
  for (const [x, z] of [
    [-52, 0],
    [49, 2],
    [0, -42],
    [24, 44],
  ]) {
    ok(plateAt(x, z) === null);
    ok(heightAt(x, z) === TABLE.y);
    ok(normalAt(x, z)[1] === 1);
  }
});

test("the raised folds and kidney rim follow the riding surface", () => {
  for (const ridge of SPINES) {
    const shape = trayGeometry(0.55, ridge.plate, false);
    const sheet = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const ray = new THREE.Raycaster();
    for (let i = 1; i < 36; i++) {
      const t = (i + 0.17) / 36,
        x = ridge.start + (ridge.end - ridge.start) * t;
      for (const v of [-0.87, -0.41, 0.037, 0.52, 0.91]) {
        const z = ridge.centre(x, t) + v * ridge.halfWidth * Math.sin(Math.PI * t) ** 0.65;
        ray.set(new THREE.Vector3(x, 15, z), new THREE.Vector3(0, -1, 0));
        const hits = ray.intersectObject(sheet);
        ok(hits.length === 1, `${ridge.plate.id} has ${hits.length} sheets at ${x}, ${z}`);
        ok(Math.abs(hits[0].point.y - localTrayHeight(x, z, ridge.plate)) < 0.16, ridge.plate.id);
      }
    }
    sheet.material.dispose();
    shape.dispose();
  }
  for (const point of wellOutline(TUMBLERS)) {
    ok(Math.abs(localTrayHeight(point.x, point.y, TUMBLERS)) < 0.002);
  }
});

test("the plate undersides clear the riding surface at the deepest outer compartments", () => {
  const rays = new THREE.Raycaster();
  const samples: [Plate, number, number][] = [
    [HOME, -24.5, -19.75],
    [SPOONS, -29, -3.25],
    [HIGH_STACK, -13.25, -22.75],
    [TUMBLERS, -29.75, -13.75],
    [FLIPPED, -27.5, -18.25],
    [TILTED, 30.25, -13.75],
  ];
  for (const [plate, x, z] of samples) {
    const body = plateBody(plate);
    body.updateMatrixWorld();
    const [wx, wz] = platePoint(plate, x, z);
    rays.set(new THREE.Vector3(wx, 25, wz), new THREE.Vector3(0, -1, 0));
    const shell = rays.intersectObject(body.children[0])[0];
    ok(shell && shell.point.y < plate.deckHeight + pressHeight(x, z, plate), plate.id);
    for (const mesh of body.children) {
      if (mesh instanceof THREE.Mesh) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    }
  }
});

test("the rolled rims and sidewalls meet at the same ring on every plate", () => {
  for (const plate of PLATES) {
    const sheet = trayGeometry(0.55, plate);
    const body = plateBody(plate);
    const side = body.children[0];
    ok(side instanceof THREE.Mesh);
    const positions = side.geometry.getAttribute("position");
    const lip = sheet.getAttribute("position");
    const contour = plateOutline(plate, ROLLED_EDGE.inset, RIM_SEGMENTS);
    for (let i = 0; i < contour.length; i++) {
      const j = lip.count - contour.length + i;
      for (const axis of ["getX", "getY", "getZ"] as const)
        ok(Math.abs(positions[axis](i) - lip[axis](j)) < 0.00001, plate.id);
    }
    sheet.dispose();
    for (const part of body.children)
      if (part instanceof THREE.Mesh) {
        part.geometry.dispose();
        part.material.dispose();
      }
  }
});

test("the phone mesh follows the turned corner of the kidney and the tilted well", () => {
  const points: [Plate, number, number][] = [
    [TUMBLERS, -10.758, 15.928],
    [TILTED, -17.649, 18.162],
  ];
  const ray = new THREE.Raycaster();
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  for (const [plate, x, z] of points) {
    const surface = trayGeometry(0.55, plate, false);
    ray.set(new THREE.Vector3(x, 15, z), new THREE.Vector3(0, -1, 0));
    const hits = ray.intersectObject(new THREE.Mesh(surface, material));
    ok(
      hits.length === 1 && Math.abs(hits[0].point.y - localTrayHeight(x, z, plate)) < 0.03,
      plate.id,
    );
    surface.dispose();
  }
  material.dispose();
});

test("the thali is a closed shell with outward-facing walls under every bowl", () => {
  const top = trayGeometry(0.85, HOME);
  const lower = pressedUnderside(HOME);
  const vertices = new Map<string, number>();
  const edges = new Map<string, { count: number; winding: number }>();
  for (const geometry of [top, lower]) {
    const positions = geometry.getAttribute("position");
    const ids = Array.from({ length: positions.count }, (_, i) => {
      const key = [positions.getX(i), positions.getY(i), positions.getZ(i)]
        .map((n) => Math.round(n * 1e4))
        .join(",");
      const id = vertices.get(key) ?? vertices.size;
      vertices.set(key, id);
      return id;
    });
    const index = geometry.getIndex();
    ok(index);
    for (let i = 0; i < index.count; i += 3) {
      for (let j = 0; j < 3; j++) {
        const a = ids[index.getX(i + j)],
          b = ids[index.getX(i + ((j + 1) % 3))];
        const key = Math.min(a, b) + ":" + Math.max(a, b);
        const edge = edges.get(key) ?? { count: 0, winding: 0 };
        edge.count++;
        edge.winding += Math.sign(b - a);
        edges.set(key, edge);
      }
    }
  }
  for (const [key, edge] of edges) {
    equal(edge.count, 2, key);
    equal(edge.winding, 0, key);
  }

  const material = new THREE.MeshBasicMaterial({ side: THREE.FrontSide });
  const below = new THREE.Mesh(lower, material);
  const ray = new THREE.Raycaster();
  for (const { x, z, radius } of bowlsFor(HOME)) {
    for (const t of [0.003, 0.24, 0.55, 0.78, 0.98, 1.02]) {
      ray.set(new THREE.Vector3(x + radius * t, -9, z + 0.01), new THREE.Vector3(0, 1, 0));
      const hits = ray.intersectObject(below);
      equal(hits.length, 1);
      ok(hits[0].point.y < heightAt(x + radius * t, z + 0.01) - 0.17);
    }
  }
  material.dispose();
  top.dispose();
  lower.dispose();
});

test("keeps a causeway shoulder's normal off the plate wall beside it", () => {
  for (const ramp of CAUSEWAYS)
    for (let across = -8.9; across <= 8.9; across += 0.1) {
      if (Math.abs(across) <= APRON.ridingHalfWidth) continue;
      const x = ramp.x + ramp.nx * 0.02 + ramp.nz * across,
        z = ramp.z + ramp.nz * 0.02 - ramp.nx * across;
      if (plateAt(x, z)) continue;
      const [nx, ny, nz] = normalAt(x, z);
      // The shoulder falls away from the spine and never toward the plate.
      ok(ny > 0.38, `${ramp.x},${ramp.z} ${across.toFixed(1)} ${ny}`);
      ok(nx * ramp.nx + nz * ramp.nz > -0.05, `${ramp.x},${ramp.z} ${across.toFixed(1)}`);
    }
});
