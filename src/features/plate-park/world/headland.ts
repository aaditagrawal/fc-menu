import * as THREE from "three";
import { coastalMesh } from "./coastal-mesh";

// DGLL's Kaup station photograph shows five painted masonry bands, a red lantern
// cap, and a white stairway descending the black granite outcrop.
export function headland() {
  const { add, finish } = coastalMesh();
  function rock(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tilt: number,
    color: string,
  ) {
    const granite = z > -195;
    const chunk = new THREE.IcosahedronGeometry(1, granite ? 4 : 2).rotateY(x);
    const verts = chunk.getAttribute("position");
    for (let j = 0; j < verts.count; j++) {
      const u = verts.getX(j),
        v = verts.getY(j),
        t = verts.getZ(j);
      const grain = Math.sin(u * 14 + t * 8 + v * 2) * Math.cos(t * 9 - v * 4);
      const joint = Math.cos(9 * t - 4 * u + 3 * v);
      const rough = granite ? 1 + 0.043 * grain + 0.034 * joint : 1 + 0.014 * grain;
      verts.setXYZ(j, u * w * rough, v * h * rough, t * d * rough);
    }
    chunk.rotateZ(tilt).translate(x, y, z);
    chunk.computeVertexNormals();
    add(chunk, color);
  }

  // Low laterite bluffs across the inlet recede into the damp evening air.
  for (const [x, y, z, w, h, d, tilt, color] of [
    [-188, -14, -262, 193, 46, 46, -0.07, "#b18d99"],
    [-128, -11, -238, 115, 27, 29, -0.1, "#b69a9a"],
    [-166, -12, -207, 127, 29, 48, -0.075, "#9e8c8d"],
    [-99, -12, -176, 80, 18, 31, -0.1, "#917d76"],
  ] as const)
    rock(x, y, z, w, h, d, tilt, color);

  const x = 1.8,
    z = -165;
  rock(x, -9.9, z, 38, 17.5, 21, -0.03, "#776965");
  rock(x - 18, -9.2, z + 5.8, 15, 10, 16, 0.21, "#685e62");
  rock(x + 16, -9, z + 3.7, 21, 10.2, 16, -0.16, "#82716c");
  rock(x + 31, -9.2, z + 9.5, 11.5, 4.1, 6, -0.08, "#766873");
  rock(x - 32, -9.3, z + 15, 6.3, 4.2, 5.0, -0.29, "#746768");
  rock(x + 5, -8.9, z + 19, 7.8, 4.2, 4.1, -0.16, "#685f67");

  for (const [offset, deep, width, height, tilt, color] of [
    [-22, 12, 9, 4.6, 0.22, "#796861"],
    [-16, 14.4, 9.8, 5.4, 0.23, "#625b59"],
    [-8, 17.2, 10.6, 4.8, 0.2, "#847369"],
    [2, 19, 7.3, 3.4, 0.13, "#6f6062"],
    [13, 16.7, 7.8, 3.5, -0.14, "#817067"],
    [23, 12.6, 8.0, 2.9, -0.18, "#7d6c64"],
  ] as const)
    rock(x + offset, -6.7, z + deep, width, height, 4.4, tilt, color);

  const drum = (y: number, upper: number, lower: number, height: number, color: string) =>
    add(new THREE.CylinderGeometry(upper, lower, height, 32).translate(x, y, z), color);
  const box = (dx: number, y: number, dz: number, w: number, h: number, d: number, color: string) =>
    add(new THREE.BoxGeometry(w, h, d).translate(x + dx, y, z + dz), color);

  const base = 6.5,
    band = 5.7;
  drum(base, 4.25, 4.65, 1.4, "#c8afa0");
  for (let i = 0; i < 5; i++) {
    const radius = 3.17 - i * 0.064;
    drum(
      base + 0.65 + (i + 0.5) * band,
      radius - 0.064,
      radius,
      band + 0.015,
      i % 2 ? "#f5e6d6" : "#3a3945",
    );
    box(
      -0.4,
      base + 3.5 + i * band,
      radius - 0.03,
      0.52,
      1.08,
      0.22,
      i % 2 ? "#65595c" : "#978581",
    );
  }
  const cornice = base + 0.65 + band * 5;
  drum(cornice, 3.43, 2.93, 1, "#393641");
  drum(cornice + 0.49, 3.56, 3.46, 0.42, "#eee5d7");
  drum(cornice + 1.8, 2.16, 2.18, 2.35, "#eddec5");
  drum(cornice + 3.78, 2.12, 2.12, 1.85, "#96a0a6");
  box(-0.35, cornice + 3.7, 2.11, 0.9, 1.29, 0.08, "#fff1bc");
  for (let i = 0; i < 14; i++) {
    const a = (i * Math.PI * 2) / 14;
    box(3.35 * Math.cos(a), cornice + 1.29, 3.35 * Math.sin(a), 0.105, 1.24, 0.105, "#5a555a");
    if (i % 2 === 0)
      box(2.12 * Math.cos(a), cornice + 3.75, 2.12 * Math.sin(a), 0.13, 1.85, 0.13, "#5a555a");
  }
  for (const h of [1.26, 1.9])
    add(
      new THREE.TorusGeometry(3.35, 0.085, 5, 32).rotateX(Math.PI / 2).translate(x, cornice + h, z),
      "#716470",
    );
  drum(cornice + 5.31, 0.78, 2.43, 1.72, "#c75340");
  drum(cornice + 6.37, 0.25, 0.83, 0.58, "#bd5746");
  drum(cornice + 6.94, 0.07, 0.11, 0.7, "#494454");

  box(-8.4, 6.95, -0.4, 5.9, 3.6, 4, "#d1bba6");
  for (const sign of [-1, 1])
    add(
      new THREE.BoxGeometry(6.6, 0.44, 2.9)
        .rotateX(sign * 0.44)
        .translate(x - 8.4, 9.04, z - 0.4 + sign * 1.18),
      "#66616b",
    );
  for (let i = 0; i < 18; i++) {
    box(3.2 + i * 0.88, 6.9 - i * 0.55, 3 + i * 0.4, 1.2, 0.31, 2.12, "#ccbaaa");
  }
  const root = finish();
  return {
    root,
    dispose() {
      root.geometry.dispose();
      root.material.dispose();
    },
  };
}
