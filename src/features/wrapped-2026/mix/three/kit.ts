import * as THREE from "three";

/** Shared building blocks for the procedurally modelled mess-hall props. */

export const C = {
  steel: "#b9c0c8",
  ceramic: "#ebe5d8",
  rose: "#f0349c",
  yellow: "#ffc400",
  ink: "#16131a",
  curd: "#f3eee2",
  dal: "#e9a81c",
  sambar: "#c9512a",
  green: "#4f9a3d",
  leaf: "#2f7d3a",
  rice: "#efe7d2",
  wheat: "#e3c592",
  golden: "#d98a2b",
  brown: "#7a4320",
  choc: "#3d2314",
  chilli: "#c22a1f",
  orange: "#f08a1c",
  tomato: "#e23b2e",
  clay: "#b55a30",
  cream: "#fff3d6",
};

export function rng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** Soft "clay toy" surface: a little clearcoat so the key light leaves a highlight. */
export function clay(color: string, roughness = 0.55) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    clearcoat: 0.35,
    clearcoatRoughness: 0.4,
  });
}

/** Wet, glossy surface for gravies, syrup and glazed things. */
export function glossy(color: string) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.12,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
  });
}

export function matte(color: string) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.92 });
}

export function metal(color: string = C.steel) {
  return new THREE.MeshStandardMaterial({ color, metalness: 0.92, roughness: 0.24 });
}

export function mesh(geometry: THREE.BufferGeometry, material: THREE.Material) {
  const made = new THREE.Mesh(geometry, material);
  made.castShadow = true;
  made.receiveShadow = true;
  return made;
}

/** Revolve a profile of [radius, height] pairs around the vertical axis. */
export function lathe(profile: ReadonlyArray<readonly [number, number]>, segments = 56) {
  return new THREE.LatheGeometry(
    profile.map(([radius, height]) => new THREE.Vector2(radius, height)),
    segments,
  );
}

export function sphere(radius: number, detail = 32) {
  return new THREE.SphereGeometry(radius, detail, Math.round(detail * 0.7));
}

/** Push every vertex along its normal by a little noise so things look hand-made. */
export function lumpy(geometry: THREE.BufferGeometry, amount: number, seed = 1) {
  const position = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  if (!position || !normal) return geometry;
  const random = rng(seed);
  const wobble = new Map<string, number>();
  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index);
    const y = position.getY(index);
    const z = position.getZ(index);
    // Vertices duplicated along a seam must move together or the surface tears.
    const key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
    let offset = wobble.get(key);
    if (offset === undefined) {
      offset = (random() - 0.5) * 2 * amount;
      wobble.set(key, offset);
    }
    position.setXYZ(
      index,
      x + normal.getX(index) * offset,
      y + normal.getY(index) * offset,
      z + normal.getZ(index) * offset,
    );
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Paint a small canvas and use it as a colour map. */
export function painted(
  size: number,
  draw: (context: CanvasRenderingContext2D, size: number) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (context) draw(context, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** Steel plate with a raised rim, sitting on y = 0. */
export function plate(radius: number, material: THREE.Material = metal()) {
  return mesh(
    lathe([
      [0, 0],
      [radius * 0.7, 0],
      [radius * 0.98, radius * 0.1],
      [radius, radius * 0.115],
      [radius * 0.98, radius * 0.13],
      [radius * 0.72, radius * 0.045],
      [0, radius * 0.04],
    ]),
    material,
  );
}

/** A katori: thin-walled bowl of the given rim radius and height, base on y = 0. */
export function bowl(radius: number, height: number, material: THREE.Material = metal()) {
  return mesh(
    lathe([
      [0, 0],
      [radius * 0.58, 0],
      [radius * 0.9, height * 0.55],
      [radius, height],
      [radius * 0.94, height],
      [radius * 0.84, height * 0.55],
      [radius * 0.54, height * 0.1],
      [0, height * 0.08],
    ]),
    material,
  );
}

/** The surface of whatever is in a bowl, slightly domed so it catches light. */
export function filling(radius: number, material: THREE.Material) {
  const made = mesh(sphere(radius, 40), material);
  made.scale.set(1, 0.16, 1);
  made.castShadow = false;
  return made;
}

/** Bowl plus contents; returns a group with its base on y = 0. */
export function katori(radius: number, contents: THREE.Material, vessel: THREE.Material = metal()) {
  const group = new THREE.Group();
  const height = radius * 0.72;
  group.add(bowl(radius, height, vessel));
  const top = filling(radius * 0.9, contents);
  top.position.y = height * 0.82;
  group.add(top);
  return group;
}

/** A dome of something soft: rice, upma, halwa. */
export function mound(radius: number, height: number, material: THREE.Material, seed = 3) {
  const geometry = lumpy(
    new THREE.SphereGeometry(radius, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2),
    radius * 0.035,
    seed,
  );
  const made = mesh(geometry, material);
  made.scale.y = height / radius;
  return made;
}

/** A tube swept along a curve whose thickness can vary along its length. */
export function sweep(
  points: ReadonlyArray<readonly [number, number, number]>,
  radiusAt: (progress: number) => number,
  tubular = 80,
  radial = 16,
) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const geometry = new THREE.TubeGeometry(curve, tubular, 1, radial, false);
  const position = geometry.attributes.position;
  if (!position) return geometry;
  const centre = new THREE.Vector3();
  for (let ring = 0; ring <= tubular; ring += 1) {
    const progress = ring / tubular;
    curve.getPointAt(progress, centre);
    const radius = radiusAt(progress);
    for (let side = 0; side <= radial; side += 1) {
      const index = ring * (radial + 1) + side;
      position.setXYZ(
        index,
        centre.x + (position.getX(index) - centre.x) * radius,
        centre.y + (position.getY(index) - centre.y) * radius,
        centre.z + (position.getZ(index) - centre.z) * radius,
      );
    }
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A flat spiral of syrupy tube: jalebi. */
export function jalebi(radius: number, material: THREE.Material = glossy(C.orange)) {
  const points: Array<readonly [number, number, number]> = [];
  const turns = 3.1;
  for (let step = 0; step <= 90; step += 1) {
    const progress = step / 90;
    const angle = progress * turns * Math.PI * 2;
    const reach = radius * (0.12 + 0.88 * progress);
    points.push([
      Math.cos(angle) * reach,
      Math.sin(progress * 40) * radius * 0.012,
      Math.sin(angle) * reach,
    ]);
  }
  const thickness = radius * 0.085;
  const made = mesh(
    sweep(points, () => thickness, 220, 12),
    material,
  );
  made.position.y = thickness;
  return made;
}

/** A mug with a handle and something hot in it. */
export function mug(radius: number, body: THREE.Material, drink: THREE.Material) {
  const group = new THREE.Group();
  const height = radius * 2;
  group.add(
    mesh(
      lathe([
        [0, 0],
        [radius * 0.86, 0],
        [radius * 0.94, height * 0.06],
        [radius, height],
        [radius * 0.9, height],
        [radius * 0.84, height * 0.1],
        [0, height * 0.08],
      ]),
      body,
    ),
  );
  const handle = mesh(new THREE.TorusGeometry(radius * 0.52, radius * 0.13, 14, 32, Math.PI), body);
  handle.rotation.z = -Math.PI / 2;
  handle.position.set(radius * 0.96, height * 0.52, 0);
  group.add(handle);
  const top = mesh(new THREE.CircleGeometry(radius * 0.9, 40), drink);
  top.rotation.x = -Math.PI / 2;
  top.position.y = height * 0.88;
  top.castShadow = false;
  group.add(top);
  return group;
}

/** Scatter `count` copies of one small shape, each placed by `place`. */
export function scatter(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  count: number,
  place: (index: number, dummy: THREE.Object3D, color: THREE.Color) => void,
) {
  const instanced = new THREE.InstancedMesh(geometry, material, count);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  for (let index = 0; index < count; index += 1) {
    dummy.position.set(0, 0, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    color.set("#ffffff");
    place(index, dummy, color);
    dummy.updateMatrix();
    instanced.setMatrixAt(index, dummy.matrix);
    instanced.setColorAt(index, color);
  }
  instanced.castShadow = true;
  instanced.receiveShadow = true;
  return instanced;
}

/** Rising cartoon wisps of steam; call the returned `tick` every frame. */
export function steam(count: number, spread: number, height: number) {
  const group = new THREE.Group();
  const wisps = Math.max(2, Math.round(count / 2));
  const length = height * 0.62;
  const points: Array<readonly [number, number, number]> = [];
  for (let step = 0; step <= 24; step += 1) {
    const progress = step / 24;
    points.push([Math.sin(progress * Math.PI * 2) * length * 0.13, progress * length, 0]);
  }
  const geometry = sweep(
    points,
    (progress) => length * 0.012 + Math.sin(progress * Math.PI) ** 0.7 * length * 0.055,
    48,
    10,
  );
  const material = matte("#ffffff");
  const random = rng(count * 7 + 1);
  const curls = Array.from({ length: wisps }, (_, order) => {
    const curl = new THREE.Mesh(geometry, material);
    group.add(curl);
    return {
      curl,
      phase: order / wisps + random() * 0.2,
      drift: (order / (wisps - 1) - 0.5) * spread * 0.75,
      depth: (random() - 0.5) * spread * 0.4,
    };
  });
  const tick = (time: number) => {
    for (const { curl, phase, drift, depth } of curls) {
      const life = (time * 0.2 + phase) % 1;
      const grown = Math.max(0.001, Math.sin(life * Math.PI) ** 0.6);
      curl.position.set(drift, life * height * 0.55, depth);
      curl.rotation.y = Math.sin(time * 1.1 + phase * 9) * 1.1;
      curl.scale.setScalar(grown);
    }
  };
  tick(0);
  return { group, tick };
}

/** Brown char blisters on a flatbread colour; drawn to tile so any UV scale works. */
export function charred(color: string, seed: number, blisters = 40) {
  return painted(128, (context, size) => {
    context.fillStyle = color;
    context.fillRect(0, 0, size, size);
    const spot = rng(seed + 11);
    for (let count = 0; count < blisters; count += 1) {
      const x = spot() * size;
      const y = spot() * size;
      const big = spot() < 0.25;
      const radiusX = big ? 6 + spot() * 9 : 1.5 + spot() * 4;
      const radiusY = radiusX * (0.5 + spot() * 0.5);
      const turn = spot() * 3;
      context.fillStyle = big
        ? `rgba(70, 34, 10, ${0.45 + spot() * 0.3})`
        : `rgba(95, 50, 18, ${0.25 + spot() * 0.35})`;
      // Draw each blister at its tiled neighbours too so the map wraps seamlessly.
      for (const dx of [-size, 0, size]) {
        for (const dy of [-size, 0, size]) {
          context.beginPath();
          context.ellipse(x + dx, y + dy, radiusX, radiusY, turn, 0, Math.PI * 2);
          context.fill();
        }
      }
    }
  });
}

/** Planar UVs from x/z so a top-down texture lands without radial stretching. */
export function planarUV(geometry: THREE.BufferGeometry, scale: number) {
  const position = geometry.attributes.position;
  if (!position) return geometry;
  const uv = new Float32Array(position.count * 2);
  for (let index = 0; index < position.count; index += 1) {
    uv[index * 2] = position.getX(index) * scale + 0.5;
    uv[index * 2 + 1] = position.getZ(index) * scale + 0.5;
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geometry;
}

/** A soft-edged flatbread disc (rounded rim, gently wavy), centred on y = 0. */
export function roti(radius: number, color: string, seed = 1, thickness = radius * 0.06) {
  const half = thickness / 2;
  const profile: Array<readonly [number, number]> = [[0, -half]];
  profile.push([radius - half, -half]);
  for (let step = 1; step < 6; step += 1) {
    const angle = -Math.PI / 2 + (step / 6) * Math.PI;
    profile.push([radius - half + Math.cos(angle) * half, Math.sin(angle) * half]);
  }
  profile.push([radius - half, half], [0, half]);
  const geometry = lathe(profile, 48);
  const position = geometry.attributes.position;
  const random = rng(seed);
  const phase = [random() * 6, random() * 6, 3 + Math.floor(random() * 3)];
  if (position) {
    for (let index = 0; index < position.count; index += 1) {
      const x = position.getX(index);
      const z = position.getZ(index);
      const angle = Math.atan2(z, x);
      const reach = Math.hypot(x, z) / radius;
      const edge = 1 + Math.sin(angle * (phase[2] ?? 3) + (phase[0] ?? 0)) * 0.03 * reach;
      position.setX(index, x * edge);
      position.setZ(index, z * edge);
      position.setY(
        index,
        position.getY(index) + Math.sin(angle * 2 + (phase[1] ?? 0)) * radius * 0.03 * reach ** 2,
      );
    }
  }
  geometry.computeVertexNormals();
  planarUV(geometry, 0.9 / radius);
  return mesh(
    geometry,
    new THREE.MeshStandardMaterial({ map: charred(color, seed), roughness: 0.85 }),
  );
}

/** A chapathi folded in half: a closed, bevelled half-moon lying flat with its fold along -z. */
export function foldedRoti(radius: number, color: string, seed = 1) {
  // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- three.js class name
  const moon = new THREE.Shape();
  moon.moveTo(-radius, 0);
  moon.absarc(0, 0, radius, Math.PI, 0, true);
  moon.lineTo(-radius, 0);
  const bevel = radius * 0.05;
  const geometry = new THREE.ExtrudeGeometry(moon, {
    depth: radius * 0.04,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 36,
  });
  geometry.rotateX(Math.PI / 2);
  const position = geometry.attributes.position;
  const random = rng(seed + 3);
  const phase = random() * 6;
  if (position) {
    for (let index = 0; index < position.count; index += 1) {
      const x = position.getX(index);
      const z = position.getZ(index);
      const reach = Math.hypot(x, z) / radius;
      position.setY(index, position.getY(index) + Math.sin(x * 3 + phase) * radius * 0.03 * reach);
    }
  }
  geometry.computeVertexNormals();
  planarUV(geometry, 0.9 / radius);
  return mesh(
    geometry,
    new THREE.MeshStandardMaterial({ map: charred(color, seed), roughness: 0.85 }),
  );
}

/** A small closed leaf (curry leaf, mint, coriander): pointed oval, bevelled, lying flat, tip on +x. */
export function leafBlade(length: number, width: number) {
  // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- three.js class name
  const blade = new THREE.Shape();
  blade.moveTo(0, 0);
  blade.quadraticCurveTo(length * 0.45, width, length, 0);
  blade.quadraticCurveTo(length * 0.45, -width, 0, 0);
  const geometry = new THREE.ExtrudeGeometry(blade, {
    depth: width * 0.08,
    bevelEnabled: true,
    bevelThickness: width * 0.1,
    bevelSize: width * 0.08,
    bevelSegments: 1,
    curveSegments: 8,
  });
  geometry.rotateX(Math.PI / 2);
  return geometry;
}

/** Give a lathed surface vertical ribs, like a fluted chai glass. */
export function flute(geometry: THREE.BufferGeometry, ribs: number, depth: number) {
  const position = geometry.attributes.position;
  if (!position) return geometry;
  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index);
    const z = position.getZ(index);
    const ripple = 1 + Math.cos(Math.atan2(z, x) * ribs) * depth;
    position.setX(index, x * ripple);
    position.setZ(index, z * ripple);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Clamp `time` into a 0..1 progress over [start, start + length]. */
export function span(time: number, start: number, length: number) {
  return Math.min(1, Math.max(0, (time - start) / length));
}

/** Overshooting ease for things popping into place. */
export function springOut(progress: number) {
  if (progress <= 0) return 0;
  if (progress >= 1) return 1;
  return 1 - Math.cos(progress * Math.PI * 2.5) * Math.exp(-progress * 5);
}
