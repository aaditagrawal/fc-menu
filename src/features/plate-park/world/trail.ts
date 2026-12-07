import * as THREE from "three";
import { heightAt, normalAt } from "./surface";

// The first loop follows the guided line. The second cuts across the bowls.
const courses = [
  [
    [-10.6, 34, -0.04],
    [14, -47, 0],
    [-78, -42, 0.15],
    [-57, 6, 1.38],
    [75, -12, 1.5],
    [61, -69, -1.37],
  ],
  [
    [-7, 11, 1.1],
    [24, -17, 0.6],
    [77, 11, 1.58],
    [91, -61, -0.3],
    [-14, -74, -1.57],
    [-82, -5, 0.2],
  ],
];
const medals = [
  [-10.9, 22],
  [-8, 10],
  [1, 5],
  [12, 0],
  [8, -53],
  [-63, -62],
  [-79, -5],
  [77, -9],
  [73, -57],
  [87, -70],
];
const radius = 3.3;
const gateColors = { waiting: 0x476b64, next: 0xffcb64, hit: 0xff8f39 };
export type TrailHit = "gate" | "lap" | "cog";

// Two rows of enamel tiles wrap around the face and back of the arch.
function raceBand() {
  const positions: number[] = [],
    colors: number[] = [];
  const enamel = [new THREE.Color(0x19575b), new THREE.Color(0xffeac1)];
  for (const z of [-0.075, 0.075]) {
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 26; i++) {
        const shade = enamel[(i + row) % 2];
        for (const [end, edge] of [
          [0, 0],
          [1, 0],
          [1, 1],
          [1, 1],
          [0, 1],
          [0, 0],
        ]) {
          const a = ((i + end) / 26) * Math.PI;
          const r = radius + 0.02 + (row + edge) * 0.23;
          positions.push(r * Math.cos(a), r * Math.sin(a), z);
          colors.push(shade.r, shade.g, shade.b);
        }
      }
    }
  }
  const band = new THREE.BufferGeometry();
  band.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  band.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return band;
}

export function buildTrail(onHit?: (hit: TrailHit, index: number) => void) {
  const root = new THREE.Group();
  const post = new THREE.MeshStandardMaterial({ color: 0x3d324a, roughness: 0.7, metalness: 0.25 });
  const ferrule = new THREE.MeshStandardMaterial({
    color: 0xb78a55,
    roughness: 0.38,
    metalness: 0.55,
  });
  const frame = new THREE.TorusGeometry(radius, 0.13, 8, 52, Math.PI);
  const light = new THREE.TorusGeometry(radius, 0.083, 7, 52, Math.PI);
  const column = new THREE.CylinderGeometry(0.13, 0.21, 1, 10);
  const foot = new THREE.CylinderGeometry(0.32, 0.43, 0.19, 12);
  const bead = new THREE.SphereGeometry(0.17, 9, 6);
  const blossom = new THREE.IcosahedronGeometry(0.155, 1);
  const band = raceBand();
  const enamel = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const guidePaint = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const amber = new THREE.MeshBasicMaterial({ color: gateColors.hit });
  const bulbs = new THREE.MeshBasicMaterial();
  const count = courses[0].length;
  const frames = new THREE.InstancedMesh(frame, post, count);
  const tiles = new THREE.InstancedMesh(band, enamel, count);
  const tubes = new THREE.InstancedMesh(light, bulbs, 2 * count);
  const legs = new THREE.InstancedMesh(column, post, 2 * count);
  const shoes = new THREE.InstancedMesh(foot, ferrule, 2 * count);
  const lamps = new THREE.InstancedMesh(bead, bulbs, count * count);
  const flowers = new THREE.InstancedMesh(blossom, bulbs, count * 27);
  const marigolds = [0xf2a226, 0xe66e21, 0xffc143, 0xdf721e].map((c) => new THREE.Color(c));
  const leaf = new THREE.Color(0x39674e);
  const furniture = [frames, tiles, tubes, legs, shoes, lamps, flowers];
  root.add(...furniture);
  const standing = new THREE.Object3D();
  const warm = new THREE.Color(gateColors.hit),
    honey = new THREE.Color(gateColors.next),
    pulseColor = new THREE.Color(),
    unlit = new THREE.Color(gateColors.waiting);

  const chevron = new THREE.BufferGeometry();
  chevron.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [
        -0.36, 0, 0.24, 0, 0, -0.16, 0, 0, -0.35, -0.36, 0, 0.24, 0, 0, -0.35, -0.44, 0, 0.08, 0, 0,
        -0.16, 0.36, 0, 0.24, 0.44, 0, 0.08, 0, 0, -0.16, 0.44, 0, 0.08, 0, 0, -0.35,
      ],
      3,
    ),
  );
  const guide = new THREE.InstancedMesh(chevron, guidePaint, 6);
  const border = new THREE.Color(0x753d36);
  for (let k = 0; k < 3; k++) {
    guide.setColorAt(k * 2, border);
    guide.setColorAt(k * 2 + 1, honey);
  }
  guide.frustumCulled = false;
  root.add(guide);
  const normal: [number, number, number] = [0, 1, 0],
    up = new THREE.Vector3(0, 1, 0),
    groundNormal = new THREE.Vector3();

  // A chainring with stamped teeth and a hollow hub is readable even edge-on.
  // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- Three.js extrusion contour.
  const sprocket = new THREE.Shape();
  const teeth = 14;
  for (let i = 0; i < teeth * 4; i++) {
    const a = (2 * Math.PI * i) / (teeth * 4);
    const r = i % 4 === 0 || i % 4 === 3 ? 0.53 : 0.65;
    if (i === 0) sprocket.moveTo(r, 0);
    else sprocket.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  sprocket.closePath();
  const bore = new THREE.Path();
  bore.absarc(0, 0, 0.16, 0, 2 * Math.PI, true);
  sprocket.holes.push(bore);
  for (let i = 0; i < 5; i++) {
    const a = (2 * Math.PI * i) / 5;
    const hole = new THREE.Path();
    hole.absarc(Math.cos(a) * 0.345, Math.sin(a) * 0.345, 0.094, 0, 2 * Math.PI, true);
    sprocket.holes.push(hole);
  }
  const gear = new THREE.ExtrudeGeometry(sprocket, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 1,
    curveSegments: 6,
  });
  const brass = new THREE.MeshStandardMaterial({
    color: 0xffc24f,
    emissive: 0xe9670b,
    emissiveIntensity: 0.28,
    metalness: 0.5,
    roughness: 0.32,
  });
  const rim = new THREE.MeshStandardMaterial({ color: 0xab5728, roughness: 0.52 });
  // A single batch per finish for the entire trail, including the small lip
  // that catches the sun around each stamped face.
  const cogs = medals.map(([x, z], i) => ({
    x,
    z,
    base: heightAt(x, z) + 2.85 + (i % 3) * 0.2,
    taken: false,
  }));
  const faces = new THREE.InstancedMesh(gear, [brass, rim], cogs.length);
  const edging = new THREE.TorusGeometry(0.48, 0.026, 5, 28);
  const gilt = new THREE.MeshBasicMaterial({ color: 0xffeb98 });
  const lips = new THREE.InstancedMesh(edging, gilt, cogs.length * 2);
  const cross = new THREE.BufferGeometry();
  const points = [];
  for (let i = 0; i < 8; i++) {
    points.push(0, 0, 0);
    for (const j of [i, i + 1]) {
      const a = (j * Math.PI) / 4,
        r = j % 2 ? 0.16 : 1;
      points.push(Math.cos(a) * r * 0.68, Math.sin(a) * r, 0);
    }
  }
  cross.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  const glitter = new THREE.InstancedMesh(cross, gilt, cogs.length);
  root.add(faces, lips, glitter);
  faces.frustumCulled = lips.frustumCulled = glitter.frustumCulled = false;

  // One instanced burst, reused for every pass, including the lap finish.
  const glint = new THREE.OctahedronGeometry(0.12, 0);
  const sparks = new THREE.InstancedMesh(glint, amber, 40);
  sparks.frustumCulled = false;
  sparks.count = 0;
  root.add(sparks);
  const origin = new THREE.Vector3(),
    dummy = new THREE.Object3D();
  const afterglow = new THREE.MeshBasicMaterial({
    color: 0xffda8b,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const flashBand = new THREE.RingGeometry(radius + 0.03, radius + 0.28, 56, 1, 0, Math.PI);
  const flash = new THREE.Mesh(flashBand, afterglow);
  root.add(flash);
  // The camera follows the rider underneath the lintel. Cut the last metre
  // around the lens so a single petal or tile never blankets the screen.
  for (const material of [post, ferrule, enamel, bulbs, afterglow]) {
    material.onBeforeCompile = (shader) => {
      shader.vertexShader =
        "varying float lensDepth;\n" +
        shader.vertexShader.replace(
          "#include <project_vertex>",
          "#include <project_vertex>\nlensDepth = -mvPosition.z;",
        );
      shader.fragmentShader =
        "varying float lensDepth;\n" +
        shader.fragmentShader.replace(
          "#include <clipping_planes_fragment>",
          `#include <clipping_planes_fragment>
         float cover = smoothstep(.85, 1.85, lensDepth);
         if (cover < 1. && fract(gl_FragCoord.x * .75488 + gl_FragCoord.y * .56984) >= cover) discard;`,
        );
    };
  }
  const bases: number[] = [];
  let lastBurst = -100,
    lastGate = -100,
    big = false,
    next = 0,
    lap = 0,
    lastMedal = -100;
  function arrange() {
    const course = courses[lap % courses.length];
    course.forEach(([x, z, yaw], i) => {
      const cos = Math.cos(yaw),
        sin = Math.sin(yaw);
      const grounds = [
        heightAt(x - radius * cos, z + radius * sin),
        heightAt(x + radius * cos, z - radius * sin),
      ];
      const base = Math.max(heightAt(x, z) + 1.45, ...grounds.map((y) => y + 0.6));
      bases[i] = base;
      standing.rotation.set(0, yaw, 0);
      standing.scale.set(1, 1, 1);
      standing.position.set(x, base, z);
      standing.updateMatrix();
      frames.setMatrixAt(i, standing.matrix);
      tiles.setMatrixAt(i, standing.matrix);
      for (let side = 0; side < 2; side++) {
        const ix = i * 2 + side;
        const offset = side === 0 ? -1 : 1;
        standing.scale.set(1, 1, 1);
        standing.position.set(x + 0.12 * sin * offset, base, z + 0.12 * cos * offset);
        standing.updateMatrix();
        tubes.setMatrixAt(ix, standing.matrix);
        tubes.setColorAt(ix, i === next ? honey : i < next ? warm : unlit);
        const y = grounds[side],
          lx = x + offset * radius * cos,
          lz = z - offset * radius * sin;
        standing.scale.y = base - y;
        standing.position.set(lx, (base + y) / 2, lz);
        standing.updateMatrix();
        legs.setMatrixAt(ix, standing.matrix);
        standing.scale.y = 1;
        standing.position.y = y + 0.07;
        standing.updateMatrix();
        shoes.setMatrixAt(ix, standing.matrix);
      }
      // A marigold toran hangs in two scallops beneath the tiled arch.
      for (let k = 0; k < 27; k++) {
        const u = (k - 13) / 13,
          offset = u * radius * 0.79;
        const hangingLeaf = k % 7 === 3;
        const fall = Math.abs(Math.sin(u * Math.PI)) * 0.58;
        const top = base + Math.sqrt(radius * radius - offset * offset) - fall - 0.16;
        standing.position.set(x + offset * cos, top - (hangingLeaf ? 0.1 : 0), z - offset * sin);
        standing.scale.set(1.05, hangingLeaf ? 1.9 : 1.08, 0.83);
        standing.updateMatrix();
        flowers.setMatrixAt(i * 27 + k, standing.matrix);
        flowers.setColorAt(i * 27 + k, hangingLeaf ? leaf : marigolds[k % 4]);
      }
      standing.scale.setScalar(1);
      for (let k = 0; k < count; k++) {
        const a = ((k + 1) * Math.PI) / (count + 1),
          shift = Math.cos(a) * (radius + 0.57);
        standing.position.set(
          x + shift * cos,
          base + Math.sin(a) * (radius + 0.57),
          z - shift * sin,
        );
        standing.updateMatrix();
        lamps.setMatrixAt(i * count + k, standing.matrix);
        lamps.setColorAt(i * count + k, k < next ? warm : unlit);
      }
    });
    for (const part of furniture) {
      part.instanceMatrix.needsUpdate = true;
      if (part.instanceColor) part.instanceColor.needsUpdate = true;
      part.computeBoundingSphere();
    }
  }
  function burst(x: number, y: number, z: number, t: number, finish: boolean) {
    lastBurst = t;
    big = finish;
    origin.set(x, y, z);
  }
  function reset() {
    next = lap = 0;
    lastBurst = lastMedal = lastGate = -100;
    flash.visible = false;
    sparks.count = 0;
    cogs.forEach((cog) => {
      cog.taken = false;
    });
    arrange();
  }
  reset();
  return {
    root,
    reset,
    update(x: number, y: number, z: number, time: number, eye?: THREE.Vector3) {
      let collected = false;
      if (next === count && time - lastGate > 2) {
        lap++;
        next = 0;
        arrange();
      }
      if (next < count) {
        const [gx, gz, yaw] = courses[lap % courses.length][next];
        const dx = x - gx,
          dz = z - gz;
        const across = dx * Math.cos(yaw) - dz * Math.sin(yaw);
        const depth = dx * Math.sin(yaw) + dz * Math.cos(yaw);
        const distance = Math.hypot(dx, dz);
        const pulse = 0.5 + 0.5 * Math.cos(time * 5.6);
        lamps.setColorAt(next * count + next, pulseColor.copy(honey).lerp(warm, pulse * 0.65));
        if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true;
        guide.count = 0;
        const markers = distance > 7 ? 3 : 0;
        for (let k = 0; k < markers; k++) {
          const ahead = 3.2 + 1.15 * k;
          const px = x - (dx / distance) * ahead,
            pz = z - (dz / distance) * ahead;
          normalAt(px, pz, normal);
          // A flat inlay disappears into the rolled lip on a steep shoulder.
          if (normal[1] < 0.76 || (eye && Math.hypot(px - eye.x, pz - eye.z) < 2.6)) continue;
          standing.quaternion.setFromUnitVectors(up, groundNormal.fromArray(normal));
          standing.rotateY(Math.atan2(dx, dz));
          standing.position.set(px, heightAt(px, pz) + 0.095, pz);
          const scale = 0.96 + 0.13 * Math.sin(time * 4 - k);
          standing.scale.setScalar(scale * 1.35);
          standing.updateMatrix();
          guide.setMatrixAt(guide.count++, standing.matrix);
          standing.position.addScaledVector(groundNormal, 0.022);
          standing.scale.setScalar(scale);
          standing.updateMatrix();
          guide.setMatrixAt(guide.count++, standing.matrix);
        }
        guide.instanceMatrix.needsUpdate = true;
        if (
          Math.abs(across) < radius + 0.3 &&
          Math.abs(depth) < 1.65 &&
          Math.abs(y - heightAt(gx, gz)) < 5.2
        ) {
          guide.count = 0;
          lastGate = time;
          flash.position.set(gx, bases[next], gz);
          flash.rotation.y = yaw;
          next++;
          burst(gx, bases[next - 1] + radius * 0.72, gz, time, next === count);
          arrange();
          onHit?.(next === count ? "lap" : "gate", next - 1);
          collected = true;
        }
      }
      if (time - lastMedal > 3 && cogs.every((cog) => cog.taken)) {
        cogs.forEach((cog) => {
          cog.taken = false;
        });
      }
      let visible = 0,
        bright = 0;
      cogs.forEach((cog, i) => {
        if (cog.taken) return;
        const cy = cog.base + 0.14 * Math.sin(time * 2 + i);
        if (Math.hypot(x - cog.x, z - cog.z) < 1.55 && Math.abs(y + 0.95 - cy) < 1.25) {
          cog.taken = true;
          lastMedal = time;
          burst(
            cog.x,
            cy,
            cog.z,
            time,
            cogs.every((c) => c.taken),
          );
          onHit?.("cog", i);
          collected = true;
          return;
        }
        dummy.position.set(cog.x, cy, cog.z);
        // The chase camera can cross the back of a chainring on a turn.
        // Keep its silhouette out of the lens while the rider still collects
        // against the same world-space target.
        const clearance = eye
          ? THREE.MathUtils.smoothstep(eye.distanceTo(dummy.position), 1.65, 4.7)
          : 1;
        if (clearance === 0) return;
        dummy.rotation.set(0.12, time * 1.7 + i, 0.15);
        dummy.scale.setScalar(1.17 * clearance);
        dummy.updateMatrix();
        faces.setMatrixAt(visible, dummy.matrix);
        dummy.translateZ(-0.032);
        dummy.updateMatrix();
        lips.setMatrixAt(visible * 2, dummy.matrix);
        dummy.translateZ(0.169);
        dummy.updateMatrix();
        lips.setMatrixAt(visible * 2 + 1, dummy.matrix);
        visible++;
        const twinkle = Math.max(0, Math.cos(time * 2.5 + i * 1.8));
        if (clearance > 0.9 && twinkle > 0.8 && Math.hypot(x - cog.x, z - cog.z) < 46) {
          dummy.rotation.set(0, Math.atan2(x - cog.x, z - cog.z), 0.12);
          dummy.position.set(cog.x, cy + 0.47, cog.z);
          dummy.translateX(0.44);
          dummy.translateZ(0.25);
          dummy.scale.setScalar((twinkle - 0.8) * 2.55);
          dummy.updateMatrix();
          glitter.setMatrixAt(bright++, dummy.matrix);
        }
      });
      faces.count = visible;
      glitter.count = bright;
      lips.count = visible * 2;
      faces.instanceMatrix.needsUpdate =
        lips.instanceMatrix.needsUpdate =
        glitter.instanceMatrix.needsUpdate =
          true;
      const gateAge = time - lastGate;
      flash.visible = gateAge < 0.58;
      if (flash.visible) {
        const fade = gateAge / 0.58;
        flash.scale.setScalar(1 + 0.3 * (1 - (1 - fade) ** 2));
        afterglow.opacity = 0.84 * (1 - fade) ** 2;
      }
      const age = time - lastBurst,
        duration = big ? 1.65 : 0.78;
      sparks.count = age < duration ? (big ? 40 : 16) : 0;
      for (let i = 0; i < sparks.count; i++) {
        const a = i * 2.39996,
          speed = (big ? 5 : 2.7) * (1 + 0.3 * Math.sin(i * 5.3));
        dummy.position.copy(origin);
        dummy.position.x += Math.sin(a) * age * speed;
        dummy.position.z += Math.cos(a) * age * speed;
        dummy.position.y += age * ((big ? 7 : 4) + Math.cos(i) * 2) - 3 * age * age;
        const size = (1 - age / duration) * (big ? 1.9 : 1.45);
        dummy.scale.set(size * 0.77, size * 2.1, size * 0.77);
        dummy.rotation.set(0, a, a + age * 2);
        dummy.updateMatrix();
        sparks.setMatrixAt(i, dummy.matrix);
      }
      if (sparks.count) sparks.instanceMatrix.needsUpdate = true;
      return collected;
    },
    dispose() {
      for (const part of [...furniture, guide, sparks, faces, lips, glitter]) part.dispose();
      for (const resource of [
        frame,
        light,
        column,
        foot,
        bead,
        gear,
        glint,
        post,
        ferrule,
        guidePaint,
        amber,
        bulbs,
        chevron,
        brass,
        band,
        enamel,
        edging,
        gilt,
        rim,
        flashBand,
        afterglow,
        blossom,
        cross,
      ])
        resource.dispose();
    },
  };
}
