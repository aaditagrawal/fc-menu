import * as THREE from "three";
import type { Prop } from "./engine";
import {
  C,
  bowl,
  clay,
  glossy,
  jalebi,
  katori,
  lathe,
  lumpy,
  matte,
  mesh,
  metal,
  mound,
  mug,
  painted,
  plate,
  rng,
  scatter,
  sphere,
  steam,
  span,
  springOut,
  sweep,
  flute,
  foldedRoti,
  leafBlade,
  roti,
} from "./kit";
import { TRAY, steelTray } from "./tray";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export type PropName =
  | "thali"
  | "stack"
  | "curd"
  | "dal"
  | "protein"
  | "fruit"
  | "chapathi"
  | "dosa"
  | "veg"
  | "biryani"
  | "cone"
  | "dessert"
  | "cookie"
  | "mugs"
  | "fish"
  | "feast"
  | "year"
  | "plain"
  | "rainbow"
  | "cloche"
  | "globe"
  | "timetable"
  | "jamun"
  | "noodles"
  | "pulao"
  | "chai";

export type BeadTone = "none" | "dim" | "gap" | "ink" | "rose" | "yellow" | "roseBig" | "yellowBig";
export type Backdrop = "ink" | "paper" | "rose" | "yellow";

export interface PropOptions {
  /** Poster background, so beads and plinths can contrast with it. */
  backdrop?: Backdrop;
  /** Per-prop quantities, e.g. podium heights or mug sizes. */
  values?: readonly number[];
  /** Per-prop colours, e.g. the chapathi shades. */
  colors?: readonly string[];
  /** One tone per calendar day for the year board. */
  days?: readonly BeadTone[];
}

const TAU = Math.PI * 2;

function at<Thing extends THREE.Object3D>(thing: Thing, x: number, y: number, z: number): Thing {
  thing.position.set(x, y, z);
  return thing;
}

/** Pop a group in from nothing with a little overshoot. */
function served(items: ReadonlyArray<readonly [THREE.Object3D, number]>) {
  return (time: number) => {
    for (const [item, delay] of items) {
      item.scale.setScalar(Math.max(0.001, springOut(span(time, delay, 0.55))));
    }
  };
}

function seeds(count: number, radius: number, height: number, color: string, seed: number) {
  const random = rng(seed);
  return scatter(sphere(0.014, 6), matte(color), count, (_, dummy) => {
    const angle = random() * TAU;
    const reach = Math.sqrt(random()) * radius;
    dummy.position.set(Math.cos(angle) * reach, height, Math.sin(angle) * reach);
    dummy.scale.y = 0.6;
  });
}

/** A pool of gravy that fills a round tray well, with optional bits floating in it. */
function wellPool(color: string, glossyTop = true) {
  const group = new THREE.Group();
  const radius = TRAY.wellRadius * 0.95;
  const pool = mesh(
    lumpy(sphere(radius, 36), 0.006, 2),
    glossyTop ? glossy(color) : clay(color, 0.5),
  );
  pool.scale.set(1, 0.17, 1);
  pool.position.y = TRAY.top - 0.075;
  pool.castShadow = false;
  group.add(pool);
  return group;
}

/** Thick white curd filling a round tray well, with a soft peak where it was spooned in. */
function trayCurd(seed: number) {
  const dollop = new THREE.Group();
  const white = clay("#f8f5ee", 0.45);
  const set = mesh(lumpy(sphere(TRAY.wellRadius * 0.96, 36), 0.012, seed + 4), white);
  set.scale.set(1, 0.3, 1);
  set.position.y = TRAY.top - 0.05;
  dollop.add(set);
  const peak = mesh(lumpy(sphere(0.16, 18), 0.02, seed + 9), white);
  peak.scale.set(1.4, 0.55, 1);
  peak.position.set(-0.08 + (seed % 2) * 0.12, TRAY.top + 0.08, 0.04);
  dollop.add(peak);
  return dollop;
}

function thali(): Prop {
  const root = new THREE.Group();
  root.add(steelTray());
  const surface = TRAY.top - 0.075 + TRAY.wellRadius * 0.95 * 0.17;
  const foods: Array<readonly [THREE.Object3D, number]> = [];
  const place = (food: THREE.Object3D, x: number, z: number, delay: number) => {
    root.add(at(food, x, 0, z));
    foods.push([food, delay]);
  };
  const [curdA, curdB, sweet, dalSpot, sambarSpot, paneerSpot] = TRAY.rounds;

  // Curd: thick, white, a soft peak where it was spooned in.
  for (const [index, spot] of [curdA, curdB].entries()) {
    place(trayCurd(index), spot[0], spot[1], 0.95 + index * 0.12);
  }

  // A square of kesari bath, the yellow sweet.
  const kesari = new THREE.Group();
  const block = mesh(new RoundedBoxGeometry(0.42, 0.24, 0.36, 3, 0.06), clay("#f4b532", 0.55));
  block.position.y = TRAY.top - 0.02;
  block.rotation.y = 0.4;
  kesari.add(block);
  kesari.add(
    at(mesh(lumpy(sphere(0.045, 8), 0.01, 3), clay("#b5652a", 0.5)), 0.04, TRAY.top + 0.11, 0.02),
  );
  kesari.add(
    at(mesh(lumpy(sphere(0.035, 8), 0.01, 5), clay("#f5edd6", 0.5)), -0.08, TRAY.top + 0.11, -0.05),
  );
  place(kesari, sweet[0], sweet[1], 1.2);

  // Dal with a mustard-seed tadka and a curry leaf.
  const dalPool = wellPool(C.dal);
  dalPool.add(seeds(14, 0.3, surface, "#4a2610", 7));
  const curryLeaf = mesh(leafBlade(0.22, 0.07), clay(C.leaf, 0.6));
  curryLeaf.rotation.y = 0.8;
  dalPool.add(at(curryLeaf, -0.1, surface, 0.06));
  place(dalPool, dalSpot[0], dalSpot[1], 1.35);

  // Sambar, brick red, with chunks of vegetable.
  const sambarPool = wellPool("#c8442a");
  const random = rng(17);
  sambarPool.add(
    scatter(
      new RoundedBoxGeometry(0.1, 0.07, 0.1, 2, 0.02),
      clay("#ffffff", 0.5),
      6,
      (index, dummy, color) => {
        const angle = random() * TAU;
        const reach = 0.08 + random() * 0.22;
        dummy.position.set(Math.cos(angle) * reach, surface - 0.01, Math.sin(angle) * reach);
        dummy.rotation.set(random(), random() * 3, random());
        color.set(index % 2 === 0 ? "#f08a1c" : "#e9d38a");
      },
    ),
  );
  place(sambarPool, sambarSpot[0], sambarSpot[1], 1.5);

  // Paneer butter masala: orange gravy, white cubes.
  const paneerPool = wellPool("#ec7a24");
  paneerPool.add(
    scatter(
      new RoundedBoxGeometry(0.13, 0.11, 0.13, 2, 0.025),
      clay("#fff4dc", 0.55),
      5,
      (_, dummy) => {
        const angle = random() * TAU;
        const reach = 0.06 + random() * 0.2;
        dummy.position.set(Math.cos(angle) * reach, surface, Math.sin(angle) * reach);
        dummy.rotation.set(random() * 0.4, random() * 3, random() * 0.4);
      },
    ),
  );
  const cream = mesh(new THREE.TorusGeometry(0.13, 0.022, 8, 28), clay("#fff8ea", 0.4));
  cream.rotation.x = Math.PI / 2;
  paneerPool.add(at(cream, -0.1, surface + 0.005, -0.08));
  place(paneerPool, paneerSpot[0], paneerSpot[1], 1.65);

  // The big well: two folded chapathis and a heap of aloo sabzi.
  const [bigX, bigZ] = TRAY.big;
  const breads = new THREE.Group();
  const under = foldedRoti(0.7, C.wheat, 3);
  under.rotation.set(0.05, 0.5, 0);
  breads.add(at(under, 0.2, TRAY.floor + 0.08, -0.12));
  const over = foldedRoti(0.7, "#e9c992", 6);
  over.rotation.set(-0.2, -0.3, 0.06);
  breads.add(at(over, -0.1, TRAY.floor + 0.22, 0.2));
  place(breads, bigX + 0.72, bigZ - 0.15, 1.85);

  const sabzi = new THREE.Group();
  sabzi.add(at(mound(0.52, 0.26, clay("#e3a52c", 0.7), 12), 0, TRAY.floor, 0));
  const chunks = rng(23);
  sabzi.add(
    scatter(
      new RoundedBoxGeometry(0.13, 0.12, 0.13, 2, 0.03),
      clay("#ffffff", 0.6),
      22,
      (index, dummy, color) => {
        const angle = chunks() * TAU;
        const tilt = chunks() * 1.3;
        dummy.position.set(
          Math.cos(angle) * Math.sin(tilt) * 0.48,
          TRAY.floor + Math.cos(tilt) * 0.25 + 0.02,
          Math.sin(angle) * Math.sin(tilt) * 0.48,
        );
        dummy.rotation.set(chunks() * 3, chunks() * 3, chunks() * 3);
        color.set(index % 4 === 0 ? "#f6cf5a" : "#eaa83a");
      },
    ),
  );
  sabzi.add(
    scatter(sphere(0.045, 10), glossy("#ffffff"), 10, (index, dummy, color) => {
      const angle = chunks() * TAU;
      const tilt = chunks() * 1.2;
      dummy.position.set(
        Math.cos(angle) * Math.sin(tilt) * 0.5,
        TRAY.floor + Math.cos(tilt) * 0.27 + 0.02,
        Math.sin(angle) * Math.sin(tilt) * 0.5,
      );
      color.set(index % 3 === 0 ? "#2f7d3a" : "#5fae3a");
    }),
  );
  place(sabzi, bigX - 0.85, bigZ + 0.05, 2.0);

  const tableSpoon = spoon();
  tableSpoon.scale.setScalar(0.62);
  tableSpoon.rotation.set(0, 0.55, -0.1);
  const spoonHolder = new THREE.Group();
  spoonHolder.add(at(tableSpoon, 0, TRAY.floor + 0.3, 0));
  place(spoonHolder, bigX - 0.3, bigZ + 0.5, 2.15);

  const rising = steam(4, 0.9, 1.1);
  root.add(at(rising.group, 0, 0.35, -0.96));
  const serve = served(foods);
  const tick = (time: number) => {
    serve(time);
    rising.tick(time);
  };
  tick(0);
  return { root, tick, spin: 0.35, view: { distance: 7.6, elevation: 50, lookY: 0.2 } };
}

function stack(): Prop {
  const root = new THREE.Group();
  const random = rng(9);
  const plates = Array.from({ length: 11 }, (_, index) => {
    const one = plate(1.25, index === 10 ? clay(C.rose, 0.35) : clay(C.ceramic, 0.32));
    const rest = index * 0.17;
    one.position.set((random() - 0.5) * 0.12, rest, (random() - 0.5) * 0.12);
    one.rotation.y = random() * 6;
    root.add(one);
    return { one, rest };
  });
  const tick = (time: number) => {
    plates.forEach(({ one, rest }, index) => {
      const fall = Math.min(1, Math.max(0, (time - 0.25 - index * 0.11) / 0.45));
      one.position.y = rest + (1 - fall) ** 3 * 1.8;
      one.visible = fall > 0;
    });
  };
  return { root, tick, view: { distance: 8.2, elevation: 22, lookY: 0.95 } };
}

function spoon() {
  const group = new THREE.Group();
  const handle = mesh(new THREE.CapsuleGeometry(0.05, 1.3, 6, 12), metal());
  handle.rotation.z = Math.PI / 2;
  handle.position.x = 0.85;
  handle.scale.set(1, 1, 0.6);
  group.add(handle);
  const head = mesh(
    lathe([
      [0, -0.06],
      [0.15, -0.045],
      [0.24, 0.02],
      [0.25, 0.045],
      [0.2, 0.03],
      [0, 0.0],
    ]),
    metal(),
  );
  head.scale.set(1.25, 1, 0.92);
  group.add(head);
  return group;
}

function curd(): Prop {
  const root = new THREE.Group();
  root.add(bowl(1.25, 0.86));
  const white = clay("#f8f5ee", 0.45);
  // Sculpt the dollop into the surface so its crest has one continuous silhouette.
  const yogurt = lumpy(sphere(1.13, 64), 0.008, 3);
  yogurt.scale(1, 0.2, 1);
  const surface = yogurt.attributes.position;
  for (let vertex = 0; vertex < surface.count; vertex++) {
    const y = surface.getY(vertex);
    if (y <= 0) continue;
    const x = (surface.getX(vertex) - 0.25) / 0.36;
    const z = (surface.getZ(vertex) + 0.15) / 0.29;
    surface.setY(vertex, y + 0.19 * Math.exp(-2 * (x * x + z * z)));
  }
  yogurt.computeVertexNormals();
  const set = mesh(yogurt, white);
  set.position.y = 0.66;
  set.castShadow = false;
  root.add(set);
  const dipper = new THREE.Group();
  const scoop = spoon();
  dipper.add(scoop);
  const blob = mesh(lumpy(sphere(0.2, 18), 0.025, 4), white);
  blob.scale.set(1.2, 0.62, 1);
  blob.position.y = 0.09;
  scoop.add(blob);
  scoop.rotation.z = 0.5;
  root.add(at(dipper, 0, 0, 0));

  const pickle = new THREE.Group();
  pickle.add(bowl(0.5, 0.36));
  const oil = mesh(sphere(0.45, 28), glossy("#c2361c"));
  oil.scale.set(1, 0.18, 1);
  oil.position.y = 0.28;
  pickle.add(oil);
  const random = rng(21);
  pickle.add(
    scatter(
      new RoundedBoxGeometry(0.16, 0.12, 0.13, 2, 0.04),
      glossy("#ffffff"),
      7,
      (index, dummy, color) => {
        const angle = (index / 7) * TAU + random() * 0.4;
        const reach = index === 6 ? 0 : 0.2 + random() * 0.08;
        dummy.position.set(
          Math.cos(angle) * reach,
          0.34 + random() * 0.04,
          Math.sin(angle) * reach,
        );
        dummy.rotation.set(random() * 0.8, random() * 3, random() * 0.8);
        color.set(index % 3 === 0 ? "#e8a020" : "#d85a1c");
      },
    ),
  );
  root.add(at(pickle, 1.45, 0, 0.75));

  const tick = (time: number) => {
    // One scoop every 3.4 s: sink in, lift out with a dollop, hold, slide back.
    const cycle = (time + 2.6) % 3.4;
    const down =
      cycle < 0.9 ? cycle / 0.9 : cycle < 1.2 ? 1 : cycle < 2.0 ? 1 - (cycle - 1.2) / 0.8 : 0;
    const eased = down * down * (3 - 2 * down);
    dipper.position.set(-0.3 + eased * 0.1, 1.15 - eased * 0.32, 0.15);
    dipper.rotation.set(0, 0.5, 0);
    scoop.rotation.z = 0.42 - eased * 0.12;
    blob.visible = cycle > 1.15 || cycle < 0.6;
    blob.scale
      .set(1.2, 0.62, 1)
      .multiplyScalar(cycle > 1.15 && cycle < 1.6 ? (cycle - 1.15) / 0.45 : 1);
  };
  tick(0);
  return { root, tick, sway: 0.28, view: { distance: 7, elevation: 38, lookY: 0.55 } };
}

function chilliPod(length: number) {
  const group = new THREE.Group();
  group.add(
    mesh(
      sweep(
        [
          [0, 0, 0],
          [length * 0.35, 0.04, 0.05],
          [length * 0.75, 0.02, -0.03],
          [length, 0.06, 0.02],
        ],
        (progress) =>
          0.075 * Math.sin(Math.min(1, progress * 6) * Math.PI * 0.5) * (1 - progress * 0.75) +
          0.012,
        30,
        10,
      ),
      glossy("#a3170f"),
    ),
  );
  const cap = mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.06, 10), clay("#5d7a2a", 0.6));
  cap.rotation.z = Math.PI / 2;
  group.add(at(cap, -0.02, 0, 0));
  return group;
}

function dal(): Prop {
  const root = new THREE.Group();
  root.add(bowl(1.3, 0.9));
  const top = 0.82;
  const pool = mesh(lumpy(sphere(1.16, 48), 0.008, 4), glossy(C.dal));
  pool.scale.set(1, 0.14, 1);
  pool.position.y = top - 0.14;
  pool.castShadow = false;
  root.add(pool);
  const tadka = new THREE.Group();
  // Pools of ghee floating on the surface.
  const ghee = glossy("#ffd34d");
  for (const [x, z, size] of [
    [-0.2, -0.25, 0.22],
    [0.35, 0.1, 0.16],
    [-0.45, 0.35, 0.12],
    [0.1, 0.5, 0.1],
  ] satisfies Array<[number, number, number]>) {
    const drop = mesh(sphere(size, 20), ghee);
    drop.scale.set(1, 0.08, 0.8);
    tadka.add(at(drop, x, top + 0.005, z));
  }
  for (const [x, z, turn, length] of [
    [-0.55, -0.1, 0.5, 0.62],
    [0.15, -0.5, -1.0, 0.55],
  ] satisfies Array<[number, number, number, number]>) {
    const pod = chilliPod(length);
    pod.rotation.y = turn;
    tadka.add(at(pod, x, top + 0.04, z));
  }
  const curryLeaf = leafBlade(0.36, 0.11);
  const leafTone = clay("#2c6b2f", 0.6);
  for (const [x, z, turn] of [
    [0.3, 0.35, 0.4],
    [0.45, 0.15, 2.0],
    [-0.15, 0.2, 3.6],
    [0.5, -0.3, 5.2],
  ] satisfies Array<[number, number, number]>) {
    const leaf = mesh(curryLeaf, leafTone);
    leaf.rotation.set(0, turn, 0.08);
    tadka.add(at(leaf, x, top + 0.02, z));
  }
  tadka.add(seeds(34, 0.85, top + 0.01, "#3a1f0e", 33));
  const coriander = rng(5);
  tadka.add(
    scatter(new THREE.DodecahedronGeometry(0.035, 0), clay("#4f9a3d", 0.6), 14, (_, dummy) => {
      const angle = coriander() * TAU;
      const reach = Math.sqrt(coriander()) * 0.8;
      dummy.position.set(Math.cos(angle) * reach, top + 0.02, Math.sin(angle) * reach);
      dummy.scale.set(1.4, 0.4, 1);
      dummy.rotation.y = coriander() * 3;
    }),
  );
  root.add(tadka);

  // A steel ladle stirring slow circles, handle resting out over the rim.
  const ladle = new THREE.Group();
  const cup = bowl(0.3, 0.22);
  ladle.add(at(cup, 0, -0.1, 0));
  const scoop = mesh(sphere(0.26, 20), glossy(C.dal));
  scoop.scale.set(1, 0.15, 1);
  ladle.add(at(scoop, 0, 0.08, 0));
  const handle = mesh(new THREE.CapsuleGeometry(0.04, 1.7, 6, 12), metal());
  handle.rotation.z = -1.1;
  ladle.add(at(handle, 0.76, 0.5, 0));
  const stir = new THREE.Group();
  stir.add(at(ladle, 0.42, top - 0.05, 0));
  root.add(stir);
  const rising = steam(5, 1.1, 1.3);
  root.add(at(rising.group, -0.1, top + 0.1, 0));
  const tick = (time: number) => {
    stir.rotation.y = -time * 0.7 + 1.2;
    ladle.position.y = top - 0.05 + Math.sin(time * 1.4) * 0.04;
    tadka.rotation.y = -time * 0.12;
    rising.tick(time);
  };
  tick(0);
  return { root, tick, sway: 0.25, view: { distance: 8, elevation: 36, lookY: 0.75 } };
}

function egg(scale = 1) {
  const made = mesh(sphere(0.34 * scale, 28), clay("#fbf3e4", 0.4));
  made.scale.set(1, 1.28, 1);
  return made;
}

function drumstick() {
  const group = new THREE.Group();
  const meat = mesh(
    lumpy(
      lathe(
        [
          [0, 0],
          [0.3, 0.06],
          [0.44, 0.3],
          [0.4, 0.6],
          [0.2, 0.92],
          [0.1, 1.05],
          [0, 1.06],
        ],
        28,
      ),
      0.025,
      6,
    ),
    glossy("#b5611c"),
  );
  group.add(meat);
  group.add(
    at(mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.5, 14), clay(C.cream, 0.5)), 0, 1.25, 0),
  );
  group.add(at(mesh(sphere(0.1, 12), clay(C.cream, 0.5)), -0.07, 1.52, 0));
  group.add(at(mesh(sphere(0.1, 12), clay(C.cream, 0.5)), 0.07, 1.52, 0));
  return group;
}

function paneerStack() {
  const group = new THREE.Group();
  const grill = matte("#6b3a16");
  const spots: ReadonlyArray<readonly [number, number, number, number]> = [
    [-0.22, 0, 0.1, 0.2],
    [0.24, 0, -0.08, -0.3],
    [0.02, 0.42, 0.02, 0.6],
  ];
  for (const [x, y, z, turn] of spots) {
    const cube = new THREE.Group();
    cube.add(
      at(
        mesh(
          lumpy(new THREE.BoxGeometry(0.42, 0.42, 0.42, 4, 4, 4), 0.012, 3),
          clay("#fff1cf", 0.55),
        ),
        0,
        0.21,
        0,
      ),
    );
    for (const stripe of [-0.1, 0.1]) {
      cube.add(at(mesh(new THREE.BoxGeometry(0.44, 0.012, 0.05), grill), 0, 0.425, stripe));
    }
    cube.rotation.y = turn;
    group.add(at(cube, x, y, z));
  }
  return group;
}

function protein(options: PropOptions): Prop {
  const root = new THREE.Group();
  const values = options.values ?? [3, 1.3, 1.2];
  const top = Math.max(1, ...values);
  const plinth = options.backdrop === "ink" ? C.ceramic : C.ink;
  const heroes = [egg(1.25), paneerStack(), drumstick()];
  const slots = [0, -1.45, 1.45];
  const rises: Array<{ block: THREE.Mesh; hero: THREE.Object3D; height: number; delay: number }> =
    [];
  heroes.forEach((hero, index) => {
    const height = 0.35 + ((values[index] ?? 0) / top) * 1.7;
    const block = mesh(
      new THREE.CylinderGeometry(0.62, 0.62, 1, 48),
      clay(index === 0 ? C.rose : plinth, 0.45),
    );
    root.add(at(block, slots[index] ?? 0, 0, index === 0 ? 0 : 0.25));
    hero.position.x = slots[index] ?? 0;
    hero.position.z = index === 0 ? 0 : 0.25;
    root.add(hero);
    rises.push({ block, hero, height, delay: 0.3 + index * 0.18 });
  });
  const tick = (time: number) => {
    rises.forEach(({ block, hero, height, delay }, index) => {
      const grown = 1 - (1 - Math.min(1, Math.max(0, (time - delay) / 0.9))) ** 3;
      const tall = Math.max(0.02, height * grown);
      block.scale.y = tall;
      block.position.y = tall / 2;
      hero.position.y = tall + (index === 0 ? 0.43 : 0) + Math.sin(time * 1.6 + index) * 0.03;
    });
  };
  return { root, tick, sway: 0.22, view: { distance: 9.4, elevation: 16, lookY: 1.25 } };
}

function banana(seed: number) {
  const group = new THREE.Group();
  const body = mesh(
    sweep(
      [
        [-1, 0.55, 0],
        [-0.6, 0.16, 0],
        [0, 0, 0],
        [0.6, 0.16, 0],
        [1, 0.55, 0],
      ],
      (progress) => 0.06 + Math.sin(progress * Math.PI) ** 0.6 * 0.17,
      60,
      14,
    ),
    clay("#ffd21f", 0.5),
  );
  group.add(body);
  group.add(at(mesh(sphere(0.07, 10), matte("#5a3a12")), -1, 0.56, 0));
  group.add(
    at(mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.2, 10), matte("#7a6a1f")), 1.03, 0.63, 0),
  );
  group.rotation.x = seed * 0.5;
  return group;
}

function melon() {
  const group = new THREE.Group();
  const arc = Math.PI * 0.42;
  const rind = mesh(
    new THREE.CylinderGeometry(1.1, 1.1, 0.34, 40, 1, false, 0, arc),
    clay("#2f8a3c", 0.5),
  );
  const flesh = mesh(
    new THREE.CylinderGeometry(1.0, 1.0, 0.36, 40, 1, false, 0.012, arc - 0.024),
    clay("#f2475a", 0.45),
  );
  group.add(rind, flesh);
  const random = rng(4);
  group.add(
    scatter(sphere(0.03, 6), matte(C.ink), 12, (_, dummy) => {
      const angle = 0.12 + random() * (arc - 0.24);
      const reach = 0.35 + random() * 0.5;
      dummy.position.set(Math.sin(angle) * reach, 0.185, Math.cos(angle) * reach);
      dummy.scale.set(1, 0.4, 1.6);
    }),
  );
  return group;
}

function fruit(): Prop {
  const root = new THREE.Group();
  for (let index = 0; index < 3; index += 1) {
    const one = banana(index - 1);
    one.rotation.set(Math.PI / 2 + 0.2, 0, 0);
    one.rotation.y = (index - 1) * 0.28;
    root.add(at(one, -0.15, 0.3 + index * 0.02, 0.35 + (index - 1) * 0.42));
  }
  const slice = at(melon(), 0.2, 0.17, -1.35);
  slice.rotation.y = -0.6;
  root.add(slice);
  root.add(at(egg(1.15), -1.35, 0.44, -0.6));
  const citrus = at(
    mesh(lumpy(sphere(0.42, 28), 0.008, 5), clay(C.orange, 0.6)),
    1.35,
    0.42,
    -0.25,
  );
  root.add(citrus);
  root.add(
    at(mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.08, 8), matte(C.leaf)), 1.35, 0.85, -0.25),
  );
  return { root, view: { distance: 8.2, elevation: 34, lookY: 0.3 } };
}

function chapathi(options: PropOptions): Prop {
  const root = new THREE.Group();
  root.add(plate(1.45));
  const colors = options.colors ?? [C.wheat];
  const pitch = 0.085;
  const breads = colors.map((color, index) => {
    const bread = roti(0.95, color, index + 1, 0.06);
    const angle = index * 2.39996;
    const drift = index === colors.length - 1 ? 0.04 : 0.15;
    const rest = new THREE.Vector3(
      Math.cos(angle) * drift,
      0.12 + index * pitch,
      Math.sin(angle) * drift,
    );
    bread.rotation.y = index * 1.3;
    const holder = new THREE.Group();
    holder.add(bread);
    root.add(holder);
    return { holder, bread, rest, delay: 0.35 + index * 0.13, turn: index % 2 === 0 ? 1 : -1 };
  });
  const tick = (time: number) => {
    for (const { holder, bread, rest, delay, turn } of breads) {
      const fall = span(time, delay, 0.42);
      const eased = 1 - (1 - fall) ** 2;
      holder.visible = fall > 0;
      holder.position.set(rest.x * eased, rest.y + (1 - eased) * 0.7, rest.z * eased);
      // Tossed on with a half flip that lands flat.
      bread.rotation.x = turn * (1 - eased) * Math.PI;
      const settle = Math.max(0, time - delay - 0.42);
      holder.scale.set(
        1,
        1 - Math.sin(Math.min(1, settle * 8) * Math.PI) * 0.25 * (fall === 1 ? 1 : 0),
        1,
      );
    }
  };
  tick(0);
  return { root, tick, spin: 0.3, view: { distance: 8.4, elevation: 30, lookY: 0.4 } };
}

/** A crepe rolled into a tube: the cross-section is a thick spiral, so the open ends show the roll. */
function rolledCrepe(length: number, outer: number, material: THREE.Material) {
  const sheet = outer * 0.13;
  const turns = 1.55;
  const inner = outer * 0.42;
  const steps = 90;
  const radiusAt = (progress: number) => inner + (outer - inner) * progress;
  // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- three.js class name
  const roll = new THREE.Shape();
  for (let step = 0; step <= steps; step += 1) {
    const progress = step / steps;
    const angle = progress * turns * TAU;
    const reach = radiusAt(progress);
    if (step === 0) roll.moveTo(Math.cos(angle) * reach, Math.sin(angle) * reach);
    else roll.lineTo(Math.cos(angle) * reach, Math.sin(angle) * reach);
  }
  for (let step = steps; step >= 0; step -= 1) {
    const progress = step / steps;
    const angle = progress * turns * TAU;
    const reach = radiusAt(progress) - sheet;
    roll.lineTo(Math.cos(angle) * reach, Math.sin(angle) * reach);
  }
  const geometry = new THREE.ExtrudeGeometry(roll, {
    depth: length - sheet,
    bevelEnabled: true,
    bevelThickness: sheet * 0.5,
    bevelSize: sheet * 0.3,
    bevelSegments: 2,
    curveSegments: 4,
  });
  geometry.translate(0, 0, -length / 2 + sheet / 2);
  geometry.rotateY(Math.PI / 2);
  return mesh(geometry, material);
}

function dosa(): Prop {
  const root = new THREE.Group();
  root.add(plate(1.6));
  const crisp = painted(128, (context, size) => {
    const fade = context.createLinearGradient(0, 0, size, 0);
    fade.addColorStop(0, "#e6a040");
    fade.addColorStop(0.5, "#d98a2b");
    fade.addColorStop(1, "#e6a040");
    context.fillStyle = fade;
    context.fillRect(0, 0, size, size);
    const random = rng(12);
    for (let pore = 0; pore < 90; pore += 1) {
      const x = random() * size;
      const y = random() * size;
      context.fillStyle = random() < 0.6 ? "rgba(120, 52, 10, 0.55)" : "rgba(255, 214, 140, 0.7)";
      context.beginPath();
      context.ellipse(x, y, 1 + random() * 3, 1 + random() * 2, random() * 3, 0, TAU);
      context.fill();
    }
  });
  crisp.repeat.set(2.4, 0.6);
  const shell = new THREE.MeshStandardMaterial({ map: crisp, roughness: 0.6 });
  const rolled = new THREE.Group();
  const crepe = rolledCrepe(3.6, 0.38, shell);
  rolled.add(crepe);
  const masala = clay("#f2bf2e", 0.75);
  const core = mesh(lumpy(new THREE.CylinderGeometry(0.14, 0.14, 3.2, 16, 8), 0.02, 3), masala);
  core.rotation.z = Math.PI / 2;
  rolled.add(core);
  const spill = mesh(lumpy(sphere(0.2, 16), 0.04, 5), masala);
  spill.scale.set(0.9, 0.75, 1);
  rolled.add(at(spill, 1.72, -0.1, 0.02));
  const random = rng(40);
  rolled.add(
    scatter(
      new RoundedBoxGeometry(0.08, 0.07, 0.08, 1, 0.02),
      clay("#ffffff", 0.6),
      7,
      (index, dummy, color) => {
        dummy.position.set(
          1.72 + (random() - 0.5) * 0.3,
          -0.05 + random() * 0.15,
          (random() - 0.5) * 0.3,
        );
        dummy.rotation.set(random() * 3, random() * 3, random() * 3);
        color.set(index % 3 === 0 ? "#4f9a3d" : index % 3 === 1 ? "#f6d35a" : "#d9a032");
      },
    ),
  );
  const holder = new THREE.Group();
  holder.add(at(rolled, 0, 0.42, 0));
  holder.rotation.y = Math.PI + 0.62;
  root.add(at(holder, 0.05, 0, 0.3));

  const chutney = katori(0.36, clay("#f3eedd", 0.55));
  chutney.add(seeds(10, 0.22, 0.25, "#3a2412", 3));
  chutney.add(at(mesh(lumpy(sphere(0.05, 8), 0.01, 2), glossy(C.chilli)), 0.06, 0.25, -0.05));
  root.add(at(chutney, -0.8, 0.07, -0.85));
  const sambar = katori(0.38, glossy("#c8442a"));
  sambar.add(
    scatter(
      new THREE.CylinderGeometry(0.035, 0.035, 0.16, 8),
      clay("#5c8a2c", 0.6),
      3,
      (index, dummy) => {
        dummy.position.set(-0.12 + index * 0.12, 0.27, (index % 2) * 0.1 - 0.05);
        dummy.rotation.set(Math.PI / 2, 0, index * 1.1);
      },
    ),
  );
  root.add(at(sambar, 0.12, 0.07, -1.1));
  root.add(at(katori(0.32, clay("#d6452c", 0.7)), 0.95, 0.07, -0.78));
  const rising = steam(4, 1, 1.1);
  root.add(at(rising.group, 0.1, 0.85, 0.3));
  const tick = (time: number) => {
    const slide = springOut(span(time, 0.8, 0.8));
    rolled.position.x = (1 - slide) * 0.5;
    rolled.rotation.x = (1 - slide) * 1.6;
    rising.tick(time);
  };
  tick(0);
  return { root, tick, sway: 0.28, view: { distance: 8.4, elevation: 36, lookY: 0.3 } };
}

function veg(): Prop {
  const root = new THREE.Group();
  const leafMat = clay("#2f8a3c", 0.7);
  const pieces: Array<readonly [THREE.Object3D, number]> = [];
  const add = (piece: THREE.Object3D, x: number, z: number, delay: number) => {
    const holder = new THREE.Group();
    holder.add(piece);
    root.add(at(holder, x, 0, z));
    pieces.push([holder, delay]);
  };

  // Cauliflower: a dome of knobbly florets cupped in big leaves.
  const cauli = new THREE.Group();
  const random = rng(8);
  const floret = clay("#f6efd6", 0.75);
  const knob = lumpy(sphere(0.17, 12), 0.025, 3);
  cauli.add(
    scatter(knob, floret, 24, (index, dummy) => {
      const angle = index * 2.39996;
      const tilt = Math.sqrt((index + 0.5) / 24) * 1.25;
      dummy.position.set(
        Math.cos(angle) * Math.sin(tilt) * 0.42,
        0.42 + Math.cos(tilt) * 0.34,
        Math.sin(angle) * Math.sin(tilt) * 0.42,
      );
      dummy.rotation.set(random() * 3, random() * 3, random() * 3);
      dummy.scale.setScalar(0.9 + random() * 0.35);
    }),
  );
  const core = mesh(sphere(0.45, 24), floret);
  core.scale.set(1, 0.7, 1);
  cauli.add(at(core, 0, 0.42, 0));
  const blade = leafBlade(1.05, 0.42);
  for (let wrap = 0; wrap < 6; wrap += 1) {
    const angle = (wrap / 6) * TAU + 0.3;
    const leaf = mesh(blade, leafMat);
    leaf.rotation.z = 1.12;
    const turn = new THREE.Group();
    turn.add(at(leaf, 0.2, 0.06, 0));
    turn.rotation.y = -angle;
    cauli.add(turn);
  }
  add(cauli, 0, -0.55, 0.35);

  const tomato = new THREE.Group();
  const flesh = mesh(lumpy(sphere(0.48, 30), 0.006, 2), glossy(C.tomato));
  flesh.scale.y = 0.84;
  tomato.add(at(flesh, 0, 0.4, 0));
  const star = leafBlade(0.24, 0.07);
  for (let sepal = 0; sepal < 5; sepal += 1) {
    const point = mesh(star, leafMat);
    point.rotation.set(0, (sepal / 5) * TAU, -0.25);
    tomato.add(at(point, 0, 0.8, 0));
  }
  tomato.add(at(mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.12, 8), leafMat), 0, 0.86, 0));
  add(tomato, -1.15, 0.45, 0.5);

  const carrot = new THREE.Group();
  const body = mesh(
    lathe([
      [0, 0],
      [0.06, 0.08],
      [0.17, 0.8],
      [0.25, 1.35],
      [0.24, 1.45],
      [0.16, 1.5],
      [0, 1.5],
    ]),
    clay(C.orange, 0.6),
  );
  carrot.add(body);
  for (const height of [0.4, 0.62, 0.9, 1.15]) {
    const ring = mesh(
      new THREE.TorusGeometry(0.11 + height * 0.09, 0.012, 4, 24),
      clay("#d2690f", 0.6),
    );
    ring.rotation.x = Math.PI / 2;
    carrot.add(at(ring, 0, height, 0));
  }
  const frond = leafBlade(0.55, 0.12);
  for (let tuft = 0; tuft < 5; tuft += 1) {
    const sprig = mesh(frond, leafMat);
    sprig.rotation.set(0, (tuft / 5) * TAU, Math.PI / 2 - 0.35);
    carrot.add(at(sprig, 0, 1.48, 0));
  }
  carrot.rotation.z = Math.PI / 2 - 0.08;
  carrot.rotation.y = 0.5;
  add(at(carrot, 0, 0.26, 0), 0.95, 0.75, 0.65);

  const greenChilli = new THREE.Group();
  greenChilli.add(
    mesh(
      sweep(
        [
          [-0.5, 0, 0],
          [-0.1, 0.04, 0.08],
          [0.3, 0.02, -0.04],
          [0.62, 0.12, 0],
        ],
        (progress) =>
          0.075 * Math.sin(Math.min(1, progress * 6) * Math.PI * 0.5) * (1 - progress * 0.8) + 0.01,
        30,
        10,
      ),
      glossy("#3e9a2f"),
    ),
  );
  const stalk = mesh(new THREE.CylinderGeometry(0.02, 0.05, 0.16, 8), clay("#5d7a2a", 0.6));
  stalk.rotation.z = Math.PI / 2;
  greenChilli.add(at(stalk, -0.56, 0, 0));
  greenChilli.rotation.y = 0.3;
  add(at(greenChilli, 0, 0.08, 0), -0.3, 1.15, 0.8);

  const pod = new THREE.Group();
  const shell = mesh(new THREE.CapsuleGeometry(0.13, 0.75, 6, 16), clay("#7cc243", 0.6));
  shell.rotation.z = Math.PI / 2;
  shell.scale.set(1, 1, 0.75);
  pod.add(at(shell, 0, 0.1, 0));
  for (let pea = 0; pea < 5; pea += 1) {
    pod.add(at(mesh(sphere(0.085, 14), glossy("#5fb236")), -0.32 + pea * 0.16, 0.2, 0));
  }
  pod.rotation.y = -0.4;
  add(pod, 0.55, 1.45, 0.95);

  const pop = served(pieces);
  const tick = (time: number) => {
    pop(time);
    tomato.rotation.z =
      Math.sin(Math.max(0, time - 0.5) * 6) * 0.12 * Math.exp(-Math.max(0, time - 0.5) * 2);
  };
  tick(0);
  return { root, tick, sway: 0.3, view: { distance: 8.4, elevation: 32, lookY: 0.45 } };
}

function biryani(): Prop {
  const root = new THREE.Group();
  const copper = clay("#c4632e", 0.3);
  const brass = clay("#e0a83a", 0.3);
  // Handi: round belly, narrow neck, flared lip.
  root.add(
    mesh(
      lathe([
        [0, 0],
        [0.7, 0],
        [0.84, 0.04],
        [1.16, 0.3],
        [1.3, 0.66],
        [1.22, 0.98],
        [1.04, 1.14],
        [1.0, 1.22],
        [1.1, 1.3],
        [1.12, 1.36],
        [1.04, 1.37],
        [0.95, 1.26],
        [0, 1.22],
      ]),
      copper,
    ),
  );
  const band = mesh(new THREE.TorusGeometry(1.3, 0.035, 8, 64), brass);
  band.rotation.x = Math.PI / 2;
  root.add(at(band, 0, 0.66, 0));
  const band2 = mesh(new THREE.TorusGeometry(1.25, 0.025, 8, 64), brass);
  band2.rotation.x = Math.PI / 2;
  root.add(at(band2, 0, 0.84, 0));
  // Dough seal from the dum, cracked open around the rim.
  const seal = mesh(
    lumpy(new THREE.TorusGeometry(1.06, 0.07, 10, 48), 0.02, 3),
    clay("#ecc98a", 0.8),
  );
  seal.rotation.x = Math.PI / 2;
  root.add(at(seal, 0, 1.38, 0));

  const rice = new THREE.Group();
  rice.add(at(mound(0.98, 0.5, matte("#f6ecd0"), 7), 0, 1.22, 0));
  const random = rng(77);
  const riceGrains = scatter(
    new THREE.CapsuleGeometry(0.022, 0.12, 3, 6),
    matte("#ffffff"),
    300,
    (_, dummy, color) => {
      const angle = random() * TAU;
      const tilt = random() * 1.4;
      const reach = Math.sin(tilt) * 0.98;
      dummy.position.set(
        Math.cos(angle) * reach,
        1.22 + Math.cos(tilt) * 0.5,
        Math.sin(angle) * reach,
      );
      dummy.rotation.set(random() * 3, random() * 3, random() * 3);
      // Saffron runs in streaks, not confetti.
      const streak = Math.sin(angle * 3 + tilt * 2.2) + Math.sin(angle * 5 - 1) * 0.5;
      color.set(
        streak > 0.9
          ? "#f08a1c"
          : streak > 0.45
            ? "#f7c53b"
            : random() < 0.1
              ? "#f3e2b0"
              : "#fffaf0",
      );
    },
  );
  riceGrains.userData.inkOutline = false;
  rice.add(riceGrains);
  const onions = rng(9);
  rice.add(
    scatter(
      new THREE.TorusGeometry(0.08, 0.02, 5, 12, 3.6),
      clay("#8a4317", 0.7),
      12,
      (_, dummy) => {
        const angle = onions() * TAU;
        const tilt = onions() * 1.1;
        dummy.position.set(
          Math.cos(angle) * Math.sin(tilt),
          1.24 + Math.cos(tilt) * 0.5,
          Math.sin(angle) * Math.sin(tilt),
        );
        dummy.rotation.set(onions() * 3, onions() * 3, 0);
      },
    ),
  );
  const leg = drumstick();
  leg.scale.setScalar(0.42);
  leg.rotation.set(0.2, 0.6, -1.1);
  rice.add(at(leg, 0.3, 1.58, 0.28));
  const halfEgg = new THREE.Group();
  const white = mesh(
    new THREE.SphereGeometry(0.2, 20, 12, 0, TAU, 0, Math.PI / 2),
    clay("#fbf3e4", 0.4),
  );
  white.scale.set(1, 1, 1.3);
  white.rotation.x = Math.PI;
  halfEgg.add(white);
  const cap = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 24), clay("#fbf3e4", 0.4));
  cap.scale.set(1, 1, 1.3);
  halfEgg.add(cap);
  const yolk = mesh(sphere(0.11, 16), clay(C.yellow, 0.5));
  yolk.scale.set(1, 0.3, 1.2);
  yolk.position.y = 0.012;
  halfEgg.add(yolk);
  halfEgg.rotation.set(-0.35, 0.4, 0.15);
  rice.add(at(halfEgg, -0.42, 1.7, 0.34));
  const mint = leafBlade(0.2, 0.08);
  const mintTone = clay("#3f9a3a", 0.6);
  for (let leaf = 0; leaf < 5; leaf += 1) {
    const one = mesh(mint, mintTone);
    one.rotation.set(0.2, leaf * 1.4, 0.15);
    rice.add(
      at(one, -0.15 + Math.cos(leaf * 2.1) * 0.25, 1.72, -0.15 + Math.sin(leaf * 2.1) * 0.2),
    );
  }
  root.add(rice);

  const lid = new THREE.Group();
  lid.add(
    mesh(
      lathe([
        [0, 0.3],
        [0.45, 0.24],
        [1.0, 0.02],
        [1.17, -0.02],
        [1.16, 0.02],
        [0.95, 0.1],
        [0.45, 0.3],
        [0, 0.36],
      ]),
      copper,
    ),
  );
  lid.add(at(mesh(sphere(0.14, 18), brass), 0, 0.46, 0));
  lid.add(at(mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.1, 14), brass), 0, 0.37, 0));
  root.add(lid);
  const rising = steam(9, 1.2, 1.6);
  root.add(at(rising.group, -0.35, 1.76, 0.12));
  const tick = (time: number) => {
    const lifted = 1 - (1 - span(time, 0.8, 1.0)) ** 3;
    const rattle = time < 0.8 ? Math.sin(time * 40) * 0.02 * span(time, 0.3, 0.5) : 0;
    lid.position.set(
      1.42 * lifted,
      1.38 + 1.1 * lifted + rattle + Math.sin(time * 1.3) * 0.04 * lifted,
      -0.82 * lifted,
    );
    lid.rotation.z = -0.55 * lifted;
    rice.position.y = -0.64 * (1 - lifted);
    rising.group.visible = lifted > 0.7;
    rising.group.scale.setScalar(span(lifted, 0.7, 0.3));
    rising.tick(time);
  };
  tick(0);
  return { root, tick, sway: 0.25, view: { distance: 9.6, elevation: 26, lookY: 1.5 } };
}

function cone(): Prop {
  const root = new THREE.Group();
  const waffle = painted(256, (context, size) => {
    context.fillStyle = "#e0a04a";
    context.fillRect(0, 0, size, size);
    context.strokeStyle = "#a8641c";
    context.lineWidth = 5;
    for (let line = -size; line < size * 2; line += 26) {
      context.beginPath();
      context.moveTo(line, 0);
      context.lineTo(line + size, size);
      context.moveTo(line + size, 0);
      context.lineTo(line, size);
      context.stroke();
    }
  });
  waffle.repeat.set(3, 1.6);
  const wafer = mesh(
    new THREE.ConeGeometry(0.66, 2, 44, 1, true),
    new THREE.MeshStandardMaterial({ map: waffle, roughness: 0.75, side: THREE.DoubleSide }),
  );
  wafer.rotation.x = Math.PI;
  const treat = new THREE.Group();
  treat.add(at(wafer, 0, 1, 0));
  treat.add(at(mesh(lumpy(sphere(0.72, 40), 0.03, 3), clay("#f55aa6", 0.45)), 0, 2.25, 0));
  const skirt = at(
    mesh(lumpy(new THREE.TorusGeometry(0.6, 0.16, 14, 40), 0.035, 5), clay("#f55aa6", 0.45)),
    0,
    2.02,
    0,
  );
  skirt.rotation.x = Math.PI / 2;
  treat.add(skirt);
  treat.add(at(mesh(lumpy(sphere(0.56, 36), 0.025, 8), clay(C.cream, 0.45)), 0.08, 3.05, 0));
  const random = rng(5);
  const sprinkle = [C.yellow, C.rose, "#4fc3f7", "#ffffff", "#7ad16a"];
  treat.add(
    scatter(
      new THREE.CapsuleGeometry(0.022, 0.08, 3, 6),
      clay("#ffffff", 0.4),
      46,
      (_, dummy, color) => {
        const angle = random() * TAU;
        const tilt = random() * 1.1;
        dummy.position.set(
          0.08 + Math.cos(angle) * Math.sin(tilt) * 0.57,
          3.05 + Math.cos(tilt) * 0.57,
          Math.sin(angle) * Math.sin(tilt) * 0.57,
        );
        dummy.rotation.set(random() * 3, random() * 3, random() * 3);
        color.set(sprinkle[Math.floor(random() * sprinkle.length)] ?? "#ffffff");
      },
    ),
  );
  treat.add(at(mesh(sphere(0.15, 18), glossy("#d0122f")), 0.1, 3.68, 0));
  const stick = at(
    mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.1, 14), clay("#c98a45", 0.6)),
    -0.45,
    3.1,
    -0.1,
  );
  stick.rotation.z = 0.5;
  treat.add(stick);
  treat.rotation.z = -0.16;
  root.add(treat);
  const tick = (time: number) => {
    treat.position.y = 0.35 + Math.sin(time * 1.5) * 0.09;
  };
  return { root, tick, spin: 0.5, view: { distance: 9.2, elevation: 12, lookY: 2.1 } };
}

function wedge(radius: number, depth: number, material: THREE.Material) {
  // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- THREE.Shape is the library's class name
  const outline = new THREE.Shape();
  outline.moveTo(0, 0);
  outline.absarc(0, 0, radius, -0.36, 0.36, false);
  outline.lineTo(0, 0);
  const geometry = new THREE.ExtrudeGeometry(outline, {
    depth,
    bevelEnabled: true,
    bevelSize: 0.02,
    bevelThickness: 0.02,
    bevelSegments: 2,
  });
  geometry.rotateX(-Math.PI / 2);
  return mesh(geometry, material);
}

function dessert(): Prop {
  const root = new THREE.Group();
  root.add(plate(1.7, clay(C.ceramic, 0.3)));
  const slice = new THREE.Group();
  const layers: ReadonlyArray<readonly [number, string]> = [
    [0.28, "#f0c46a"],
    [0.07, "#fff6e6"],
    [0.28, "#f0c46a"],
    [0.07, "#fff6e6"],
    [0.24, "#f0c46a"],
    [0.1, C.rose],
  ];
  let level = 0;
  for (const [thick, color] of layers) {
    slice.add(at(wedge(1.5, thick, clay(color, 0.6)), 0, level, 0));
    level += thick;
  }
  slice.add(at(mesh(sphere(0.13, 16), glossy("#d0122f")), 1.15, level + 0.14, 0));
  slice.add(
    at(mesh(lumpy(sphere(0.12, 12), 0.03, 2), clay("#fff6e6", 0.5)), 0.8, level + 0.08, 0.2),
  );
  slice.rotation.y = 2.4;
  root.add(at(slice, 0.75, 0.08, -0.25));
  root.add(at(jalebi(0.42), -0.75, 0.09, 0.55));
  const second = at(jalebi(0.36), -0.35, 0.15, 0.95);
  second.rotation.set(0.25, 1, 0);
  root.add(second);
  const cup = at(katori(0.4, glossy("#c9781e")), 0.55, 0.07, 0.95);
  root.add(cup);
  root.add(at(mesh(sphere(0.17, 18), glossy("#5a2a10")), 0.47, 0.36, 0.95));
  root.add(at(mesh(sphere(0.17, 18), glossy("#5a2a10")), 0.72, 0.36, 0.86));
  return { root, spin: 0.3, view: { distance: 8.6, elevation: 32, lookY: 0.45 } };
}

/** One chocolate-chip cookie with a bite out of it. */
function biscuit() {
  const radius = 0.78;
  // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- three.js class name
  const round = new THREE.Shape();
  const bite = 0.62;
  const biteAt = new THREE.Vector2(Math.cos(bite) * radius * 1.02, Math.sin(bite) * radius * 1.02);
  const steps = 96;
  for (let step = 0; step <= steps; step += 1) {
    const angle = (step / steps) * TAU;
    let x = Math.cos(angle) * radius * (1 + Math.sin(angle * 7) * 0.012);
    let y = Math.sin(angle) * radius * (1 + Math.sin(angle * 7) * 0.012);
    // Scalloped bite: pull points inside two overlapping tooth circles.
    for (const [offset, size] of [
      [-0.17, 0.27],
      [0.19, 0.25],
    ] satisfies Array<[number, number]>) {
      const centreX = biteAt.x + Math.cos(bite + Math.PI / 2) * offset;
      const centreY = biteAt.y + Math.sin(bite + Math.PI / 2) * offset;
      const away = Math.hypot(x - centreX, y - centreY);
      if (away < size) {
        x = centreX + ((x - centreX) / away) * size;
        y = centreY + ((y - centreY) / away) * size;
      }
    }
    if (step === 0) round.moveTo(x, y);
    else round.lineTo(x, y);
  }
  const thick = 0.12;
  const geometry = new THREE.ExtrudeGeometry(round, {
    depth: thick,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.08,
    bevelSegments: 4,
    curveSegments: 4,
  });
  geometry.rotateX(-Math.PI / 2);
  // Dome the top a little and rough the surface so it reads as baked.
  const position = geometry.attributes.position;
  if (position) {
    for (let index = 0; index < position.count; index += 1) {
      const x = position.getX(index);
      const z = position.getZ(index);
      const y = position.getY(index);
      const reach = Math.hypot(x, z) / radius;
      if (y > 0.02) position.setY(index, y + (1 - reach * reach) * 0.08);
    }
  }
  const group = new THREE.Group();
  geometry.computeVertexNormals();
  group.add(at(mesh(geometry, clay("#d79a48", 0.8)), 0, 0.07, 0));
  const random = rng(14);
  // Sunflower spread keeps the chips even; drop the spots the bite took.
  const chips = Array.from({ length: 20 }, (_, index) => {
    const angle = index * 2.39996;
    const reach = Math.sqrt((index + 0.5) / 20) * 0.64;
    return [Math.cos(angle) * reach, Math.sin(angle) * reach] satisfies [number, number];
  }).filter(([x, z]) => Math.hypot(x - biteAt.x, z + biteAt.y) > 0.42);
  group.add(
    scatter(
      new THREE.DodecahedronGeometry(0.075, 0),
      glossy(C.choc),
      chips.length,
      (order, dummy) => {
        const [x, z] = chips[order] ?? [0, 0];
        const reach = Math.hypot(x, z) / radius;
        dummy.position.set(x, 0.07 + thick + 0.07 + (1 - reach * reach) * 0.08, z);
        dummy.rotation.set(random() * 3, random() * 3, random() * 3);
        const size = 0.75 + random() * 0.5;
        dummy.scale.set(size, size * 0.7, size);
      },
    ),
  );
  return { group, biteAt };
}

function cookie(): Prop {
  const root = new THREE.Group();
  root.add(plate(1.2, clay(C.ceramic, 0.3)));
  const { group: one, biteAt } = biscuit();
  const drop = new THREE.Group();
  drop.add(one);
  one.rotation.y = 0.5;
  root.add(at(drop, 0, 0.05, 0));
  const random = rng(9);
  const crumbAt = new THREE.Vector3(biteAt.x, 0, -biteAt.y).applyAxisAngle(
    new THREE.Vector3(0, 1, 0),
    0.5,
  );
  const crumbs = Array.from({ length: 7 }, (_, index) => {
    const crumb = mesh(
      lumpy(new THREE.DodecahedronGeometry(0.035 + random() * 0.03, 0), 0.008, index),
      clay("#d79a48", 0.8),
    );
    const angle = random() * TAU;
    const rest = new THREE.Vector3(
      crumbAt.x * 1.35 + Math.cos(angle) * (0.1 + random() * 0.35),
      0.1,
      crumbAt.z * 1.35 + Math.sin(angle) * (0.1 + random() * 0.35),
    );
    crumb.rotation.set(random() * 3, random() * 3, 0);
    root.add(crumb);
    return { crumb, rest, kick: 0.4 + random() * 0.5 };
  });
  const tick = (time: number) => {
    const fall = span(time, 0.85, 0.32);
    const landed = Math.max(0, time - 1.17);
    // Fall, then a squash and two small hops that die away.
    const hop = Math.abs(Math.sin(landed * 9)) * 0.22 * Math.exp(-landed * 5);
    drop.position.y = 0.05 + (1 - fall) ** 2 * 1.4 + hop;
    const squash =
      fall === 1 ? Math.sin(Math.min(1, landed * 6) * Math.PI) * 0.18 * Math.exp(-landed * 3) : 0;
    drop.scale.set(1 + squash, 1 - squash, 1 + squash);
    drop.visible = time > 0.85;
    one.rotation.y = 0.5 + Math.sin(time * 0.8) * 0.06;
    for (const { crumb, rest, kick } of crumbs) {
      const out = span(time, 1.17, 0.45);
      crumb.visible = out > 0;
      crumb.position.set(
        crumbAt.x + (rest.x - crumbAt.x) * out,
        rest.y + Math.sin(out * Math.PI) * kick,
        crumbAt.z + (rest.z - crumbAt.z) * out,
      );
    }
  };
  tick(0);
  return { root, tick, sway: 0.24, view: { distance: 8.2, elevation: 40, lookY: 0.1 } };
}

function mugs(options: PropOptions): Prop {
  const root = new THREE.Group();
  const values = options.values ?? [3, 2, 2];
  const top = Math.max(1, ...values);
  const bodies = [C.rose, C.yellow, options.backdrop === "ink" ? C.ceramic : "#2a2530"];
  const slots: ReadonlyArray<readonly [number, number]> = [
    [0, 0.35],
    [-1.5, -0.25],
    [1.5, -0.25],
  ];
  const ticks: Array<(time: number) => void> = [];
  values.slice(0, 3).forEach((value, index) => {
    const size = 0.42 + (value / top) * 0.22;
    const one = mug(size, clay(bodies[index] ?? C.ceramic, 0.3), glossy("#6b3a1c"));
    const [x, z] = slots[index] ?? [0, 0];
    one.rotation.y = -0.5 + index * 0.25;
    const coaster = mesh(
      new THREE.CylinderGeometry(size * 1.35, size * 1.35, index === 0 ? 0.32 : 0.1, 40),
      clay(C.ceramic, 0.6),
    );
    const lift = index === 0 ? 0.32 : 0.1;
    root.add(at(coaster, x, lift / 2, z));
    root.add(at(one, x, lift, z));
    const rising = steam(4, size * 0.9, 0.9);
    root.add(at(rising.group, x, lift + size * 2, z));
    ticks.push(rising.tick);
  });
  return {
    root,
    tick: (time) => {
      for (const run of ticks) run(time);
    },
    sway: 0.24,
    view: { distance: 10.8, elevation: 22, lookY: 0.75 },
  };
}

function fish(): Prop {
  const root = new THREE.Group();
  const leaf = mesh(new THREE.CircleGeometry(1.9, 48), clay("#2f8a3c", 0.55));
  leaf.rotation.x = -Math.PI / 2;
  leaf.scale.set(1, 0.62, 1);
  leaf.position.y = 0.01;
  root.add(leaf);
  const vein = mesh(new THREE.BoxGeometry(3.6, 0.012, 0.04), clay("#9bd16a", 0.6));
  vein.position.y = 0.02;
  root.add(vein);
  const fried = glossy("#b86a1e");
  const whole = new THREE.Group();
  const body = mesh(lumpy(sphere(0.6, 36), 0.02, 4), fried);
  body.scale.set(1.9, 0.36, 0.72);
  whole.add(body);
  // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- THREE.Shape is the library's class name
  const tailFin = new THREE.Shape();
  tailFin.moveTo(0, 0);
  tailFin.lineTo(0.55, 0.42);
  tailFin.lineTo(0.42, 0);
  tailFin.lineTo(0.55, -0.42);
  tailFin.lineTo(0, 0);
  const tail = mesh(
    new THREE.ExtrudeGeometry(tailFin, { depth: 0.06, bevelEnabled: false }),
    fried,
  );
  tail.rotation.x = -Math.PI / 2;
  whole.add(at(tail, 1.0, -0.03, 0));
  for (const cut of [-0.35, 0, 0.35]) {
    const score = mesh(new THREE.BoxGeometry(0.04, 0.02, 0.5), matte("#5a2c0a"));
    score.rotation.y = 0.35;
    whole.add(at(score, cut, 0.205, 0));
  }
  whole.add(at(mesh(sphere(0.06, 12), clay("#ffffff", 0.3)), -0.85, 0.13, 0.12));
  whole.add(at(mesh(sphere(0.03, 10), matte(C.ink)), -0.87, 0.165, 0.13));
  whole.rotation.y = 0.35;
  root.add(at(whole, 0, 0.24, 0.05));
  const lemon = mesh(
    new THREE.CylinderGeometry(0.3, 0.3, 0.16, 24, 1, false, 0, Math.PI),
    clay("#ffe14a", 0.5),
  );
  lemon.rotation.set(0, 0.8, 0);
  root.add(at(lemon, -1.1, 0.1, 0.62));
  for (let ring = 0; ring < 3; ring += 1) {
    const onion = mesh(
      new THREE.TorusGeometry(0.2 - ring * 0.03, 0.03, 8, 30),
      clay("#f3d9ea", 0.5),
    );
    onion.rotation.x = Math.PI / 2 + ring * 0.12;
    root.add(at(onion, 1.05 - ring * 0.12, 0.06 + ring * 0.05, -0.55 + ring * 0.08));
  }
  return { root, view: { distance: 8.4, elevation: 36, lookY: 0.15 } };
}

const FEAST_FILLS = [
  C.dal,
  C.sambar,
  C.curd,
  C.green,
  C.rose,
  "#7a3d16",
  C.orange,
  "#f5efd8",
  C.tomato,
  C.yellow,
];

function feast(options: PropOptions): Prop {
  const root = new THREE.Group();
  root.add(plate(2.2));
  const total = Math.round(options.values?.[0] ?? 17);
  const inner = Math.min(6, Math.max(0, total - 11));
  const outer = total - inner;
  const cups: THREE.Object3D[] = [];
  const ring = (count: number, reach: number, offset: number) => {
    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * TAU + offset;
      const fill = FEAST_FILLS[(cups.length * 3) % FEAST_FILLS.length] ?? C.dal;
      const cup = katori(0.26, cups.length % 3 === 2 ? clay(fill, 0.75) : glossy(fill));
      root.add(at(cup, Math.cos(angle) * reach, 0.09, Math.sin(angle) * reach));
      cups.push(cup);
    }
  };
  ring(outer, 1.62, 0);
  ring(inner, 0.86, 0.4);
  root.add(at(mound(0.4, 0.26, matte(C.rice), 2), 0, 0.09, 0));
  const tick = (time: number) => {
    cups.forEach((cup, index) => {
      const popped = Math.min(1, Math.max(0, (time - 0.3 - index * 0.07) / 0.3));
      cup.scale.setScalar(Math.max(0.001, 1 + Math.sin(popped * Math.PI) * 0.25 - (1 - popped)));
    });
  };
  return { root, tick, spin: 0.28, view: { distance: 9, elevation: 44, lookY: 0.1 } };
}

/** The same tray, everything plain: curd, steamed rice and plain chapathis, the rest left empty. */
function plain(): Prop {
  const root = new THREE.Group();
  root.add(steelTray());
  const foods: Array<readonly [THREE.Object3D, number]> = [];
  const place = (food: THREE.Object3D, x: number, z: number, delay: number) => {
    root.add(at(food, x, 0, z));
    foods.push([food, delay]);
  };
  const [curdA, curdB] = TRAY.rounds;
  place(trayCurd(0), curdA[0], curdA[1], 0.95);
  place(trayCurd(1), curdB[0], curdB[1], 1.1);
  const [bigX, bigZ] = TRAY.big;
  const rice = new THREE.Group();
  rice.add(at(mound(0.6, 0.36, matte("#f7f1e2"), 4), 0, TRAY.floor, 0));
  const random = rng(44);
  rice.add(
    scatter(new THREE.CapsuleGeometry(0.022, 0.1, 3, 6), matte("#fffcf4"), 140, (_, dummy) => {
      const angle = random() * TAU;
      const tilt = random() * 1.4;
      dummy.position.set(
        Math.cos(angle) * Math.sin(tilt) * 0.6,
        TRAY.floor + Math.cos(tilt) * 0.36,
        Math.sin(angle) * Math.sin(tilt) * 0.6,
      );
      dummy.rotation.set(random() * 3, random() * 3, random() * 3);
    }),
  );
  place(rice, bigX - 0.75, bigZ, 1.3);
  const breads = new THREE.Group();
  const under = foldedRoti(0.7, "#efe0bd", 8);
  under.rotation.set(0.05, 0.4, 0);
  breads.add(at(under, 0.15, TRAY.floor + 0.08, -0.1));
  const over = foldedRoti(0.7, "#f2e4c4", 9);
  over.rotation.set(-0.2, -0.25, 0.06);
  breads.add(at(over, -0.1, TRAY.floor + 0.22, 0.2));
  place(breads, bigX + 0.72, bigZ - 0.15, 1.5);
  const serve = served(foods);
  serve(0);
  return { root, tick: serve, spin: 0.3, view: { distance: 7.8, elevation: 48, lookY: 0.2 } };
}

const RAINBOW = [
  C.rose,
  C.yellow,
  C.green,
  C.orange,
  "#4fc3f7",
  C.tomato,
  "#9b6bff",
  C.dal,
  "#2fb8a0",
  C.ceramic,
  C.rose,
  C.yellow,
  C.green,
];

function rainbow(): Prop {
  const root = new THREE.Group();
  const random = rng(4);
  const plates = RAINBOW.map((color, index) => {
    const one = plate(1.2, clay(color, 0.35));
    const rest = index * 0.165;
    one.position.set((random() - 0.5) * 0.16, rest, (random() - 0.5) * 0.16);
    one.rotation.y = random() * 6;
    root.add(one);
    return { one, rest };
  });
  const tick = (time: number) => {
    plates.forEach(({ one, rest }, index) => {
      const fall = Math.min(1, Math.max(0, (time - 0.25 - index * 0.1) / 0.45));
      one.position.y = rest + (1 - fall) ** 3 * 1.8;
      one.visible = fall > 0;
    });
  };
  return { root, tick, spin: 0.35, view: { distance: 8.6, elevation: 20, lookY: 1.1 } };
}

/** A star flung outward and back to nothing over progress 0..1. */
function burst(star: THREE.Object3D, angle: number, lift: number, progress: number) {
  star.visible = progress > 0 && progress < 1;
  const out = 1 - (1 - progress) ** 2;
  star.position.set(
    Math.cos(angle) * (0.3 + out * 1.1),
    0.5 + out * lift,
    Math.sin(angle) * (0.3 + out * 1.1),
  );
  star.scale.set(1, 1.6, 1).multiplyScalar(Math.max(0.001, Math.sin(progress * Math.PI)));
  star.rotation.y = progress * 6;
}

function cloche(): Prop {
  const root = new THREE.Group();
  root.add(plate(1.4));
  // The one-off dish: a katori of paneer in gravy, cream swirl and coriander on top.
  const dish = new THREE.Group();
  dish.add(katori(0.68, glossy("#e0612a")));
  const random = rng(31);
  dish.add(
    scatter(
      new RoundedBoxGeometry(0.15, 0.12, 0.15, 2, 0.03),
      clay("#fff4dc", 0.55),
      5,
      (_, dummy) => {
        const angle = random() * TAU;
        const reach = 0.1 + random() * 0.28;
        dummy.position.set(Math.cos(angle) * reach, 0.44, Math.sin(angle) * reach);
        dummy.rotation.set(random() * 0.4, random() * 3, random() * 0.4);
      },
    ),
  );
  const cream = mesh(new THREE.TorusGeometry(0.16, 0.025, 8, 28), clay("#fff8ea", 0.4));
  cream.rotation.x = Math.PI / 2;
  dish.add(at(cream, -0.08, 0.45, 0.05));
  const sprig = leafBlade(0.18, 0.07);
  const green = clay("#3f9a3a", 0.6);
  for (let leaf = 0; leaf < 3; leaf += 1) {
    const one = mesh(sprig, green);
    one.rotation.set(0.3, leaf * 2.1, 0.2);
    dish.add(at(one, 0.05, 0.5, -0.05));
  }
  root.add(at(dish, 0, 0.06, 0));

  const sparkles = Array.from({ length: 7 }, (_, index) => {
    const star = mesh(
      new THREE.OctahedronGeometry(0.12),
      clay(index % 3 === 0 ? C.rose : index % 3 === 1 ? C.yellow : "#ffffff", 0.3),
    );
    star.scale.set(1, 1.6, 1);
    const angle = (index / 7) * TAU;
    root.add(star);
    return { star, angle, lift: 0.5 + random() * 0.6 };
  });

  const dome = new THREE.Group();
  const steel = metal();
  dome.add(
    mesh(
      lathe([
        [1.16, 0.02],
        [1.2, 0.04],
        [1.2, 0.2],
        [1.03, 0.7],
        [0.68, 1.07],
        [0.22, 1.24],
        [0, 1.26],
        [0, 1.2],
        [0.2, 1.18],
        [0.64, 1.02],
        [0.98, 0.68],
        [1.13, 0.2],
        [1.13, 0.04],
        [1.16, 0.02],
      ]),
      steel,
    ),
  );
  const band = mesh(new THREE.TorusGeometry(1.2, 0.04, 8, 64), steel);
  band.rotation.x = Math.PI / 2;
  dome.add(at(band, 0, 0.06, 0));
  dome.add(at(mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.12, 14), steel), 0, 1.3, 0));
  const knob = mesh(sphere(0.15, 18), steel);
  knob.scale.set(1, 0.75, 1);
  dome.add(at(knob, 0, 1.42, 0));
  root.add(dome);

  const tick = (time: number) => {
    // Rattle, lift and reveal; the dish shows off, then vanishes for good and the lid comes down.
    const cycle = time % 5.6;
    const open =
      cycle < 0.9
        ? 0
        : cycle < 1.6
          ? (cycle - 0.9) / 0.7
          : cycle < 4.8
            ? 1
            : 1 - (cycle - 4.8) / 0.8;
    const eased = open * open * (3 - 2 * open);
    const rattle =
      cycle < 0.9 ? Math.sin(cycle * 38) * 0.03 * Math.sin((cycle / 0.9) * Math.PI) : 0;
    dome.position.set(0.55 * eased, 0.06 + 1.6 * eased + Math.abs(rattle), -0.35 * eased);
    dome.rotation.z = -0.5 * eased + rattle;
    const poof = span(cycle, 4.2, 0.4);
    dish.scale.setScalar(Math.max(0.001, (1 - poof) * (1 + Math.sin(poof * Math.PI) * 0.25)));
    dish.visible = poof < 1;
    for (const { star, angle, lift } of sparkles) {
      const reveal = span(cycle, 1.4, 0.8);
      const gone = span(cycle, 4.2, 0.7);
      burst(star, angle + (gone > 0 ? 0.4 : 0), lift, gone > 0 ? gone : reveal);
    }
  };
  tick(0);
  return { root, tick, sway: 0.2, view: { distance: 8.8, elevation: 24, lookY: 0.95 } };
}

function globe(options: PropOptions): Prop {
  const root = new THREE.Group();
  const land = painted(512, (context, size) => {
    context.fillStyle = "#2e7fd0";
    context.fillRect(0, 0, size, size);
    const random = rng(31);
    context.fillStyle = "#57b86a";
    for (let blob = 0; blob < 26; blob += 1) {
      context.beginPath();
      context.ellipse(
        random() * size,
        size * (0.18 + random() * 0.64),
        18 + random() * 60,
        12 + random() * 34,
        random() * 3,
        0,
        TAU,
      );
      context.fill();
    }
    context.strokeStyle = "rgba(255,255,255,0.22)";
    context.lineWidth = 2;
    for (let line = 1; line < 8; line += 1) {
      context.beginPath();
      context.moveTo(0, (size / 8) * line);
      context.lineTo(size, (size / 8) * line);
      context.moveTo((size / 8) * line, 0);
      context.lineTo((size / 8) * line, size);
      context.stroke();
    }
  });
  const world = new THREE.Group();
  world.add(
    mesh(
      sphere(1.25, 56),
      new THREE.MeshPhysicalMaterial({ map: land, roughness: 0.5, clearcoat: 0.5 }),
    ),
  );
  const pins = Math.round(options.values?.[0] ?? 40);
  const random = rng(88);
  const pinHead = clay(C.rose, 0.3);
  const pinStem = metal();
  for (let pin = 0; pin < pins; pin += 1) {
    const holder = new THREE.Group();
    holder.add(at(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6), pinStem), 0, 1.36, 0));
    holder.add(
      at(mesh(sphere(0.06, 10), pin % 4 === 0 ? clay(C.yellow, 0.3) : pinHead), 0, 1.5, 0),
    );
    holder.rotation.set(0.25 + random() * 1.5, random() * TAU, 0, "YXZ");
    world.add(holder);
  }
  world.rotation.z = 0.41;
  root.add(at(world, 0, 1.75, 0));
  root.add(at(mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.5, 16), metal()), 0, 0.3, 0));
  root.add(mesh(new THREE.CylinderGeometry(0.7, 0.8, 0.12, 40), clay(C.ink, 0.4)));
  const tick = (time: number) => {
    world.rotation.y = time * 0.5;
  };
  return { root, tick, sway: 0.12, view: { distance: 9.4, elevation: 14, lookY: 1.55 } };
}

const DAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];
const MEAL_LETTERS = ["B", "L", "S", "D"];

function timetable(options: PropOptions): Prop {
  const root = new THREE.Group();
  const dark = options.backdrop === "ink";
  const cell = 0.72;
  const sheet = painted(1024, (context, size) => {
    const columns = 8;
    const rows = 5;
    const stepX = size / columns;
    const stepY = stepX;
    const height = rows * stepY;
    // The UVs stretch a square texture across eight by five square cells.
    context.scale(1, size / height);
    context.fillStyle = dark ? "#f3efe6" : "#221d28";
    context.fillRect(0, 0, size, height);
    context.strokeStyle = dark ? "rgba(0,0,0,0.25)" : "rgba(255,255,255,0.28)";
    context.lineWidth = 5;
    for (let column = 1; column < columns; column += 1) {
      context.beginPath();
      context.moveTo(column * stepX, 0);
      context.lineTo(column * stepX, height);
      context.stroke();
    }
    for (let row = 1; row < rows; row += 1) {
      context.beginPath();
      context.moveTo(0, row * stepY);
      context.lineTo(size, row * stepY);
      context.stroke();
    }
    context.fillStyle = dark ? "#221d28" : "#f3efe6";
    context.font = `700 ${Math.round(stepX * 0.64)}px sans-serif`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    DAY_LETTERS.forEach((letter, column) =>
      context.fillText(letter, (column + 1.5) * stepX, stepY / 2),
    );
    MEAL_LETTERS.forEach((letter, row) => context.fillText(letter, stepX / 2, (row + 1.5) * stepY));
  });
  sheet.anisotropy = 4;
  sheet.wrapS = sheet.wrapT = THREE.ClampToEdgeWrapping;
  const edge = clay(dark ? "#f3efe6" : "#221d28", 0.6);
  const top = new THREE.MeshStandardMaterial({ map: sheet, roughness: 0.7 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(cell * 8, 0.16, cell * 5), [
    edge,
    edge,
    top,
    edge,
    edge,
    edge,
  ]);
  board.castShadow = true;
  board.receiveShadow = true;
  board.position.y = 0.08;
  root.add(board);
  const cellAt = (day: number, meal: number) =>
    [(day + 1 - 3.5) * cell, 0.16, (meal + 1 - 2) * cell] satisfies [number, number, number];
  const pieces: Array<{ piece: THREE.Object3D; rest: number; delay: number }> = [];
  const drop = (piece: THREE.Object3D, day: number, meal: number, scale: number) => {
    const [x, y, z] = cellAt(day, meal);
    piece.scale.setScalar(scale);
    root.add(at(piece, x, y, z));
    pieces.push({ piece, rest: y, delay: 0.5 + pieces.length * 0.22 });
  };
  // Chicken: Mon, Wed, Fri dinner and Sunday lunch. Egg: Sun, Tue, Thu dinner.
  drop(drumstick(), 0, 3, 0.6);
  drop(drumstick(), 2, 3, 0.6);
  drop(drumstick(), 4, 3, 0.6);
  drop(drumstick(), 6, 1, 0.6);
  for (const day of [1, 3, 6]) {
    const one = new THREE.Group();
    one.add(at(egg(1), 0, 0.42, 0));
    drop(one, day, 3, 0.78);
  }
  const tick = (time: number) => {
    for (const { piece, rest, delay } of pieces) {
      const fall = Math.min(1, Math.max(0, (time - delay) / 0.4));
      piece.visible = fall > 0;
      piece.position.y =
        rest +
        (1 - fall) ** 2 * 1.6 +
        Math.abs(Math.sin(Math.max(0, time - delay - 0.4) * 5)) * 0.05 * Math.exp(-(time - delay));
    }
  };
  return {
    root,
    tick,
    finePrint: true,
    sway: 0.16,
    view: { distance: 14.6, elevation: 59, lookY: 0.1 },
  };
}

function jamun(): Prop {
  const root = new THREE.Group();
  root.add(bowl(1.25, 0.85, clay(C.ceramic, 0.3)));
  const level = 0.6;
  const syrup = mesh(sphere(1.12, 48), glossy("#e09a2e"));
  syrup.scale.set(1, 0.12, 1);
  syrup.position.y = level - 0.12;
  syrup.castShadow = false;
  root.add(syrup);
  const fried = glossy("#7b2f12");
  const random = rng(15);
  const nut = clay("#8cc63e", 0.5);
  const sliver = new RoundedBoxGeometry(0.11, 0.025, 0.04, 1, 0.01);
  const splashGeometry = new THREE.TorusGeometry(0.34, 0.03, 6, 32);
  const splashTone = glossy("#f0b74a");
  const balls = Array.from({ length: 8 }, (_, index) => {
    const angle = (index / 7) * TAU + 0.3;
    const centre = index === 7;
    const reach = centre ? 0 : 0.6 + random() * 0.06;
    const ball = mesh(lumpy(sphere(0.3, 28), 0.01, index), fried);
    ball.scale.set(1, 0.94, 1);
    const rest = centre ? level + 0.36 : level + 0.06 + random() * 0.04;
    if (centre) {
      for (let piece = 0; piece < 4; piece += 1) {
        const bit = mesh(sliver, nut);
        bit.position.set(Math.cos(piece * 1.7) * 0.1, 0.29, Math.sin(piece * 1.7) * 0.1);
        bit.rotation.set(0.2, piece * 1.2, 0.3);
        ball.add(bit);
      }
    }
    const x = Math.cos(angle) * reach;
    const z = Math.sin(angle) * reach;
    root.add(at(ball, x, rest, z));
    const splash = mesh(splashGeometry, splashTone);
    splash.rotation.x = Math.PI / 2;
    root.add(at(splash, x, level + 0.01, z));
    return { ball, splash, rest, delay: 0.45 + index * 0.16, centre };
  });
  const tick = (time: number) => {
    for (const { ball, splash, rest, delay, centre } of balls) {
      const fall = span(time, delay, 0.32);
      ball.visible = fall > 0;
      const landed = Math.max(0, time - delay - 0.32);
      const bob = fall === 1 ? Math.sin(landed * 10) * 0.05 * Math.exp(-landed * 4) : 0;
      ball.position.y = rest + (1 - fall) ** 2 * 1.5 - bob;
      ball.rotation.y = time * 0.3;
      // A ring of syrup spreads out where each one lands (the top one lands on the others).
      const ring = span(landed, 0, 0.45);
      splash.visible = !centre && fall === 1 && ring < 1;
      splash.scale.set(0.6 + ring * 0.8, 0.6 + ring * 0.8, 1 - ring * 0.7);
    }
  };
  tick(0);
  return { root, tick, spin: 0.3, view: { distance: 7.6, elevation: 36, lookY: 0.6 } };
}

function noodles(): Prop {
  const root = new THREE.Group();
  root.add(bowl(1.3, 0.9, clay(C.rose, 0.35)));
  root.add(at(mound(1.08, 0.3, matte("#e9c98a"), 6), 0, 0.72, 0));
  const random = rng(52);
  const strand = clay("#f3d9a0", 0.6);
  for (let count = 0; count < 46; count += 1) {
    const start = random() * TAU;
    const points: Array<readonly [number, number, number]> = [];
    let angle = start;
    let reach = 0.2 + random() * 0.7;
    for (let step = 0; step < 6; step += 1) {
      points.push([
        Math.cos(angle) * reach,
        0.82 + (1 - reach) * 0.32 + random() * 0.1,
        Math.sin(angle) * reach,
      ]);
      angle += 0.5 + random() * 0.6;
      reach = Math.min(0.98, Math.max(0.1, reach + (random() - 0.5) * 0.4));
    }
    root.add(
      mesh(
        sweep(points, () => 0.022, 30, 6),
        strand,
      ),
    );
  }
  for (let bit = 0; bit < 10; bit += 1) {
    const angle = random() * TAU;
    const reach = random() * 0.8;
    const garnish = mesh(sphere(0.06, 8), bit % 2 === 0 ? glossy("#6cba3c") : clay(C.orange, 0.5));
    root.add(
      at(garnish, Math.cos(angle) * reach, 1.08 + (1 - reach) * 0.2, Math.sin(angle) * reach),
    );
  }
  const fork = new THREE.Group();
  fork.add(at(mesh(new THREE.CapsuleGeometry(0.04, 1.4, 6, 10), metal()), 0, 0.9, 0));
  for (const tine of [-0.09, 0, 0.09]) {
    fork.add(at(mesh(new THREE.CapsuleGeometry(0.018, 0.34, 4, 6), metal()), tine, 0.02, 0));
  }
  fork.rotation.z = 0.5;
  root.add(at(fork, 0.25, 1.25, 0));
  const tick = (time: number) => {
    fork.rotation.y = time * 2.2;
  };
  return { root, tick, sway: 0.2, view: { distance: 8.4, elevation: 30, lookY: 0.95 } };
}

function pulao(): Prop {
  const root = new THREE.Group();
  root.add(plate(1.6));
  root.add(at(mound(1.0, 0.62, matte("#f3e8c4"), 9), 0, 0.07, 0));
  const random = rng(61);
  const grains = ["#fbf4dc", "#f6e2a2", "#fff8e8"];
  const riceGrains = scatter(
    new THREE.CapsuleGeometry(0.02, 0.1, 3, 6),
    matte("#ffffff"),
    300,
    (_, dummy, color) => {
      const angle = random() * TAU;
      const tilt = random() * 1.45;
      dummy.position.set(
        Math.cos(angle) * Math.sin(tilt),
        0.08 + Math.cos(tilt) * 0.62,
        Math.sin(angle) * Math.sin(tilt),
      );
      dummy.rotation.set(random() * 3, random() * 3, random() * 3);
      color.set(grains[Math.floor(random() * grains.length)] ?? "#ffffff");
    },
  );
  riceGrains.userData.inkOutline = false;
  root.add(riceGrains);
  const bits = ["#6cba3c", C.orange, "#6cba3c", "#c9512a", C.yellow];
  root.add(
    scatter(
      new THREE.BoxGeometry(0.09, 0.09, 0.09),
      clay("#ffffff", 0.5),
      44,
      (index, dummy, color) => {
        const angle = random() * TAU;
        const tilt = random() * 1.35;
        dummy.position.set(
          Math.cos(angle) * Math.sin(tilt) * 1.0,
          0.1 + Math.cos(tilt) * 0.64,
          Math.sin(angle) * Math.sin(tilt) * 1.0,
        );
        dummy.rotation.set(random() * 3, random() * 3, random() * 3);
        color.set(bits[index % bits.length] ?? "#ffffff");
      },
    ),
  );
  const leaf = at(mesh(sphere(0.2, 10), clay(C.leaf, 0.7)), 0.05, 0.74, 0);
  leaf.scale.set(1.6, 0.12, 0.7);
  root.add(leaf);
  const rising = steam(6, 1.2, 1.3);
  root.add(at(rising.group, 0, 0.8, 0));
  return { root, tick: rising.tick, spin: 0.3, view: { distance: 8, elevation: 32, lookY: 0.4 } };
}

/** A cutting-chai glass: fluted, three-quarters full of milky tea with a skin of foam. */
function chaiGlass(
  glass: THREE.Material,
  rim: THREE.Material,
  tea: THREE.Material,
  foam: THREE.Material,
) {
  const group = new THREE.Group();
  const height = 0.82;
  const wall = flute(
    lathe(
      [
        [0.2, 0.06],
        [0.29, height],
      ],
      36,
    ),
    12,
    0.04,
  );
  group.add(new THREE.Mesh(wall, glass));
  group.add(
    mesh(
      lathe(
        [
          [0, 0],
          [0.2, 0],
          [0.215, 0.03],
          [0.205, 0.08],
          [0, 0.08],
        ],
        32,
      ),
      rim,
    ),
  );
  const lip = mesh(new THREE.TorusGeometry(0.29, 0.018, 6, 36), rim);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = height;
  group.add(lip);
  const fill = height * 0.74;
  group.add(
    mesh(
      flute(
        lathe(
          [
            [0, 0.08],
            [0.195, 0.08],
            [0.2 + (0.27 - 0.2) * (fill / height), fill],
            [0, fill],
          ],
          36,
        ),
        12,
        0.035,
      ),
      tea,
    ),
  );
  const skin = mesh(sphere(0.25, 24), foam);
  skin.scale.set(1, 0.08, 1);
  skin.position.y = fill;
  skin.castShadow = false;
  group.add(skin);
  return group;
}

function chai(): Prop {
  const root = new THREE.Group();
  const glass = new THREE.MeshPhysicalMaterial({
    color: "#ffffff",
    roughness: 0.05,
    transparent: true,
    opacity: 0.32,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const rim = clay("#eef6f6", 0.2);
  const tea = clay("#c0773a", 0.4);
  const foam = clay("#e9c697", 0.5);
  const wire = metal();
  const carrier = new THREE.Group();
  const count = 6;
  const reach = 0.68;
  for (let index = 0; index < count; index += 1) {
    const angle = (index / count) * TAU + 0.3;
    const x = Math.cos(angle) * reach;
    const z = Math.sin(angle) * reach;
    carrier.add(at(chaiGlass(glass, rim, tea, foam), x, 0.03, z));
    const hoop = mesh(new THREE.TorusGeometry(0.285, 0.02, 6, 32), wire);
    hoop.rotation.x = Math.PI / 2;
    carrier.add(at(hoop, x, 0.52, z));
    const spoke = mesh(new THREE.CylinderGeometry(0.018, 0.018, reach - 0.28, 6), wire);
    spoke.rotation.set(0, -angle, Math.PI / 2);
    carrier.add(
      at(
        spoke,
        Math.cos(angle) * (reach - 0.28) * 0.5,
        0.52,
        Math.sin(angle) * (reach - 0.28) * 0.5,
      ),
    );
  }
  const base = mesh(new THREE.TorusGeometry(reach, 0.024, 6, 64), wire);
  base.rotation.x = Math.PI / 2;
  carrier.add(at(base, 0, 0.03, 0));
  carrier.add(at(mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.55, 8), wire), 0, 0.8, 0));
  const grip = mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 28), wire);
  carrier.add(at(grip, 0, 1.75, 0));
  root.add(carrier);
  const wisps: Array<(time: number) => void> = [];
  for (const index of [0, 2, 4]) {
    const angle = (index / count) * TAU + 0.3;
    const rising = steam(3, 0.18, 0.74);
    // Each plume leans out from its glass, away from the central handle.
    rising.group.rotation.z = -Math.cos(angle) * 0.18;
    rising.group.rotation.x = Math.sin(angle) * 0.18;
    carrier.add(at(rising.group, Math.cos(angle) * reach, 0.85, Math.sin(angle) * reach));
    wisps.push(rising.tick);
  }
  const tick = (time: number) => {
    // Set down with a rattle that settles.
    const settle = Math.max(0, time - 0.3);
    carrier.rotation.z = Math.sin(settle * 7) * 0.07 * Math.exp(-settle * 1.6);
    carrier.rotation.x = Math.cos(settle * 6) * 0.05 * Math.exp(-settle * 1.6);
    for (const run of wisps) run(time);
  };
  tick(0);
  return { root, tick, spin: 0.3, view: { distance: 8.6, elevation: 26, lookY: 0.7 } };
}

/* ---------- the year as a board of beads, three weeks to a row ---------- */
const BEAD_PALETTES = {
  ink: { dim: "#37323d", ink: "#f5f2ec", rose: C.rose, yellow: C.yellow },
  paper: { dim: "#d6d0c4", ink: C.ink, rose: C.rose, yellow: C.yellow },
  rose: { dim: "#d21f83", ink: C.ink, rose: "#fff6fb", yellow: C.yellow },
  yellow: { dim: "#e3aa00", ink: C.ink, rose: C.rose, yellow: "#fffdf2" },
} satisfies { [Tone in Backdrop]: { dim: string; ink: string; rose: string; yellow: string } };

const COLUMNS = 21;
const PITCH = 0.33;

function year(options: PropOptions): Prop {
  const root = new THREE.Group();
  const days = options.days ?? [];
  const palette = BEAD_PALETTES[options.backdrop ?? "ink"];
  const rows = Math.ceil(days.length / COLUMNS);
  const spot = (index: number) => ({
    x: ((index % COLUMNS) - (COLUMNS - 1) / 2) * PITCH,
    z: (Math.floor(index / COLUMNS) - (rows - 1) / 2) * PITCH,
  });

  const quiet: number[] = [];
  const lit: Array<{ index: number; color: string; size: number }> = [];
  days.forEach((tone, index) => {
    if (tone === "none") return;
    if (tone === "dim" || tone === "gap") quiet.push(index);
    else if (tone === "ink") lit.push({ index, color: palette.ink, size: 0.105 });
    else if (tone === "rose") lit.push({ index, color: palette.rose, size: 0.115 });
    else if (tone === "yellow") lit.push({ index, color: palette.yellow, size: 0.115 });
    else if (tone === "roseBig") lit.push({ index, color: palette.rose, size: 0.17 });
    else lit.push({ index, color: palette.yellow, size: 0.17 });
  });

  root.add(
    scatter(sphere(0.07, 10), matte(palette.dim), quiet.length, (order, dummy) => {
      const { x, z } = spot(quiet[order] ?? 0);
      dummy.position.set(x, 0.035, z);
      dummy.scale.y = days[quiet[order] ?? 0] === "gap" ? 0.25 : 0.5;
    }),
  );

  const beads = new THREE.InstancedMesh(
    sphere(1, 18),
    clay("#ffffff", 0.3),
    Math.max(1, lit.length),
  );
  beads.castShadow = true;
  beads.receiveShadow = true;
  const tint = new THREE.Color();
  lit.forEach((bead, order) => beads.setColorAt(order, tint.set(bead.color)));
  beads.count = lit.length;
  root.add(beads);

  const dummy = new THREE.Object3D();
  const tick = (time: number) => {
    lit.forEach((bead, order) => {
      const { x, z } = spot(bead.index);
      const delay = 0.35 + (bead.index % COLUMNS) * 0.012 + Math.floor(bead.index / COLUMNS) * 0.05;
      const popped = Math.min(1, Math.max(0, (time - delay) / 0.45));
      const spring = popped === 1 ? 1 : 1 + 0.5 * Math.sin(popped * Math.PI) - (1 - popped);
      const size = bead.size * Math.max(0.001, spring);
      const wave = bead.size > 0.15 ? Math.sin(time * 2 + bead.index * 0.4) * 0.025 : 0;
      dummy.position.set(x, size + wave, z);
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      beads.setMatrixAt(order, dummy.matrix);
    });
    beads.instanceMatrix.needsUpdate = true;
  };
  return { root, tick, sway: 0.1, view: { distance: 15.8, elevation: 56, lookY: 0 } };
}

const BUILDERS = {
  thali,
  stack,
  curd,
  dal,
  protein,
  fruit,
  chapathi,
  dosa,
  veg,
  biryani,
  cone,
  dessert,
  cookie,
  mugs,
  fish,
  feast,
  year,
  plain,
  rainbow,
  cloche,
  globe,
  timetable,
  jamun,
  noodles,
  pulao,
  chai,
} satisfies { [Name in PropName]: (options: PropOptions) => Prop };

export function buildProp(name: PropName, options: PropOptions = {}): Prop {
  return BUILDERS[name](options);
}
