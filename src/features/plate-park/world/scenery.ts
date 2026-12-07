import { TABLE } from "./tray";
import { LANDING, landingRise } from "./landing";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { seeded } from "../look/paint";
import { PALMS, LANDING_RAIL, FISH_BASKETS } from "./features";
import { beachSand } from "../look/sand";
import { toon } from "../look/toon";
import { heightAt } from "./surface";

export class Solids {
  private readonly parts: THREE.BufferGeometry[] = [];

  add(color: string, geometry: THREE.BufferGeometry) {
    const tint = new THREE.Color(color);
    const count = geometry.getAttribute("position").count;
    const colors = new Uint8Array(count * 3);
    const rgb = [tint.r, tint.g, tint.b].map((c) => Math.round(c * 255));
    for (let i = 0; i < colors.length; i += 3) colors.set(rgb, i);
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3, true));
    geometry.deleteAttribute("uv");
    this.parts.push(geometry);
  }

  box(color: string, x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0) {
    this.add(color, new THREE.BoxGeometry(w, h, d).rotateX(tilt).translate(x, y, z));
  }

  beam(color: string, from: THREE.Vector3, to: THREE.Vector3, width: number, depth = width) {
    const axis = to.clone().sub(from);
    const spin = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      axis.clone().normalize(),
    );
    const mid = from.clone().addScaledVector(axis, 0.5);
    this.add(
      color,
      new THREE.BoxGeometry(width, axis.length(), depth)
        .applyQuaternion(spin)
        .translate(mid.x, mid.y, mid.z),
    );
  }

  finish(root: THREE.Group) {
    const material = toon("#fff");
    material.vertexColors = true;
    for (const indexed of [true, false]) {
      const batch = this.parts.filter((part) => Boolean(part.index) === indexed);
      if (batch.length) root.add(new THREE.Mesh(mergeGeometries(batch), material));
    }
    this.parts.forEach((part) => part.dispose());
  }
}

function palmCrown(
  root: THREE.Group,
  centre: THREE.Vector3,
  scale: number,
  seed: number,
  material: THREE.Material,
) {
  const rand = seeded(seed);
  const positions: number[] = [],
    colors: number[] = [];
  const palettes = ["#347365", "#53865c", "#698e56", "#578059", "#719853", "#406e5a"].map(
    (c) => new THREE.Color(c),
  );
  const triangles = (
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    tint: THREE.Color,
    light: number,
  ) => {
    positions.push(...a.toArray(), ...b.toArray(), ...c.toArray());
    for (let i = 0; i < 3; i++) colors.push(tint.r * light, tint.g * light, tint.b * light);
  };
  for (let i = 0; i < 12; i++) {
    const tier = i < 7 ? 0 : i < 11 ? 1 : 2;
    const angle = tier === 0 ? (i * Math.PI * 2) / 7 + rand() * 0.28 : i * 2.39996 + rand() * 0.4;
    const length = scale * ([0.58, 0.46, 0.2][tier] + 0.15 * rand());
    const lift = scale * ([0.13, 0.21, 0.12][tier] + rand() * 0.065);
    const dip = scale * ([0.21, 0.09, -0.31][tier] + rand() * 0.055);
    const lean = (rand() - 0.5) * 0.7;
    const tint = palettes[i % palettes.length];
    const mid = (t: number) => {
      const heading = angle + t * t * lean;
      return new THREE.Vector3(
        centre.x + Math.cos(heading) * length * t,
        centre.y + Math.sin(t * Math.PI) * lift - dip * t * t,
        centre.z + Math.sin(heading) * length * t,
      );
    };
    const side = new THREE.Vector3(-Math.sin(angle), 0, Math.cos(angle));
    for (const sign of [-1, 1]) {
      const edge = (t: number) => {
        const width = Math.sin(t * Math.PI) ** 0.78 * length * 0.14;
        const p = mid(t).addScaledVector(side, sign * width);
        p.y -= width * 0.34;
        return p;
      };
      const light = sign === 1 ? 1.08 : 0.8;
      for (let k = 0; k < 6; k++) {
        const a = k / 6,
          b = (k + 1) / 6;
        triangles(mid(a), edge(a), edge(b), tint, light);
        triangles(mid(a), edge(b), mid(b), tint, light);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  root.add(new THREE.Mesh(geo, material));
  return geo;
}

function palmGrove(root: THREE.Group, solids: Solids, wind: { value: number }) {
  const crowns = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.groveTime = wind;
    shader.vertexShader =
      "uniform float groveTime; attribute float sway;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float gust = sin(position.x * .17 + position.z * .23 + groveTime * 1.45);
        transformed.x += sway * (.15 + .26 * gust);
        transformed.y += sway * .13 * sin(position.z * .5 + groveTime * 1.9);`,
      );
  };
  const sand: THREE.BufferGeometry[] = [];
  PALMS.forEach(({ x, z, height, radius }, i) => {
    const y = heightAt(x, z);
    const random = seeded(i + 613);
    const direction = 1.973 * i + 0.36;
    const bend = height * (0.085 + 0.14 * random());
    const dx = Math.sin(direction) * bend,
      dz = Math.cos(direction) * bend;
    const mound = new THREE.IcosahedronGeometry(1, 2);
    const vertices = mound.getAttribute("position");
    for (let j = 0; j < vertices.count; j++) {
      const px = vertices.getX(j),
        pz = vertices.getZ(j);
      const ripple = 1 + 0.12 * Math.sin(px * 4 + pz * 3.5 + i);
      const xx = x + px * ripple * radius * 1.32,
        zz = z + pz * ripple * radius * 1.14;
      vertices.setXYZ(j, xx, heightAt(xx, zz) - 0.1 + vertices.getY(j) * 0.69, zz);
    }
    sand.push(mound);
    const trunkRadius = (t: number) => height * (0.034 + 0.022 * (1 - t) ** 9 - t * 0.012);
    const stem = (t: number) => new THREE.Vector3(x + dx * t * t, y + height * t, z + dz * t * t);
    const rings = 19;
    for (let ring = 0; ring < rings; ring++) {
      const t = ring / rings,
        next = (ring + 1) / rings;
      const a = stem(t),
        b = stem(next);
      const lean = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        b.clone().sub(a).normalize(),
      );
      const mid = a.clone().lerp(b, 0.5);
      const segment = new THREE.CylinderGeometry(
        trunkRadius(next),
        trunkRadius(t),
        b.distanceTo(a) + 0.035,
        12,
        1,
        true,
      );
      solids.add(
        ring < 3 ? "#9c8268" : "#ab9272",
        segment.applyQuaternion(lean).translate(mid.x, mid.y, mid.z),
      );
      const scar = new THREE.CylinderGeometry(
        trunkRadius(t) * 1.015,
        trunkRadius(t) * 1.022,
        0.06 + random() * 0.04,
        12,
        1,
        true,
      );
      solids.add("#7c6b59", scar.applyQuaternion(lean).translate(a.x, a.y, a.z));
    }
    const top = stem(1);
    for (let j = 0; j < 7; j++) {
      const a = 2.4 * j + i;
      solids.add(
        j % 2 ? "#9a9c4b" : "#7e873c",
        new THREE.IcosahedronGeometry(0.36, 1)
          .scale(0.9, 1.25, 0.9)
          .translate(
            top.x + 0.43 * Math.cos(a),
            top.y - 0.24 - random() * 0.44,
            top.z + 0.43 * Math.sin(a),
          ),
      );
    }
    const leaves = palmCrown(crowns, top, height, i + 341, material);
    const pos = leaves.getAttribute("position"),
      sway = new Float32Array(pos.count);
    for (let j = 0; j < pos.count; j++)
      sway[j] =
        Math.min(1, Math.hypot(pos.getX(j) - top.x, pos.getZ(j) - top.z) / (height * 0.62)) ** 1.7;
    leaves.setAttribute("sway", new THREE.BufferAttribute(sway, 1));
  });
  root.add(new THREE.Mesh(mergeGeometries(sand), beachSand(false)));
  sand.forEach((part) => part.dispose());
  const leaves = crowns.children.filter((part): part is THREE.Mesh => part instanceof THREE.Mesh);
  const combined = mergeGeometries(leaves.map((part) => part.geometry));
  root.add(new THREE.Mesh(combined, material));
  leaves.forEach((part) => part.geometry.dispose());
}

function boatLanding(root: THREE.Group, solids: Solids) {
  const { x, z, length, width } = LANDING;
  const stone = new THREE.PlaneGeometry(length, width, 48, 16).rotateX(-Math.PI / 2);
  const pos = stone.getAttribute("position");
  const colors = new Float32Array(pos.count * 3);
  const cut = new THREE.Color("#a26454"),
    sun = new THREE.Color("#c89577"),
    tint = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const px = x + pos.getX(i),
      pz = z + pos.getZ(i);
    const rise = landingRise(px, pz);
    tint.copy(cut).lerp(sun, 0.18 + (0.82 * rise) / LANDING.rise);
    tint.multiplyScalar(0.98 + 0.02 * Math.sin(px * 1.49 + pz * 0.23)).toArray(colors, i * 3);
    pos.setXYZ(i, px, TABLE.y - 0.018 + landingRise(px, pz), pz);
  }
  stone.computeVertexNormals();
  stone.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  root.add(new THREE.Mesh(stone, new THREE.MeshLambertMaterial({ vertexColors: true })));
  const [start, y, edge] = LANDING_RAIL.from;
  const [end] = LANDING_RAIL.to;
  const coping = new THREE.CapsuleGeometry(0.065, end - start, 4, 10)
    .rotateZ(Math.PI / 2)
    .translate((start + end) / 2, y, edge);
  solids.add("#bd9d7b", coping);
}

function fishBaskets(solids: Solids) {
  for (const { x, z, radius, height } of FISH_BASKETS) {
    const base = heightAt(x, z) - 0.035;
    const profile = [
      [0.55, 0],
      [0.82, 0.14],
      [1, 0.74],
      [0.92, 1],
      [0.82, 0.98],
      [0.74, 0.22],
      [0, 0.18],
    ];
    const wall = new THREE.LatheGeometry(
      profile.map(([r, h]) => new THREE.Vector2(r * radius, h * height)),
      24,
    );
    solids.add("#ab8258", wall.translate(x, base, z));
    for (const [r, h] of [
      [0.64, 0.06],
      [0.86, 0.27],
      [0.96, 0.61],
      [0.925, 0.99],
    ]) {
      const band = new THREE.TorusGeometry(r * radius, 0.032, 6, 28).rotateX(Math.PI / 2);
      solids.add(h === 0.99 ? "#d3af77" : "#87674c", band.translate(x, base + h * height, z));
    }
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6,
        dx = Math.cos(a) * radius,
        dz = Math.sin(a) * radius;
      solids.beam(
        "#c39e72",
        new THREE.Vector3(x + 0.83 * dx, base + 0.16 * height, z + 0.83 * dz),
        new THREE.Vector3(x + dx, base + 0.76 * height, z + dz),
        0.025,
      );
    }
  }
}

function ternRocks(solids: Solids) {
  const sea = TABLE.y - 3.56;
  // A low granite shelf just beyond the western wash. The top stays level
  // under the birds while the wave-worn sides taper below the water.
  const slab = (
    x: number,
    z: number,
    width: number,
    depth: number,
    height: number,
    angle: number,
  ) => {
    const points: number[] = [],
      indices: number[] = [];
    const n = 10;
    for (const [ring, [radius, y]] of [
      [1.14, -0.45],
      [1.05, 0.04],
      [0.94, height],
      [0.7, height + 0.19],
    ].entries()) {
      for (let i = 0; i < n; i++) {
        const a = (i * 2 * Math.PI) / n;
        const edge = 1 + 0.19 * Math.sin(3 * a + z) + 0.11 * Math.cos(2 * a + x);
        const dx = Math.sin(a) * edge * radius * width + ring * 0.07 * width;
        const dz = Math.cos(a) * edge * radius * depth;
        const rise = ring === 3 ? 0 : 0.07 * Math.sin(a * 2 + 0.4 * x);
        points.push(
          x + dx * Math.cos(angle) + dz * Math.sin(angle),
          sea + y + rise,
          z + dz * Math.cos(angle) - dx * Math.sin(angle),
        );
        if (ring) {
          const lower = (ring - 1) * n + i,
            next = (ring - 1) * n + ((i + 1) % n);
          indices.push(lower, next, lower + n, next, next + n, lower + n);
        }
      }
    }
    for (let j = 1; j < n - 1; j++) indices.push(3 * n, 3 * n + j, 3 * n + j + 1);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    solids.add("#8b8279", geometry);
  };
  slab(-83, -27, 4.4, 1.95, 0.66, -0.32);
  slab(-85, -32, 2.4, 1.1, 0.32, 0.15);
  slab(-81.5, -23.3, 1.2, 0.85, 0.15, 0.49);

  function tern(x: number, z: number, yaw: number, scale: number) {
    const pose = new THREE.Matrix4().compose(
      new THREE.Vector3(x, sea + 0.85, z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw),
      new THREE.Vector3(scale, scale, scale),
    );
    const egg = (color: string, y: number, z: number, w: number, h: number, l: number, tilt = 0) =>
      solids.add(
        color,
        new THREE.SphereGeometry(1, 10, 6)
          .scale(w, h, l)
          .rotateX(tilt)
          .translate(0, y, z)
          .applyMatrix4(pose),
      );
    for (const side of [-1, 1])
      solids.add(
        "#a96944",
        new THREE.CylinderGeometry(0.023, 0.025, 0.26, 5)
          .translate(0.08 * side, 0.125, 0.02)
          .applyMatrix4(pose),
      );
    for (const side of [-1, 1]) {
      const tail = new THREE.ConeGeometry(0.095, 0.53, 4)
        .scale(1, 1, 0.22)
        .rotateX(-Math.PI * 0.43)
        .rotateY(side * 0.28)
        .translate(side * 0.068, 0.42, -0.53);
      solids.add("#afb4ad", tail.applyMatrix4(pose));
    }
    egg("#ece4d3", 0.33, 0, 0.21, 0.23, 0.47, -0.14);
    egg("#919b9f", 0.41, -0.11, 0.202, 0.141, 0.49, -0.15);
    egg("#eee5d2", 0.56, 0.27, 0.155, 0.166, 0.175);
    const crown = new THREE.SphereGeometry(1, 10, 4, 0, 2 * Math.PI, 0, Math.PI * 0.47)
      .scale(0.158, 0.165, 0.18)
      .rotateX(-0.14)
      .translate(0, 0.565, 0.267);
    solids.add("#45464a", crown.applyMatrix4(pose));
    solids.add(
      "#c68050",
      new THREE.ConeGeometry(0.056, 0.25, 6)
        .rotateX(Math.PI / 2)
        .translate(0, 0.54, 0.505)
        .applyMatrix4(pose),
    );
  }
  tern(-82.1, -26.8, -0.67, 1.26);
  tern(-84.0, -27.1, -0.98, 1.02);
}

export function addScenery(root: THREE.Group) {
  const solids = new Solids();
  const wind = { value: 0 };
  palmGrove(root, solids, wind);
  boatLanding(root, solids);
  fishBaskets(solids);
  ternRocks(solids);
  solids.finish(root);
  return (time: number) => {
    wind.value = time;
  };
}
