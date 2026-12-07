import * as THREE from "three";
import { SUN_DIRECTION } from "../look/stage";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Distant landmarks share one draw per moving object. Bake their sunset
// shading once so the paint stays readable all the way across the inlet.
export function coastalMesh() {
  const pieces: THREE.BufferGeometry[] = [];
  const sun = SUN_DIRECTION;
  const add = (geometry: THREE.BufferGeometry, color: string) => {
    const normals = geometry.getAttribute("normal");
    const paint = new THREE.Color(color);
    const colors: number[] = [];
    for (let i = 0; i < normals.count; i++) {
      const exposure = normals.getX(i) * sun.x + normals.getY(i) * sun.y + normals.getZ(i) * sun.z;
      const light = 0.73 + 0.27 * exposure;
      colors.push(paint.r * light, paint.g * light, paint.b * light);
    }
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.deleteAttribute("normal");
    geometry.deleteAttribute("uv");
    if (geometry.index) {
      pieces.push(geometry.toNonIndexed());
      geometry.dispose();
    } else {
      pieces.push(geometry);
    }
  };
  return {
    add,
    finish() {
      const geometry = mergeGeometries(pieces);
      pieces.forEach((piece) => piece.dispose());
      return new THREE.Mesh(
        geometry,
        new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
      );
    },
  };
}
