import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { lathe, mesh, metal } from "./kit";

/**
 * The Indian Kitchen's steel compartment tray: three round wells down the left, three across the
 * top and one big rectangular well, pressed into a thick slab with a rolled rim.
 * x runs across the tray, z towards the viewer, y up; the tray sits on y = 0.
 */

export const TRAY = {
  width: 4.4,
  depth: 3.1,
  /** Height of the tray's top face. */
  top: 0.3,
  corner: 0.32,
  wellRadius: 0.44,
  /** Round wells: left column front to back, then the top row left to right. */
  rounds: [
    [-1.62, 0.92],
    [-1.62, -0.02],
    [-1.62, -0.96],
    [-0.62, -0.96],
    [0.42, -0.96],
    [1.46, -0.96],
  ] satisfies Array<[number, number]>,
  /** The big well: centre x, centre z, width, depth. */
  big: [0.42, 0.46, 3.0, 1.66] satisfies [number, number, number, number],
  /** Floor height of every well. */
  floor: 0.05,
};

const BEVEL = 0.05;

function roundedRect<Outline extends THREE.Path>(
  path: Outline,
  centreX: number,
  centreZ: number,
  width: number,
  depth: number,
  radius: number,
) {
  // Shape space is (x, -z) because the extrusion is turned to lie flat.
  const left = centreX - width / 2;
  const right = centreX + width / 2;
  const near = -(centreZ + depth / 2);
  const far = -(centreZ - depth / 2);
  path.moveTo(left + radius, near);
  path.lineTo(right - radius, near);
  path.quadraticCurveTo(right, near, right, near + radius);
  path.lineTo(right, far - radius);
  path.quadraticCurveTo(right, far, right - radius, far);
  path.lineTo(left + radius, far);
  path.quadraticCurveTo(left, far, left, far - radius);
  path.lineTo(left, near + radius);
  path.quadraticCurveTo(left, near, left + radius, near);
  return path;
}

function flatten(geometry: THREE.ExtrudeGeometry) {
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, BEVEL, 0);
  return geometry;
}

function rimGeometry() {
  const { width, depth, corner } = TRAY;
  const path = roundedRect(new THREE.Path(), 0, 0, width - 0.06, depth - 0.06, corner);
  const points = path.getSpacedPoints(160).map(({ x, y }) => new THREE.Vector3(x, TRAY.top, -y));
  points.pop();
  const curve = new THREE.CatmullRomCurve3(points, true);
  return new THREE.TubeGeometry(curve, 240, 0.055, 10, true);
}

function slabGeometry() {
  const { width, depth, corner, top, wellRadius, rounds, big } = TRAY;
  // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- three.js class name
  const outline = roundedRect(new THREE.Shape(), 0, 0, width, depth, corner);
  for (const [x, z] of rounds) {
    const hole = new THREE.Path();
    hole.absarc(x, -z, wellRadius + BEVEL, 0, Math.PI * 2, true);
    outline.holes.push(hole);
  }
  const [bigX, bigZ, bigWidth, bigDepth] = big;
  outline.holes.push(
    roundedRect(new THREE.Path(), bigX, bigZ, bigWidth + BEVEL * 2, bigDepth + BEVEL * 2, 0.24),
  );
  return flatten(
    new THREE.ExtrudeGeometry(outline, {
      depth: top - BEVEL * 2,
      bevelEnabled: true,
      bevelThickness: BEVEL,
      bevelSize: BEVEL,
      bevelSegments: 2,
      curveSegments: 28,
    }),
  );
}

/** Closed solids the size of each well; drawn back-face only, so you see their insides. */
function wellsGeometry() {
  const { top, floor, wellRadius, rounds, big } = TRAY;
  const parts: THREE.BufferGeometry[] = [];
  for (const [x, z] of rounds) {
    const radius = wellRadius;
    const cup = lathe(
      [
        [0, floor],
        [radius * 0.72, floor],
        [radius * 0.88, floor + 0.04],
        [radius * 0.98, top - 0.08],
        [radius, top + 0.001],
        [0, top + 0.001],
      ],
      48,
    );
    cup.translate(x, 0, z);
    parts.push(cup.toNonIndexed());
  }
  const [bigX, bigZ, bigWidth, bigDepth] = big;
  const inset = 0.08;
  const tub = new THREE.ExtrudeGeometry(
    // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- three.js class name
    roundedRect(new THREE.Shape(), bigX, bigZ, bigWidth - inset * 2, bigDepth - inset * 2, 0.18),
    {
      depth: top - floor - inset * 2,
      bevelEnabled: true,
      bevelThickness: inset,
      bevelSize: inset,
      bevelSegments: 3,
      curveSegments: 10,
    },
  );
  tub.rotateX(-Math.PI / 2);
  tub.translate(0, floor + inset, 0);
  parts.push(tub);
  for (const part of parts) part.deleteAttribute("uv");
  return mergeGeometries(parts);
}

/** The empty tray: a solid slab-and-rim mesh plus the well interiors. */
export function steelTray(material: THREE.Material = metal()) {
  const group = new THREE.Group();
  const slab = slabGeometry();
  const rim = rimGeometry();
  slab.deleteAttribute("uv");
  rim.deleteAttribute("uv");
  const body = mergeGeometries([slab, rim.toNonIndexed()]);
  group.add(mesh(body, material));
  const inside = material.clone();
  inside.side = THREE.BackSide;
  const wells = mesh(wellsGeometry(), inside);
  wells.castShadow = false;
  group.add(wells);
  return group;
}
