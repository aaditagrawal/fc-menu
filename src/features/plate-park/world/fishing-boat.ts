import * as THREE from "three";
import { coastalMesh } from "./coastal-mesh";

export function fishingBoat(hullColor: string, canopy: string) {
  const { add, finish } = coastalMesh();
  const box = (color: string, x: number, y: number, z: number, w: number, h: number, d: number) =>
    add(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);
  const spar = (from: THREE.Vector3, to: THREE.Vector3, radius: number, paint: string) => {
    const axis = to.clone().sub(from);
    const along = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      axis.clone().normalize(),
    );
    const centre = from.clone().lerp(to, 0.5);
    add(
      new THREE.CylinderGeometry(radius, radius, axis.length(), 6)
        .applyQuaternion(along)
        .translate(centre.x, centre.y, centre.z),
      paint,
    );
  };
  const ribs = [
    [-9.1, 1.22, 2.12],
    [-7.5, 2.05, 1.87],
    [-3.7, 2.52, 1.68],
    [2.9, 2.53, 1.7],
    [6.2, 2.1, 1.87],
    [8.8, 1.14, 2.27],
    [10.25, 0.12, 3.03],
  ];
  const hull = (level: number, i: number, side: number) => {
    const [x, beam, lip] = ribs[i];
    return new THREE.Vector3(
      x * (0.94 + level * 0.06),
      -0.91 + (lip + 0.91) * level,
      side * beam * (0.55 + level * 0.45),
    );
  };
  function planking(corners: THREE.Vector3[], color: string) {
    const coords = [0, 1, 2, 0, 2, 3].flatMap((n) => corners[n].toArray());
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(coords, 3));
    geo.computeVertexNormals();
    add(geo, color);
  }
  for (let i = 1; i < ribs.length; i++) {
    const levels = [0, 0.35, 0.7, 0.82, 1];
    for (const side of [-1, 1]) {
      for (let row = 0; row < 4; row++) {
        const a = levels[row],
          b = levels[row + 1];
        const corners = [
          hull(a, i - 1, side),
          hull(a, i, side),
          hull(b, i, side),
          hull(b, i - 1, side),
        ];
        planking(
          side === 1 ? corners : corners.toReversed(),
          ["#8a4947", hullColor, "#f6d7a1", hullColor][row],
        );
      }
    }
    planking([hull(1, i - 1, 1), hull(1, i, 1), hull(1, i, -1), hull(1, i - 1, -1)], "#bd966d");
  }
  planking([hull(0, 0, 1), hull(1, 0, 1), hull(1, 0, -1), hull(0, 0, -1)], hullColor);
  // The wheelhouse, working deck, net hauler and furled fishing net give the
  // launches their outline even when the hull sits below the beach horizon.
  box("#edcc90", 1.55, 2.78, 0, 3.6, 2.26, 3.74);
  for (const side of [-1, 1]) {
    box("#4b5960", 1.55, 3.14, side * 1.88, 2.93, 0.88, 0.09);
    box("#d4955b", 1.69, 3.14, side * 1.95, 0.15, 0.95, 0.09);
    for (const px of [-7, -3.7]) box("#925c43", px, 3.19, side * 1.76, 0.13, 2.58, 0.16);
    for (const px of [-5.8, -1.7, 3.9]) {
      add(new THREE.TorusGeometry(0.48, 0.14, 6, 12).translate(px, 1.5, side * 2.5), "#45404a");
    }
  }
  box("#495862", 3.36, 3.13, 0, 0.13, 0.96, 3.15);
  box(canopy, 1.55, 4.05, 0, 4.5, 0.32, 4.36);
  box(canopy, -5.15, 4.4, 0, 4.41, 0.17, 4.02);
  add(
    new THREE.IcosahedronGeometry(1, 1).scale(2.9, 0.92, 1.4).translate(-4.9, 2.08, 0.12),
    "#5e8374",
  );
  const foot = new THREE.Vector3(-1.2, 1.82, 0),
    head = new THREE.Vector3(-1.6, 9.05, 0);
  spar(foot, head, 0.145, "#96714d");
  spar(new THREE.Vector3(-1.23, 3.3, 0), new THREE.Vector3(-6.8, 6.5, -0.16), 0.12, "#a57a4a");
  spar(head, new THREE.Vector3(-6.8, 6.5, -0.16), 0.055, "#6c655f");
  spar(head, new THREE.Vector3(8.5, 2.47, 0), 0.055, "#706459");
  return finish();
}
