import * as THREE from "three";
import { SUN_DIRECTION } from "../look/stage";
import { plateOutline, pressedUnderside, RIM_SEGMENTS, ROLLED_EDGE } from "./mesh";
import { TABLE, TRAY, type Plate } from "./tray";

const palette = {
  home: ["#e1daca", "#988f86", "#495367"],
  spoons: ["#ede9d6", "#67949e", "#355463"],
  "high-stack": ["#f6ebce", "#4e7682", "#303f58"],
  tumblers: ["#d6e7df", "#58979b", "#395f6b"],
  flipped: ["#dbd3c3", "#9b8b7b", "#515969"],
  tilted: ["#f0dec6", "#b76a4d", "#714936"],
};

type Profile = [inset: number, y: number, paint: string];

function sidewall(plate: Plate, material?: THREE.Material) {
  const [light, mid, dark] = palette[plate.id];
  const rings: Profile[] = [];
  const layers = plate.id === "high-stack" ? 5 : 1;
  for (let i = 0; i < layers; i++) {
    const inset = i * 0.23;
    const y = TRAY.rimHeight - i * 1.26;
    // The uppermost lip meets the riding sheet. Each lower plate reveals a turned bead,
    // its shadow groove, and the flare of its belly before the next lip.
    if (i === 0) rings.push([ROLLED_EDGE.inset, y - ROLLED_EDGE.drop, light]);
    else rings.push([inset + 0.04, y - 0.17, light], [inset - 0.13, y - 0.24, light]);
    rings.push(
      [inset - 0.18, y - 0.37, mid],
      [inset - 0.07, y - 0.49, dark],
      [inset + 0.43, y - 1.02, mid],
      [inset + 1.18, y - 1.55, light],
    );
    if (i + 1 < layers) rings.push([inset + 2.12, y - 1.47, dark], [inset + 1.9, y - 1.54, dark]);
  }
  const base = TABLE.y - plate.deckHeight;
  const lowest = rings[rings.length - 1][1];
  const inner = Math.min(base + 0.28, -3.63 - (plate.tilt ?? 0) * TRAY.halfDepth);
  rings.push(
    [4.2, Math.min(-2.65, lowest - 0.45), mid],
    [6.2, inner, dark],
    [10.3, inner, dark],
    [10.4, Math.min(inner - 0.05, base + 0.17), mid],
    [10.65, Math.min(inner - 0.07, base + 0.05), dark],
    [11.0, base - 0.13, dark],
  );
  const pos: number[] = [],
    cols: number[] = [],
    indices: number[] = [];
  for (let j = 0; j < rings.length; j++) {
    const [inset, y, color] = rings[j];
    const rim = plateOutline(plate, inset, RIM_SEGMENTS);
    const n = rim.length;
    rim.forEach((p, i) => {
      const next = rim[(i + 1) % n],
        prev = rim[(i + n - 1) % n];
      const dx = next.x - prev.x,
        dz = next.y - prev.y;
      const sun = (0.72 * dz + 0.59 * dx) / Math.hypot(dx, dz);
      const tint = new THREE.Color(color).multiplyScalar(0.72 + 0.26 * Math.max(0, sun));
      const tilt = (plate.tilt ?? 0) * p.y * Math.min(1, Math.max(0, (y - base - 0.5) / 2));
      pos.push(p.x, y + tilt, p.y);
      cols.push(tint.r, tint.g, tint.b);
      if (j) {
        const a = (j - 1) * n + i,
          b = (j - 1) * n + ((i + 1) % n);
        indices.push(a, b + n, b, a, a + n, b + n);
      }
    });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new THREE.Mesh(
    geometry,
    material ?? new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
  );
}

function contactShadow(plate: Plate) {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const color = new THREE.Color("#554753");
  // The broad undercut exposes the sand beneath the foot when viewed from rider height.
  for (const [k, [inset, alpha]] of [
    [15, 0.62],
    [7, 0.59],
    [1, 0.51],
    [-0.65, 0.32],
    [-3, 0],
  ].entries()) {
    const contour = plateOutline(plate, inset, RIM_SEGMENTS);
    const n = contour.length;
    contour.forEach((p, i) => {
      const offset = (TRAY.rimHeight + plate.deckHeight - TABLE.y) * 1.65;
      positions.push(
        p.x - SUN_DIRECTION.x * offset,
        TABLE.y - plate.deckHeight + 0.035,
        p.y - SUN_DIRECTION.z * offset,
      );
      colors.push(color.r, color.g, color.b, alpha);
      if (k) {
        const a = (k - 1) * n + i,
          b = (k - 1) * n + ((i + 1) % n);
        indices.push(a, b, a + n, b, b + n, a + n);
      }
    });
  }
  const mesh = new THREE.BufferGeometry();
  mesh.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  mesh.setAttribute("color", new THREE.Float32BufferAttribute(colors, 4));
  mesh.setIndex(indices);
  return new THREE.Mesh(
    mesh,
    new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      side: THREE.DoubleSide,
    }),
  );
}

export function plateBody(plate: Plate, material?: THREE.Material) {
  const group = new THREE.Group();
  group.position.set(plate.centre[0], plate.deckHeight, plate.centre[1]);
  group.rotation.y = plate.rotation;
  const body =
    plate.id === "home"
      ? new THREE.Mesh(
          pressedUnderside(plate),
          material ??
            new THREE.MeshStandardMaterial({
              color: "#ecebe0",
              roughness: 0.68,
              side: THREE.DoubleSide,
            }),
        )
      : sidewall(plate, material);
  group.add(body, contactShadow(plate));
  return group;
}
