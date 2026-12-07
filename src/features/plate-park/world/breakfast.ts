import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

function lathe(points: number[][]) {
  return new THREE.LatheGeometry(
    points.map(([r, y]) => new THREE.Vector2(r, y)),
    48,
  );
}

function bananaLeaf() {
  const points: number[] = [],
    uv: number[] = [],
    triangles: number[] = [];
  for (let i = 0; i <= 36; i++) {
    const t = i / 36,
      x = (t - 0.5) * 6.8;
    const radius = 0.03 + 1.74 * Math.sin(Math.PI * t) ** 0.62;
    for (let k = -1; k <= 1; k++) {
      const tear = k && (i === 9 || i === 26) ? 0.72 : 1;
      points.push(
        x,
        0.25 + 0.065 * Math.cos(t * 6.7) + 0.11 * Math.abs(k) - 0.024 * k * Math.sin(i * 0.8),
        0.25 * Math.sin(t * 4) + k * radius * tear,
      );
      uv.push(t, (k + 1) / 2);
      if (i && k !== -1) {
        const n = i * 3 + k + 1;
        triangles.push(n, n - 1, n - 3, n - 3, n - 1, n - 4);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(triangles);
  g.computeVertexNormals();
  return g;
}

export function addBreakfast(
  root: THREE.Group,
  steel: THREE.Material,
  sites: readonly { x: number; y: number; z: number; size: number; angle: number }[],
) {
  const leaf = new THREE.MeshLambertMaterial({ color: "#739148", side: THREE.DoubleSide });
  const food = new THREE.MeshLambertMaterial({ vertexColors: true });
  const pieces: THREE.BufferGeometry[] = [];
  function piece(
    geo: THREE.BufferGeometry,
    tint: [number, number, number],
    x: number,
    y: number,
    z: number,
  ) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    g.translate(x, y, z);
    const attr = new THREE.Float32BufferAttribute(
      new Float32Array(g.getAttribute("position").count * 3),
      3,
    );
    const color = new THREE.Color().setRGB(...tint, THREE.SRGBColorSpace);
    for (let i = 0; i < attr.count; i++) attr.setXYZ(i, color.r, color.g, color.b);
    g.setAttribute("color", attr);
    g.deleteAttribute("uv");
    pieces.push(g);
  }
  for (const [x, z, r] of [
    [-1.8, -0.32, 0.82],
    [-0.52, -0.75, 0.76],
    [-0.97, 0.62, 0.78],
  ]) {
    piece(
      lathe([
        [0.003, 0],
        [0.77, 0],
        [0.96, 0.1],
        [1, 0.19],
        [0.92, 0.34],
        [0.7, 0.45],
        [0.33, 0.51],
        [0.003, 0.53],
      ]).scale(r, 1, r),
      [1, 0.95, 0.8],
      x,
      0.36,
      z,
    );
  }
  const vada = new THREE.TorusGeometry(0.55, 0.29, 12, 38)
    .rotateX(-Math.PI / 2)
    .scale(1, 0.85, 0.93);
  const pos = vada.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      a = Math.atan2(z, x);
    const factor = 1 + 0.051 * Math.cos(a * 5) + 0.028 * Math.sin(a * 9);
    pos.setXYZ(i, x * factor, pos.getY(i) + 0.035 * Math.cos(a * 4.3), z * factor);
  }
  vada.computeVertexNormals();
  piece(vada, [0.89, 0.51, 0.18], 0.79, 0.61, 0.59);
  const herb = new THREE.SphereGeometry(0.1, 8, 6).scale(0.52, 0.26, 1.55).rotateY(0.71);
  for (const [x, z] of [
    [1.7, -0.96],
    [1.85, -0.92],
    [1.9, -1.1],
  ]) {
    piece(herb.clone(), [0.23, 0.36, 0.13], x, 1.04, z);
  }
  herb.dispose();
  piece(new THREE.CylinderGeometry(0.57, 0.57, 0.035, 32), [0.82, 0.38, 0.13], 1.73, 1.0, -0.94);
  const chutney = new THREE.SphereGeometry(1, 18, 10).scale(0.65, 0.19, 0.45);
  piece(chutney, [0.83, 0.85, 0.56], 2.26, 0.44, 0.55);
  for (const [x, z] of [
    [2.31, 0.5],
    [2.41, 0.62],
    [2.13, 0.47],
    [2.2, 0.77],
  ]) {
    piece(new THREE.SphereGeometry(0.036, 6, 5), [0.17, 0.12, 0.12], x, 0.618, z);
  }
  const snacks = mergeGeometries(pieces);
  for (const geometry of pieces) geometry.dispose();
  const katori = lathe([
    [0.001, 0],
    [0.35, 0],
    [0.5, 0.14],
    [0.6, 0.54],
    [0.66, 0.59],
    [0.64, 0.66],
    [0.58, 0.64],
    [0.54, 0.53],
    [0.35, 0.08],
    [0.001, 0.08],
  ]).translate(1.73, 0.43, -0.94);
  const banana = bananaLeaf();
  for (const site of sites) {
    const group = new THREE.Group();
    group.position.set(site.x, site.y - 0.17 * site.size, site.z);
    group.scale.setScalar(site.size);
    group.rotation.y = site.angle;
    group.add(
      new THREE.Mesh(katori, steel),
      new THREE.Mesh(banana, leaf),
      new THREE.Mesh(snacks, food),
    );
    root.add(group);
  }
}
