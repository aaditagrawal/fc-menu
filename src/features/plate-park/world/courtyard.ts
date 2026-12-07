import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { paintTexture, seeded } from "../look/paint";
import { CAFE } from "./features";
import { courtyardGarden } from "./courtyard-garden";
import type { Solids } from "./scenery";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const WOOD = "#61403a";
const RAFTER = "#855039";
const LIME = "#f0d4a1";
const SHADOW = "#493d3e";

function clayTiles() {
  const map = paintTexture(256, 256, (g) => {
    const random = seeded(413);
    g.fillStyle = "#713d38";
    g.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 6; row++) {
      const y = (row * 256) / 6;
      for (let col = 0; col < 8; col++) {
        const x = col * 32;
        g.fillStyle = ["#a9513b", "#b45e43", "#c06849", "#ad553d"][Math.floor(random() * 4)];
        g.fillRect(x + 1, y, 30, 40);
        g.fillStyle = "#cf7956";
        g.fillRect(x + 3, y, 3.5, 39);
        g.fillStyle = "#8e4537";
        g.fillRect(x + 9, y + 3, 2, 36);
        g.fillRect(x + 27, y + 1, 2.5, 38);
        g.fillStyle = "#cd7750";
        g.fillRect(x + 2, y + 38, 27, 2);
      }
    }
  });
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

function lateriteTexture() {
  const map = paintTexture(384, 192, (g) => {
    const random = seeded(641);
    g.fillStyle = "#a06f58";
    g.fillRect(0, 0, 384, 192);
    const courses = ["#b27355", "#be8162", "#bf8865", "#b87b60", "#a96f58"];
    for (let row = 0; row < 6; row++) {
      for (let col = -1; col < 6; col++) {
        const x = col * 64 + (row % 2) * 32,
          y = row * 32;
        g.fillStyle = courses[Math.floor(random() * courses.length)];
        g.fillRect(x + 1, y + 1, 62, 30);
        for (let p = 0; p < 110; p++) {
          g.fillStyle = p % 3 ? "rgba(94,52,43,.13)" : "rgba(243,202,158,.24)";
          g.fillRect(x + random() * 64, y + random() * 32, random() * 5 + 1, 1 + random() * 3);
        }
      }
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

// The deep galleries, timber brackets and tiled wings draw on the houses
// preserved at Hasta Shilpa in Manipal. Leave their central court open to sky.
export function addCourtyard(root: THREE.Group, solids: Solids, wind: { value: number }) {
  const garden = courtyardGarden(root, solids, wind);
  const walls: THREE.BufferGeometry[] = [];
  const roofs: THREE.BufferGeometry[] = [];
  function wing(
    x: number,
    z: number,
    w: number,
    d: number,
    floor: number,
    eave: number,
    angle: number,
    gallery = false,
    gableOffset?: number,
  ) {
    const pose = new THREE.Matrix4().makeRotationY(angle).setPosition(x, 0, z);
    const box = (
      color: string,
      px: number,
      y: number,
      pz: number,
      width: number,
      h: number,
      depth: number,
      lean = 0,
    ) =>
      solids.add(
        color,
        new THREE.BoxGeometry(width, h, depth)
          .rotateX(lean)
          .translate(px, y, pz)
          .applyMatrix4(pose),
      );
    const point = (across: number, up: number, along: number) =>
      new THREE.Vector3(across, up, along).applyMatrix4(pose);
    const beam = (color: string, a: number[], b: number[], size: number, depth = size) =>
      solids.beam(color, point(a[0], a[1], a[2]), point(b[0], b[1], b[2]), size, depth);
    const roof = (y: number, width: number, depth: number, rise: number, ridge: number) => {
      const left = -width / 2,
        right = width / 2,
        near = depth / 2,
        far = -near;
      const high = y + rise;
      const points = [
        new THREE.Vector3(left, y, near),
        new THREE.Vector3(right, y, near),
        new THREE.Vector3(right, y, far),
        new THREE.Vector3(left, y, far),
        new THREE.Vector3(-ridge / 2, high, 0),
        new THREE.Vector3(ridge / 2, high, 0),
      ];
      const coords: number[] = [],
        uv: number[] = [],
        colors: number[] = [];
      const face = (corners: readonly number[], alongX: boolean, shade: number) => {
        for (const n of corners) {
          const p = points[n];
          coords.push(p.x, p.y, p.z);
          uv.push(
            (alongX ? p.x : p.z) / 3.9,
            (((p.y - y) / rise) * Math.hypot(rise, depth / 2)) / 3.8,
          );
          colors.push(shade, shade * 0.96, shade * 0.93);
        }
      };
      face([0, 1, 5, 0, 5, 4], true, 0.9);
      face([2, 3, 4, 2, 4, 5], true, 1);
      face([3, 0, 4], false, 0.72);
      face([1, 2, 5], false, 0.98);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(coords, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
      roofs.push(geo.applyMatrix4(pose));
      const world = points.map((p) => p.applyMatrix4(pose));
      for (const [a, b] of [
        [0, 4],
        [1, 5],
        [2, 5],
        [3, 4],
        [4, 5],
      ])
        solids.beam("#cb7550", world[a], world[b], 0.24, 0.35);
      box("#986e4f", 0, y - 0.12, 0, width - 0.2, 0.13, depth - 0.2);
      for (const sign of [-1, 1]) {
        box(WOOD, 0, y - 0.16, sign * near, width, 0.41, 0.32);
        box(WOOD, sign * right, y - 0.16, 0, 0.3, 0.41, depth);
      }
    };
    const veranda = gallery ? 2.6 : 1.8;
    const front = d / 2,
      wall = front - veranda;
    const masonrySurface = (masonry: THREE.BufferGeometry, exposure = 1) => {
      const pos = masonry.attributes.position,
        norm = masonry.attributes.normal,
        uv = masonry.attributes.uv;
      const warmth: number[] = [];
      for (let i = 0; i < pos.count; i++) {
        uv.setXY(
          i,
          (Math.abs(norm.getX(i)) > 0.5 ? pos.getZ(i) : pos.getX(i)) / 6,
          pos.getY(i) / 3,
        );
        const shade =
          exposure * (Math.abs(norm.getX(i)) > 0.5 ? 0.72 : norm.getZ(i) < 0 ? 0.95 : 0.8);
        warmth.push(shade, shade * 0.94, shade * 0.89);
      }
      masonry.setAttribute("color", new THREE.Float32BufferAttribute(warmth, 3));
      walls.push(masonry.applyMatrix4(pose));
    };
    const stonework = (
      width: number,
      height: number,
      depth: number,
      y: number,
      along: number,
      exposure = 1,
    ) =>
      masonrySurface(
        new THREE.BoxGeometry(width, height, depth).translate(0, y, along).toNonIndexed(),
        exposure,
      );
    const canteen = x === CAFE.x && z === CAFE.z;
    const setback = canteen ? 2.45 : 0;
    stonework(w, floor + 10, d - setback, (floor - 10) / 2, -setback / 2, canteen ? 0.27 : 1);
    if (canteen) {
      // The east serving hatch projects past the veranda. Its own footing reaches the sand.
      masonrySurface(
        new THREE.BoxGeometry(1.7, floor + 10, 7.1)
          .translate(w / 2 + 0.2, (floor - 10) / 2, -1.2)
          .toNonIndexed(),
      );
      box("#e4bc8d", w / 2 + 0.2, floor - 0.17, -1.2, 1.84, 0.35, 7.22);
      const bays = 6,
        step = w / bays,
        r = step * 0.4;
      // The first arches rise out of the Spoons bowl. The final ones meet the east lip.
      // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- Three.js extrusion profile.
      const arcade = new THREE.Shape();
      arcade.moveTo(-w / 2, floor);
      arcade.lineTo(-w / 2, -8);
      for (let bay = 0; bay < bays; bay++) {
        const mid = -w / 2 + step * (bay + 0.5),
          spring = floor - 0.7 - r;
        arcade.lineTo(mid - r, -8);
        arcade.lineTo(mid - r, spring);
        arcade.absarc(mid, spring, r, Math.PI, 0, true);
        arcade.lineTo(mid + r, -8);
      }
      arcade.lineTo(w / 2, -8);
      arcade.lineTo(w / 2, floor);
      arcade.closePath();
      masonrySurface(
        new THREE.ExtrudeGeometry(arcade, {
          depth: 0.63,
          bevelEnabled: true,
          bevelSegments: 1,
          bevelThickness: 0.045,
          bevelSize: 0.045,
          curveSegments: 9,
        }).translate(0, 0, front - 0.63),
      );
    }
    box("#a87961", 0, floor - 0.45, 0, w + 0.18, 0.23, d + 0.18);
    box("#e4bc8d", 0, floor - 0.17, 0, w + 0.42, 0.35, d + 0.42);
    const wallH = eave - floor;
    stonework(w - 0.85, wallH, d - veranda - 0.65, floor + wallH / 2, -veranda / 2);
    box(LIME, 0, eave - 0.94, -veranda * 0.5, w - 0.73, 1.85, d - veranda - 0.53);
    const bayCount = Math.max(3, Math.round(w / (gallery ? 4.6 : 6.4)));
    const spacing = (w - 1.4) / bayCount;
    for (let i = 0; i <= bayCount; i++) {
      const px = -(w - 1.4) / 2 + i * spacing;
      box(WOOD, px, (floor + eave) / 2, front - 0.2, 0.39, wallH, 0.43);
      box("#a98467", px, floor + 0.15, front - 0.2, 0.68, 0.3, 0.68);
      box("#be926e", px, floor + 0.36, front - 0.2, 0.52, 0.12, 0.52);
      box(RAFTER, px, eave - 0.43, front - 0.03, 0.8, 0.38, 0.78);
      box(RAFTER, px, eave - 0.51, front + 0.41, 0.19, 1.85, 0.26, 0.7);
      if (i === bayCount) continue;
      const mid = px + spacing / 2;
      box(SHADOW, mid, floor + wallH * 0.44, wall - 0.23, spacing * 0.73, wallH * 0.66, 0.27);
      box("#af754a", mid, floor + wallH * 0.15, wall - 0.04, spacing * 0.81, 0.25, 0.36);
      box(WOOD, mid, floor + wallH * 0.44, wall - 0.06, 0.14, wallH * 0.66, 0.19);
      if (gallery) {
        box("#987459", mid, floor + wallH * 0.6, wall - 0.07, spacing * 0.74, 0.11, 0.18);
        const crossBeam = eave - 0.64;
        for (const side of [-1, 1]) {
          const post = mid + side * (spacing / 2 - 0.16);
          beam(
            RAFTER,
            [post, crossBeam - 0.47, front - 0.18],
            [post - side * 0.52, crossBeam + 0.1, front - 0.18],
            0.15,
            0.25,
          );
        }
      }
      if (gallery && (i % 3 === 0 || (canteen && i === 2))) {
        // Rolled split-bamboo blinds cast narrow bands of shade over selected bays.
        const blind = spacing * 0.76,
          drop = wallH * (i % 2 ? 0.32 : 0.27);
        const stripes = 7,
          zBlind = front - 0.53;
        for (let reed = 0; reed < stripes; reed++)
          box(
            reed % 2 ? "#b89363" : "#c5a476",
            mid,
            eave - 0.49 - (reed * drop) / stripes,
            zBlind,
            blind,
            (drop / stripes) * 0.81,
            0.085,
          );
        for (const side of [-1, 1]) {
          box(
            WOOD,
            mid + side * blind * 0.31,
            eave - 0.44 - drop / 2,
            zBlind + 0.07,
            0.045,
            drop,
            0.06,
          );
        }
        box("#855b42", mid, eave - 0.47 - drop, zBlind, blind + 0.09, 0.14, 0.16);
      }
      if (canteen && (i === 1 || i === 4)) {
        const xx = x + mid,
          zz = z + front - 0.89;
        solids.add(
          "#588e87",
          new RoundedBoxGeometry(spacing - 0.4, 0.9, 0.94, 1, 0.065).translate(
            xx,
            floor + 0.45,
            zz,
          ),
        );
        solids.add(
          "#d3ccc1",
          new RoundedBoxGeometry(spacing - 0.22, 0.13, 1.12, 1, 0.045).translate(
            xx,
            floor + 0.975,
            zz,
          ),
        );
        const y = floor + 1.04;
        // The spun coffee urn has a belly, neck, flared mouth and a domed lid.
        const urn = [
          [0.28, 0],
          [0.3, 0.1],
          [0.21, 0.17],
          [0.2, 0.3],
          [0.37, 0.41],
          [0.45, 0.68],
          [0.39, 0.9],
          [0.28, 1.0],
          [0.34, 1.04],
          [0.34, 1.09],
          [0.27, 1.14],
          [0.13, 1.22],
          [0.055, 1.23],
          [0.06, 1.31],
          [0, 1.32],
        ];
        solids.add(
          "#d1a46a",
          new THREE.LatheGeometry(
            urn.map(([r, h]) => new THREE.Vector2(r, h)),
            20,
          ).translate(xx - 0.55, y, zz),
        );
        for (let saucer = 0; saucer < 4; saucer++) {
          solids.add(
            saucer % 2 ? "#e9e0cd" : "#a7bdbc",
            new THREE.CylinderGeometry(0.3, 0.25, 0.065, 16).translate(
              xx + 0.48,
              y + 0.034 + saucer * 0.076,
              zz + 0.13,
            ),
          );
        }
        solids.add(
          "#c6d4c7",
          new THREE.CylinderGeometry(0.16, 0.105, 0.29, 12).translate(
            xx + 0.48,
            y + 0.46,
            zz + 0.13,
          ),
        );
      }
      if (gallery && i % 3 !== 1) {
        box(WOOD, mid, floor + 1.12, front - 0.2, spacing, 0.22, 0.39);
        for (let k = 1; k <= 4; k++)
          box("#975e43", px + (spacing * k) / 5, floor + 0.6, front - 0.2, 0.14, 1, 0.21);
      }
    }
    roof(eave, w + 2.5, d + 2.6, d * 0.35, w - d * 0.65);
    if (gallery) {
      // Upper timber storey behind the continuous verandah eave.
      const upperD = d * 0.6,
        upperW = w * 0.7,
        sill = eave + 1.65;
      box(LIME, 0, sill + 0.9, 0, upperW, 4.1, upperD);
      const n = Math.floor(upperW / 3.5);
      for (let j = 0; j < n; j++) {
        const xx = ((j - (n - 1) / 2) * upperW) / n;
        for (const sign of [-1, 1]) {
          box(WOOD, xx, sill + 1.3, sign * (upperD / 2 + 0.1), 2.2, 1.64, 0.27);
          for (let slat = 0; slat < 4; slat++)
            box(
              "#ae8059",
              xx,
              sill + 0.7 + slat * 0.36,
              sign * (upperD / 2 + 0.25),
              1.86,
              0.11,
              0.13,
            );
        }
      }
      // Paired shutters on the upper gable end face the nearest plate.
      for (const side of [-1, 1]) {
        const end = upperW * 0.5 * side;
        for (const zz of [-upperD * 0.2, upperD * 0.2]) {
          box(WOOD, end + side * 0.045, sill + 1.37, zz, 0.15, 1.56, upperD * 0.3);
          for (let slat = 0; slat < 4; slat++)
            box(
              "#b4865b",
              end + side * 0.15,
              sill + 0.82 + slat * 0.34,
              zz,
              0.09,
              0.13,
              upperD * 0.25,
            );
        }
      }
      roof(sill + 3.05, upperW + 2.1, upperD + 1.95, upperD * 0.48, upperW - upperD * 0.62);
      if (gableOffset !== undefined) {
        const cx = gableOffset,
          half = Math.min(5.3, w * 0.16),
          base = eave + 0.24,
          zOut = front + 1.8,
          crown = base + half * 0.84;
        const local: number[] = [],
          tex: number[] = [],
          tint: number[] = [];
        // Two tiled planes cut a cross gable into the hip; its timber fan faces the arrival path.
        for (const sign of [-1, 1]) {
          for (const [u, v] of [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 0],
            [1, 1],
            [0, 1],
          ]) {
            local.push(cx + sign * half * u, crown + (base - crown) * u, zOut - v * (front + 3));
            tex.push((zOut - v * (front + 3)) / 3.9, ((1 - u) * half) / 3.5);
            const shade = sign < 0 ? 0.75 : 0.95;
            tint.push(shade, shade * 0.96, shade * 0.93);
          }
        }
        const tile = new THREE.BufferGeometry();
        tile.setAttribute("position", new THREE.Float32BufferAttribute(local, 3));
        tile.setAttribute("uv", new THREE.Float32BufferAttribute(tex, 2));
        tile.setAttribute("color", new THREE.Float32BufferAttribute(tint, 3));
        roofs.push(tile.applyMatrix4(pose));
        // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- Three.js extrusion profile.
        const panel = new THREE.Shape();
        panel.moveTo(-half, 0);
        panel.lineTo(0, crown - base);
        panel.lineTo(half, 0);
        const face = new THREE.ExtrudeGeometry(panel, { depth: 0.2, bevelEnabled: false })
          .translate(cx, base, zOut - 0.54)
          .applyMatrix4(pose);
        solids.add("#efcc98", face);
        box(WOOD, cx, base + 0.13, zOut - 0.12, half * 2, 0.31, 0.4);
        for (const sign of [-1, 1]) {
          beam(WOOD, [cx + sign * half, base, zOut], [cx, crown, zOut], 0.26, 0.37);
          beam(
            "#dc9a68",
            [cx + sign * half, base + 0.14, zOut + 0.04],
            [cx, crown + 0.14, zOut + 0.04],
            0.12,
            0.4,
          );
          beam(
            RAFTER,
            [cx + sign * half * 0.85, eave - 1.45, front - 0.22],
            [cx + sign * half * 0.85, base, zOut - 0.3],
            0.2,
          );
        }
        for (let rib = -3; rib <= 3; rib++) {
          const t = rib / 4;
          beam(
            "#795644",
            [cx, base + 0.03, zOut - 0.2],
            [cx + t * half, crown - Math.abs(t) * (crown - base) - 0.13, zOut - 0.2],
            0.15,
            0.2,
          );
        }
      }
    }
  }

  // The shop spans the Spoons well and its east rim (crest 1.60). The raised porch
  // and continuous retaining wall carry the timber posts above both surfaces.
  const servingFloor = 1.76;
  const shopWidth = CAFE.width - 4.8,
    shopDepth = CAFE.depth - 1.8;
  wing(CAFE.x, CAFE.z, shopWidth, shopDepth, servingFloor, 5.3, 0, true, -4.0);
  const gardenFront = CAFE.z + shopDepth / 2 + 1.33;
  garden.drape(CAFE.x + 7.1, 5.62, gardenFront, 0, 7.6, 4.55, 314);
  garden.drape(CAFE.x - 13.9, 5.54, gardenFront, 0, 4.2, 4.42, 1022);
  garden.drape(CAFE.x + 8.1, 9.89, CAFE.z + shopDepth * 0.3 + 1, 0, 4.4, 3.13, 493);
  garden.drape(CAFE.x + shopWidth / 2 + 1.2, 5.54, CAFE.z - 2.6, Math.PI / 2, 4, 2.9, 720);
  const hatch = CAFE.x + shopWidth / 2 - 0.37;
  const counter = hatch + 0.59,
    cz = CAFE.z - 1.2;
  solids.box(WOOD, hatch, servingFloor + 1.7, cz, 0.29, 2.63, 6.22);
  solids.box("#574841", hatch + 0.16, servingFloor + 1.7, cz, 0.11, 2.32, 5.82);
  solids.box("#b78050", hatch + 0.22, servingFloor + 2.45, cz, 0.39, 0.11, 5.78);
  for (let jar = 0; jar < 7; jar++) {
    const z = cz + (jar - 3) * 0.68,
      h = jar % 3 ? 0.3 : 0.39;
    solids.add(
      jar % 3 === 0 ? "#d6ab65" : jar % 3 === 1 ? "#a14d3d" : "#a6a76b",
      new THREE.CylinderGeometry(0.14, 0.15, h, 10).translate(
        hatch + 0.21,
        servingFloor + 2.51 + h / 2,
        z,
      ),
    );
    solids.add(
      "#c4b39a",
      new THREE.CylinderGeometry(0.15, 0.15, 0.05, 10).translate(
        hatch + 0.21,
        servingFloor + 2.51 + h,
        z,
      ),
    );
  }
  solids.add(
    "#e8cb9c",
    new RoundedBoxGeometry(1.47, 1.11, 6.52, 1, 0.075).translate(counter, servingFloor + 0.55, cz),
  );
  solids.box("#408d88", counter + 0.72, servingFloor + 0.68, cz, 0.06, 0.49, 6.31);
  for (let i = -4; i <= 4; i++)
    solids.add(
      "#efcc97",
      new THREE.BoxGeometry(0.06, 0.22, 0.22)
        .rotateX(Math.PI / 4)
        .translate(counter + 0.765, servingFloor + 0.68, cz + i * 0.65),
    );
  solids.add(
    "#bdc8c4",
    new RoundedBoxGeometry(1.68, 0.16, 6.75, 2, 0.07).translate(counter, servingFloor + 1.17, cz),
  );
  for (const offset of [-1.95, 0, 1.96]) {
    const r = offset === 0 ? 0.7 : 0.57;
    const y = servingFloor + 1.25;
    solids.add(
      "#a0b0ad",
      new THREE.CylinderGeometry(r, r * 0.84, 0.73, 16).translate(counter, y + 0.36, cz + offset),
    );
    solids.add(
      "#d8d9bd",
      new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)
        .scale(1, 0.36, 1)
        .translate(counter, y + 0.73, cz + offset),
    );
    solids.add(
      "#554b47",
      new THREE.CylinderGeometry(0.12, 0.13, 0.14, 8).translate(
        counter,
        y + 0.87 + r * 0.27,
        cz + offset,
      ),
    );
  }

  // Striped cotton sunshade over the east serving hatch. Narrow ochre pinstripes separate the dyes.
  const awningWidth = 8.05,
    strips = 11,
    inside = hatch + 0.02,
    out = hatch + 2.16;
  const backY = 5.15,
    frontY = 4.42;
  for (let i = 0; i < strips; i++) {
    const dz = awningWidth / strips,
      z = cz + (i - (strips - 1) / 2) * dz;
    const color = i % 2 ? "#f9daa4" : "#3a9791";
    const surface = new THREE.BoxGeometry(
      Math.hypot(out - inside, backY - frontY),
      0.12,
      dz + 0.009,
    )
      .rotateZ(-Math.atan2(backY - frontY, out - inside))
      .translate((out + inside) / 2, (backY + frontY) / 2, z);
    solids.add(color, surface);
    // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- Three.js extrusion profile.
    const hem = new THREE.Shape();
    hem.moveTo(-dz / 2, 0);
    hem.lineTo(-dz / 2, -0.35);
    hem.quadraticCurveTo(0, -0.72, dz / 2, -0.35);
    hem.lineTo(dz / 2, 0);
    solids.add(
      color,
      new THREE.ExtrudeGeometry(hem, { depth: 0.085, bevelEnabled: false, curveSegments: 5 })
        .rotateY(-Math.PI / 2)
        .translate(out, frontY + 0.07, z),
    );
    solids.add(
      "#d69558",
      new THREE.BoxGeometry(Math.hypot(out - inside, backY - frontY), 0.025, 0.055)
        .rotateZ(-Math.atan2(backY - frontY, out - inside))
        .translate((out + inside) / 2, (backY + frontY) / 2 + 0.067, z - dz / 2),
    );
  }
  for (const end of [-1, 1]) {
    const z = cz + end * (awningWidth / 2 - 0.12);
    solids.beam(
      WOOD,
      new THREE.Vector3(hatch + 0.05, 2.28, z),
      new THREE.Vector3(out - 0.2, frontY - 0.08, z),
      0.13,
    );
  }

  // A turned brass shade and an enamel shade hang above the veranda counter.
  for (const [offset, cord] of [
    [-3.8, 0.56],
    [4.7, 0.82],
  ]) {
    const xx = CAFE.x + offset,
      zz = CAFE.z + shopDepth * 0.5 - 1.06,
      yy = 5.15 - cord;
    solids.box("#664e44", xx, 5.15 - cord / 2, zz, 0.075, cord, 0.075);
    solids.add(
      "#6c9580",
      new THREE.LatheGeometry(
        [
          [0.07, 0.18],
          [0.12, 0.18],
          [0.14, 0.03],
          [0.37, -0.15],
          [0.47, -0.19],
          [0.47, -0.22],
        ].map(([x, y]) => new THREE.Vector2(x, y)),
        16,
      ).translate(xx, yy, zz),
    );
    solids.add("#ffe2a0", new THREE.SphereGeometry(0.17, 10, 6).translate(xx, yy - 0.22, zz));
  }

  // Long outer wings shelter a four-sided court on the red coastal bluff.
  const courtX = -69,
    courtZ = -138;
  wing(courtX, courtZ + 16, 55, 12, -0.1, 8.4, 0, true, 8.5);
  wing(courtX, courtZ - 16, 54, 11, -0.1, 7.8, Math.PI);
  for (const side of [-1, 1])
    wing(courtX + side * 22, courtZ, 22, 10, -0.1, 7.8, (side * Math.PI) / 2);
  wing(-143, -47, 65, 17, -1.3, 9.2, Math.PI / 2, true, -13);
  wing(-143, 26, 52, 18, -1.3, 7, Math.PI / 2);

  garden.drape(courtX - 11, 8.66, courtZ + 23.3, 0, 13, 5.9, 258);
  garden.drape(courtX + 19, 8.73, courtZ + 23.3, 0, 6.7, 5, 323);
  garden.drape(-133.25, 9.52, -25, Math.PI / 2, 14.6, 6, 473);
  garden.drape(-132.75, 7.23, 33, Math.PI / 2, 10.9, 5.5, 856);
  garden.finish();
  root.add(
    new THREE.Mesh(
      mergeGeometries(walls),
      new THREE.MeshBasicMaterial({
        map: lateriteTexture(),
        vertexColors: true,
      }),
    ),
  );
  walls.forEach((part) => part.dispose());
  const roofGeometry = mergeGeometries(roofs);
  roofs.forEach((part) => part.dispose());
  root.add(
    new THREE.Mesh(
      roofGeometry,
      new THREE.MeshBasicMaterial({ map: clayTiles(), vertexColors: true, side: THREE.DoubleSide }),
    ),
  );
}
