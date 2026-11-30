import * as THREE from "three";
import { seeded } from "../look/paint";
import type { Solids } from "./scenery";

// Bougainvillea grows along the tile fascia and sends loose flowering sprays past the veranda.
export function courtyardGarden(root: THREE.Group, solids: Solids, wind: { value: number }) {
  const vertices: number[] = [],
    colors: number[] = [],
    flutter: number[] = [];
  const palette = [
    "#314d46",
    "#526d49",
    "#6f8a54",
    "#88a05e",
    "#89a265",
    "#b14665",
    "#d74a76",
    "#ef7094",
    "#f48c9f",
    "#ffe6b4",
  ].map((s) => new THREE.Color(s));
  function drape(
    x: number,
    y: number,
    z: number,
    angle: number,
    span: number,
    drop: number,
    seed: number,
  ) {
    const random = seeded(seed);
    const pose = new THREE.Matrix4().makeRotationY(angle).setPosition(x, y, z);
    const point = (across: number, up: number, out: number) =>
      new THREE.Vector3(across, up, out).applyMatrix4(pose);
    function leaf(
      center: THREE.Vector3,
      radius: number,
      shade: number,
      soft: number,
      a = random() * Math.PI * 2,
    ) {
      const delta = new THREE.Vector3(
        Math.cos(a),
        shade < 5 ? -0.2 - 0.8 * random() : 0.42 + 0.9 * random(),
        Math.sin(a),
      ).multiplyScalar(radius);
      const side = new THREE.Vector3(-delta.z, (random() - 0.5) * radius, delta.x).multiplyScalar(
        shade < 5 ? 0.6 : 0.78,
      );
      const stem = center.clone().sub(delta);
      const tip = center.clone().add(delta);
      tip.y -= radius * 0.37;
      const l = center.clone().add(side),
        r = center.clone().sub(side);
      const spine = center.clone();
      spine.y += radius * 0.24;
      for (const [i, corner] of [
        stem,
        l,
        spine,
        l,
        tip,
        spine,
        stem,
        spine,
        r,
        spine,
        tip,
        r,
      ].entries()) {
        const c = palette[shade],
          light = i < 6 ? 0.92 : 1.08;
        vertices.push(corner.x, corner.y, corner.z);
        colors.push(c.r * light, c.g * light, c.b * light);
        flutter.push(soft);
      }
    }
    // Droops have unequal lengths and occur in clumps where the heavy branches lean over the eave.
    for (let shoot = 0; shoot < Math.ceil(span * 4); shoot++) {
      const t = random(),
        start = (t - 0.5) * span;
      const fullness = 0.22 + 0.78 * Math.pow(Math.sin(t * Math.PI), 0.7);
      const length =
        (0.45 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(t * 15), 2)) *
        (0.38 + 0.62 * random()) *
        fullness *
        drop;
      const twist = random() * Math.PI * 2,
        bend = random() * 1.2 - 0.6;
      const flower = random() < 0.24 + 0.5 * (0.5 + 0.5 * Math.sin(t * 16 + 0.65));
      const lift = 0.4 * random() + 0.35 * Math.sin(t * 11),
        depth = random() * 0.7;
      const at = (s: number) =>
        point(
          start + s * bend + Math.sin(twist + s * 4) * 0.22,
          lift - s * length,
          depth + Math.sin(s * Math.PI) * 0.32 + s * 0.18,
        );
      const base = at(0),
        middle = at(0.48),
        end = at(1);
      solids.beam("#786547", point(start - 0.25, 0.28, -0.34), base, 0.08);
      solids.beam("#657344", base, middle, 0.067);
      solids.beam("#6c7148", middle, end, 0.046);
      const m = Math.ceil(5 + length * 3.5);
      for (let j = 0; j < m; j++) {
        const s = j / m,
          v = at(s);
        const width = (0.36 + random() * 0.22) * (1 - s * 0.65) * fullness;
        v.x += (random() - 0.5) * width;
        v.z += (random() - 0.5) * width;
        leaf(v, width * (0.8 + 0.5 * random()), Math.floor(random() * 5), s);
        if (flower && random() < 0.6) {
          v.y += 0.12;
          v.z += Math.cos(angle) * 0.14;
          v.x += Math.sin(angle) * 0.14;
          const bloom = 5 + Math.floor(random() * 3),
            rotation = random() * Math.PI * 2;
          for (let petal = 0; petal < 3; petal++) {
            const a = rotation + petal * 2.1;
            const bract = v
              .clone()
              .add(
                new THREE.Vector3(
                  Math.cos(a) * width * 0.28,
                  width * 0.09,
                  Math.sin(a) * width * 0.28,
                ),
              );
            leaf(bract, width * 0.66, Math.min(8, bloom + (petal % 2)), s, a);
          }
          if (random() < 0.14) leaf(v, width * 0.19, 9, s);
        }
      }
    }
  }
  function finish() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute("flutter", new THREE.Float32BufferAttribute(flutter, 1));
    const petals = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    petals.onBeforeCompile = (shader) => {
      shader.uniforms.gardenTime = wind;
      shader.vertexShader =
        "uniform float gardenTime; attribute float flutter;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\n transformed.x += flutter * .085 * sin(position.z * .67 + position.x * .23 + gardenTime * 1.7);",
        );
    };
    root.add(new THREE.Mesh(geo, petals));
  }
  return { drape, finish };
}
