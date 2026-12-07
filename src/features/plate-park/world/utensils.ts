import * as THREE from "three";
import { steel } from "../look/metal";
import { cupPaint } from "../look/paint";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { CUP_SITES, SPOON_RAILS } from "./features";
import { heightAt } from "./surface";

// A single sheet rolled at both edges, from the tip of the bowl through the
// neck to the heel of the handle. Cross sections share vertices at every join.
function forgedSpoon(start: THREE.Vector3, end: THREE.Vector3, scale: number) {
  const axis = end.clone().sub(start);
  const run = Math.hypot(axis.x, axis.z);
  const fx = axis.x / run,
    fz = axis.z / run;
  const sideX = fz,
    sideZ = -fx;
  const bowlLength = 3.35 * scale;
  const sections = 108,
    facets = 20;
  const positions: number[] = [],
    indices: number[] = [];
  for (let i = 1; i < sections; i++) {
    const s = (i / sections) * (bowlLength + run) - bowlLength;
    let width: number,
      hollow = 0,
      rim = 0;
    if (s < 0) {
      const u = 1 + s / bowlLength;
      const oval = Math.sqrt(Math.max(0, 1 - (u * 2 - 1) ** 2));
      const neck = THREE.MathUtils.smoothstep(u, 0.72, 1);
      width = scale * (oval * (1 - 0.28 * u) * (1 - neck) + 0.185 * neck);
      hollow = scale * 0.43 * oval ** 2 * (1 - neck);
      rim = 0.13 * scale * oval;
    } else {
      const t = s / run;
      width =
        scale *
        (0.185 +
          0.11 * THREE.MathUtils.smoothstep(t, 0.02, 0.34) +
          0.19 * THREE.MathUtils.smoothstep(t, 0.64, 0.94));
      if (t > 0.963) width *= Math.sqrt(Math.max(0, 1 - ((t - 0.963) / 0.037) ** 2));
    }
    const cx = start.x + s * fx,
      cz = start.z + s * fz;
    const elevation = start.y + Math.max(0, s / run) * axis.y;
    for (let j = 0; j < facets; j++) {
      const angle = (j * 2 * Math.PI) / facets;
      const across = Math.sin(angle),
        cos = Math.cos(angle);
      const x = cx + sideX * width * across,
        z = cz + sideZ * width * across;
      const y =
        elevation +
        rim -
        hollow * (1 - across * across) -
        (0.5 - 0.5 * cos) * (0.12 + 0.038 * scale);
      positions.push(x, Math.max(heightAt(x, z) + 0.022, y), z);
      if (i > 1) {
        const a = (i - 2) * facets + j,
          b = (i - 2) * facets + ((j + 1) % facets);
        indices.push(a, a + facets, b, b, a + facets, b + facets);
      }
    }
  }
  const tip = positions.length / 3;
  const x = start.x - fx * bowlLength,
    z = start.z - fz * bowlLength;
  positions.push(
    x,
    Math.max(start.y - 0.06, heightAt(x, z) + 0.022),
    z,
    end.x,
    end.y - 0.06,
    end.z,
  );
  for (let j = 0; j < facets; j++) {
    const n = (j + 1) % facets,
      last = (sections - 2) * facets;
    indices.push(tip, j, n, tip + 1, last + n, last + j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

export function addUtensils(root: THREE.Group, material: THREE.ShaderMaterial) {
  const metals = [material];
  const parts: THREE.BufferGeometry[] = [];
  for (const { id, from, to } of SPOON_RAILS) {
    const start = new THREE.Vector3(...from),
      end = new THREE.Vector3(...to);
    parts.push(forgedSpoon(start, end, id === "well-spoon" ? 1.42 : 1.14));
    if (id === "leaning-spoon") continue;
    for (const u of [0.12, 0.87]) {
      const anchor = start.clone().lerp(end, u);
      const floor = heightAt(anchor.x, anchor.z),
        rise = anchor.y - 0.12 - floor;
      if (rise < 0.19) continue;
      const profile = [
        [0.29, 0.008],
        [0.31, 0.047],
        [0.29, 0.087],
        [0.17, 0.11],
        [0.13, 0.19],
        [0.13, rise - 0.055],
        [0.18, rise + 0.018],
      ];
      parts.push(
        new THREE.LatheGeometry(
          profile.map(([r, h]) => new THREE.Vector2(r, h)),
          14,
        ).translate(anchor.x, floor, anchor.z),
      );
    }
  }
  // Stanchions and forged pieces have different vertex layouts. Their finish
  // uses only position and normal, so they can share one draw call.
  parts.forEach((p) => p.deleteAttribute("uv"));
  root.add(new THREE.Mesh(mergeGeometries(parts), material));
  parts.forEach((p) => p.dispose());

  for (const { x, y, z, radius, height } of CUP_SITES) {
    const profile = [
      [0.001, 0.025],
      [0.65, 0.025],
      [0.69, 0.05],
      [0.705, 0.13],
      [0.7, 0.23],
      [0.675, 0.31],
      [0.69, 0.44],
      [0.73, height * 0.2],
      [0.82, height * 0.47],
      [0.91, height * 0.74],
      [0.958, height - 0.72],
      [0.962, height - 0.62],
      [0.949, height - 0.54],
      [0.96, height - 0.45],
      [0.985, height - 0.27],
      [1.006, height - 0.2],
      [1.015, height - 0.13],
      [1.008, height - 0.06],
      [0.989, height],
      [0.974, height - 0.01],
      [0.958, height - 0.068],
      [0.95, height - 0.19],
      [0.94, height - 0.39],
      [0.923, height - 0.65],
      [0.858, height * 0.68],
      [0.69, height * 0.24],
      [0.639, 0.56],
      [0.605, 0.4],
      [0.51, 0.35],
      [0.001, 0.35],
    ];
    const geometry = new THREE.LatheGeometry(
      profile.map(([r, level]) => new THREE.Vector2(r * radius, level)),
      56,
    );
    const uv = geometry.getAttribute("uv");
    const points = geometry.getAttribute("position");
    for (let i = 0; i < uv.count; i++) {
      const outside = i % profile.length <= 18;
      uv.setY(i, outside ? 1 - points.getY(i) / height : 0.015);
    }
    const cupMaterial = steel(cupPaint(), "CYLINDER");
    metals.push(cupMaterial);
    const cup = new THREE.Mesh(geometry, cupMaterial);
    cup.position.set(x, y, z);
    root.add(cup);
  }
  return metals;
}
