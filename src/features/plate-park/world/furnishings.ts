import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Solids } from "./scenery";
import { benches } from "./furniture-sites";

export function addFurnishings(root: THREE.Group) {
  const solids = new Solids();
  // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- Three.js extrusion profile.
  const bracket = new THREE.Shape();
  bracket.moveTo(-0.43, 0.5);
  bracket.lineTo(0.43, 0.5);
  bracket.lineTo(0.46, 0.09);
  bracket.lineTo(0.32, 0.09);
  bracket.quadraticCurveTo(0.27, 0.34, 0, 0.34);
  bracket.quadraticCurveTo(-0.27, 0.34, -0.32, 0.09);
  bracket.lineTo(-0.46, 0.09);
  bracket.closePath();
  for (const { x, z, floor, angle } of benches) {
    const place = (
      color: string,
      geo: THREE.BufferGeometry,
      along: number,
      up: number,
      across: number,
    ) => solids.add(color, geo.translate(along, up, across).rotateY(angle).translate(x, floor, z));
    for (const leg of [-1.94, 1.94]) {
      const casting = new THREE.ExtrudeGeometry(bracket, {
        depth: 0.15,
        bevelEnabled: true,
        bevelSegments: 1,
        bevelSize: 0.018,
        bevelThickness: 0.018,
        curveSegments: 5,
      })
        .translate(0, 0, -0.075)
        .rotateY(Math.PI / 2);
      place("#456165", casting, leg, 0, 0);
      for (const side of [-1, 1]) {
        place(
          "#455455",
          new RoundedBoxGeometry(0.39, 0.11, 0.25, 1, 0.028),
          leg,
          0.051,
          side * 0.382,
        );
        place(
          "#8f8980",
          new THREE.CylinderGeometry(0.039, 0.045, 0.038, 6),
          leg + 0.135,
          0.12,
          side * 0.382,
        );
      }
    }
    place("#4d6564", new THREE.BoxGeometry(4.06, 0.11, 0.12), 0, 0.37, 0);
    for (let slat = 0; slat < 4; slat++) {
      const across = (slat - 1.5) * 0.23;
      place(
        slat % 2 ? "#bd824c" : "#cb955b",
        new RoundedBoxGeometry(5.2, 0.18, 0.209, 1, 0.026),
        0,
        0.567,
        across,
      );
      for (const leg of [-1.94, 1.94]) {
        place("#73614e", new THREE.CylinderGeometry(0.035, 0.035, 0.011, 8), leg, 0.659, across);
      }
    }
    place("#918e86", new RoundedBoxGeometry(5.15, 0.06, 0.035, 1, 0.009), 0, 0.529, 0.445);
  }
  solids.finish(root);
}
