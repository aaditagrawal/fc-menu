import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { TABLE } from "./tray";

// A small flock feeds along the high-tide line and lifts as the bike approaches.
export function sandpipers() {
  const root = new THREE.Group();
  const parts: THREE.BufferGeometry[] = [];
  function add(g: THREE.BufferGeometry, tint: string) {
    if (g.index) {
      const expanded = g.toNonIndexed();
      g.dispose();
      g = expanded;
    }
    g.deleteAttribute("uv");
    const c = new THREE.Color(tint),
      colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i);
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    parts.push(g);
  }
  function oval(
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    color: string,
  ) {
    add(new THREE.SphereGeometry(1, 14, 9).scale(sx, sy, sz).translate(x, y, z), color);
  }
  oval(0, 0.29, 0, 0.12, 0.145, 0.25, "#ded7c5");
  oval(0, 0.34, 0.035, 0.117, 0.101, 0.24, "#72675f");
  oval(0, 0.43, -0.175, 0.106, 0.108, 0.12, "#b6a998");
  for (const side of [-1, 1]) {
    oval(0.089 * side, 0.45, -0.215, 0.017, 0.017, 0.017, "#281f25");
    add(
      new THREE.CylinderGeometry(0.01, 0.008, 0.19, 5).translate(side * 0.05, 0.107, 0.025),
      "#54483c",
    );
    add(
      new THREE.ConeGeometry(0.012, 0.069, 5)
        .rotateX(-Math.PI / 2)
        .translate(side * 0.05, 0.02, 0.001),
      "#54483c",
    );
  }
  add(
    new THREE.ConeGeometry(0.032, 0.157, 8).rotateX(-Math.PI / 2).translate(0, 0.421, -0.34),
    "#4b3f3b",
  );
  const bodyGeo = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  const bodyInk = new THREE.MeshLambertMaterial({ vertexColors: true });
  const wing = new THREE.BufferGeometry();
  wing.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [
        0.06, 0.34, -0.11, 0.39, 0.395, 0.001, 0.56, 0.32, 0.235, 0.06, 0.34, -0.11, 0.56, 0.32,
        0.235, 0.09, 0.35, 0.2, 0.09, 0.35, 0.2, 0.56, 0.32, 0.235, 0.29, 0.35, 0.2,
      ],
      3,
    ),
  );
  wing.computeVertexNormals();
  const wingInk = new THREE.MeshBasicMaterial({ color: "#71615d", side: THREE.DoubleSide });
  const sites = [
    [-3.8, 41, 8, 47],
    [-32, 40, -49, 45],
    [67, 39, 78, 46],
    [-23, -95, -38, -98],
  ];
  const birds = sites.flatMap(([x, z, tx, tz], k) =>
    Array.from({ length: 4 }, (_, j) => {
      const ix = Math.sin(j * 5.6 + k) * 1.7,
        iz = j * 0.65;
      return {
        x: x + ix,
        z: z + iz,
        tx: tx + ix,
        tz: tz + iz,
        t: -10,
        cool: 0,
        seed: k * 4 + j,
        yaw: j * 0.82,
      };
    }),
  );
  const bodies = new THREE.InstancedMesh(bodyGeo, bodyInk, birds.length);
  const wings = new THREE.InstancedMesh(wing, wingInk, birds.length * 2);
  bodies.frustumCulled = wings.frustumCulled = false;
  root.add(bodies, wings);
  const pose = new THREE.Object3D(),
    flap = new THREE.Object3D(),
    mat = new THREE.Matrix4();
  return {
    root,
    update(time: number, dt: number, rx: number, rz: number) {
      for (let i = 0; i < birds.length; i++) {
        const b = birds[i];
        if (
          time > b.cool &&
          b.t === -10 &&
          (rx - b.x) ** 2 + (rz - b.z) ** 2 < (8.5 + 0.45 * (i % 4)) ** 2
        ) {
          b.t = -0.06 * (i % 4);
          b.yaw = Math.atan2(b.x - b.tx, b.z - b.tz);
        }
        if (b.t !== -10) b.t += dt;
        const u = THREE.MathUtils.clamp(b.t / 3.1, 0, 1);
        const h = Math.sin(Math.PI * u) ** 0.8;
        pose.position.set(
          b.x + (b.tx - b.x) * u,
          TABLE.y + 0.025 + 3.6 * h,
          b.z + (b.tz - b.z) * u,
        );
        pose.rotation.set(
          0.13 * Math.sin(time * 3.7 + b.seed) * (1 - h) - 0.13 * h,
          b.yaw,
          0.09 * h * Math.sin(u * 6 + b.seed),
        );
        pose.scale.setScalar(1.35);
        pose.updateMatrix();
        bodies.setMatrixAt(i, pose.matrix);
        for (let k = 0; k < 2; k++) {
          const side = k ? 1 : -1;
          flap.scale.set(side, 1, 1);
          flap.position.set(0, 0.35, 0);
          const beat = (1 - h) * 1.24 + h * Math.sin(time * 18 + b.seed) * 0.62;
          flap.rotation.set(0, side * 0.66 * (1 - h), -side * beat);
          flap.updateMatrix();
          mat.copy(pose.matrix).multiply(flap.matrix).multiply(rest);
          wings.setMatrixAt(i * 2 + k, mat);
        }
        if (u === 1) {
          [b.x, b.tx] = [b.tx, b.x];
          [b.z, b.tz] = [b.tz, b.z];
          b.t = -10;
          b.cool = time + 4;
        }
      }
      bodies.instanceMatrix.needsUpdate = wings.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      bodies.dispose();
      wings.dispose();
      bodyGeo.dispose();
      bodyInk.dispose();
      wing.dispose();
      wingInk.dispose();
    },
  };
}
const rest = new THREE.Matrix4().makeTranslation(0, -0.35, 0);
