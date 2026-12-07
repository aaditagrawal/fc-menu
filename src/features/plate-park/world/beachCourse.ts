import * as THREE from "three";
import { APRON, CAUSEWAYS, FLOAT_GATES, ROLLERS, causewayY, duneRise } from "./beachRoutes";
import { sandHeight } from "./shoreline";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export function beachEarthworks(root: THREE.Group) {
  const patches: THREE.BufferGeometry[] = [];
  const color = new THREE.Color(),
    sand = new THREE.Color("#e5c69f"),
    clay = new THREE.Color("#cda781");
  function patch(
    width: number,
    length: number,
    columns: number,
    rows: number,
    sample: (u: number, v: number) => [number, number, number, number],
  ) {
    const mesh = new THREE.PlaneGeometry(width, length, columns, rows);
    const vertices = mesh.getAttribute("position"),
      colors = new Float32Array(vertices.count * 3);
    for (let i = 0; i < vertices.count; i++) {
      const [x, y, z, shade] = sample(vertices.getX(i), -vertices.getY(i));
      mesh
        .getAttribute("uv")
        .setXY(i, vertices.getX(i), patches.length < CAUSEWAYS.length ? -vertices.getY(i) : 100);
      vertices.setXYZ(i, x, y, z);
      color
        .copy(sand)
        .lerp(clay, shade)
        .toArray(colors, i * 3);
    }
    mesh.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    mesh.computeVertexNormals();
    patches.push(mesh);
  }
  for (const ramp of CAUSEWAYS) {
    patch(APRON.halfWidth * 2, APRON.outer - APRON.inner, 28, 56, (u, v) => {
      const d = v + (APRON.outer + APRON.inner) * 0.5;
      const x = ramp.x + u * ramp.nz + d * ramp.nx,
        z = ramp.z - u * ramp.nx + d * ramp.nz;
      // Bury the taper at both ends so it meets the porcelain and sand cleanly.
      const end = Math.min(1, (d - APRON.inner) * 3, (APRON.outer - d) * 2);
      return [
        x,
        causewayY(d, u) + 0.025 * end - 0.015 * (1 - end),
        z,
        Math.abs(u) <= APRON.ridingHalfWidth ? 0.68 + 0.08 * Math.cos(d * 2) : 0.22,
      ];
    });
  }
  patch(ROLLERS.halfWidth * 2, ROLLERS.halfLength * 2, 18, 96, (u, v) => {
    const x = ROLLERS.x + u,
      z = ROLLERS.z + v,
      h = duneRise(x, z);
    return [x, sandHeight(x, z) + h - 0.025, z, 0.24 + h * 0.42];
  });
  const merged = mergeGeometries(patches);
  patches.forEach((p) => p.dispose());
  const earth = new THREE.MeshLambertMaterial({ vertexColors: true });
  earth.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec2 matCoord;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nmatCoord=uv;",
      );
    shader.fragmentShader =
      "varying vec2 matCoord;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
      vec2 p=abs(matCoord);
      float cover=(1.-smoothstep(2.32,2.38,p.x))*(1.-smoothstep(8.76,8.85,p.y));
      float binding=smoothstep(2.04,2.09,p.x)*(1.-smoothstep(2.19,2.24,p.x));
      float ribs=cos(matCoord.y*27.)*(1.-smoothstep(.04,.21,fwidth(matCoord.y)));
      diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.74,.65,.56),vec3(.48,.45,.36),binding)*(.98+.05*ribs),cover);`,
      );
  };
  root.add(new THREE.Mesh(merged, earth));
}

// The paired cork floats mark a line that can be ridden in either direction.
export function floatCourse() {
  const body = new THREE.LatheGeometry(
    [
      [0.27, 0],
      [0.37, 0.12],
      [0.38, 0.42],
      [0.38, 0.43],
      [0.38, 0.63],
      [0.38, 0.64],
      [0.37, 0.74],
      [0.32, 0.92],
      [0.2, 1.05],
      [0.07, 1.09],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    16,
  );
  const handle = new THREE.TorusGeometry(0.11, 0.029, 6, 16).translate(0, 1.16, 0);
  const cork = new THREE.Color("#e8b08a"),
    stripe = new THREE.Color("#fff4d9"),
    rope = new THREE.Color("#857056");
  for (const part of [body, handle]) {
    const pos = part.getAttribute("position"),
      colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const h = pos.getY(i);
      (part === handle ? rope : h >= 0.429 && h <= 0.631 ? stripe : cork).toArray(colors, i * 3);
    }
    part.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  }
  const floatGeometry = mergeGeometries([body, handle]);
  body.dispose();
  handle.dispose();
  const floats = new THREE.InstancedMesh(
    floatGeometry,
    new THREE.MeshLambertMaterial({ vertexColors: true }),
    FLOAT_GATES.length * 2,
  );
  const amber = new THREE.Color("#f1e0c6"),
    pale = new THREE.Color("#ffdb86"),
    teal = new THREE.Color("#678f82");
  const stamp = new THREE.Object3D();
  FLOAT_GATES.forEach(({ x, z }, i) =>
    [-1, 1].forEach((side, j) => {
      const px = x + side * 3;
      stamp.position.set(px, sandHeight(px, z) - 0.05, z);
      stamp.rotation.z = side * 0.09;
      stamp.updateMatrix();
      floats.setMatrixAt(i * 2 + j, stamp.matrix);
    }),
  );
  let last = -1,
    step = 0,
    hit = 0;
  const end = FLOAT_GATES.length - 1;
  // Teal marks every gate that would count next: both ends before a run, the
  // following pair during one, and the way back once a run is complete.
  function paint() {
    const next = step === 0 ? -1 : hit === FLOAT_GATES.length ? last - step : last + step;
    FLOAT_GATES.forEach((_, i) => {
      const finished = step > 0 ? i <= last : step < 0 && i >= last;
      const open = step === 0 ? i === 0 || i === end : i === next;
      const tint = open ? teal : finished ? pale : amber;
      floats.setColorAt(2 * i, tint);
      floats.setColorAt(2 * i + 1, tint);
    });
    if (floats.instanceColor) floats.instanceColor.needsUpdate = true;
  }
  function reset() {
    last = -1;
    step = 0;
    hit = 0;
    paint();
  }
  reset();
  return {
    floats,
    reset,
    cross(ax: number, az: number, bx: number, bz: number) {
      if (Math.min(ax, bx) > 92 || Math.max(ax, bx) < 76 || az === bz) return;
      for (let i = 0; i < FLOAT_GATES.length; i++) {
        const gate = FLOAT_GATES[i],
          t = (gate.z - az) / (bz - az);
        if (t <= 0 || t > 1 || Math.abs(ax + (bx - ax) * t - gate.x) > 2.9 || i === last) continue;
        if (hit === FLOAT_GATES.length && i === last - step) {
          step = -step;
          hit = 1;
        }
        if (i === 0 || i === FLOAT_GATES.length - 1) {
          if (hit === FLOAT_GATES.length - 1 && i === last + step) {
            last = i;
            hit++;
            paint();
            return "lap";
          }
          last = i;
          step = i === 0 ? 1 : -1;
          hit = 1;
        } else if (i === last + step) {
          last = i;
          hit++;
        } else continue;
        paint();
        return "gate";
      }
    },
    dispose() {
      floats.dispose();
      floatGeometry.dispose();
      floats.material.dispose();
    },
  };
}
