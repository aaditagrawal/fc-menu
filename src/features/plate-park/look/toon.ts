import * as THREE from "three";

/**
 * Shared cel-shaded look: flat colour in a few hard bands, with an ink outline hung off each mesh.
 * Both the world and the skater must build their materials here so the whole park matches.
 */

export const INK = "#16131a";

function ramp(stops: readonly number[]) {
  const data = new Uint8Array(stops.length * 4);
  stops.forEach((stop, index) => {
    const value = Math.round(stop * 255);
    data.set([value, value, value, 255], index * 4);
  });
  const texture = new THREE.DataTexture(data, stops.length, 1, THREE.RGBAFormat);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.needsUpdate = true;
  return texture;
}

const SOFT = ramp([0.55, 0.78, 1]);
const HARD = ramp([0.5, 1]);

/** Matte cel surface in three bands. */
export function toon(color: THREE.ColorRepresentation, map?: THREE.Texture) {
  return new THREE.MeshToonMaterial({ color, map: map ?? null, gradientMap: SOFT });
}

/** Two-band surface for small, punchy things. */
export function toonHard(color: THREE.ColorRepresentation) {
  return new THREE.MeshToonMaterial({ color, gradientMap: HARD });
}

const OUTLINE_VERTEX = /* glsl */ `
uniform float uWidth;
void main() {
  vec4 local = vec4(position, 1.0);
  vec3 bent = normal;
  #ifdef USE_INSTANCING
    local = instanceMatrix * local;
    bent = mat3(instanceMatrix) * bent;
  #endif
  vec4 clip = projectionMatrix * modelViewMatrix * local;
  vec3 seen = normalMatrix * bent;
  vec2 push = seen.xy / max(length(seen.xy), 0.3);
  // Width in NDC so lines keep a constant on-screen weight at any distance.
  float aspectCorrection = projectionMatrix[0][0] / projectionMatrix[1][1];
  clip.xy += push * vec2(aspectCorrection, 1.0) * uWidth * clip.w;
  gl_Position = clip;
}
`;

const OUTLINE_FRAGMENT = /* glsl */ `
uniform vec3 uInk;
void main() {
  gl_FragColor = vec4(uInk, 1.0);
  #include <colorspace_fragment>
}
`;

const outlineMaterial = new THREE.ShaderMaterial({
  vertexShader: OUTLINE_VERTEX,
  fragmentShader: OUTLINE_FRAGMENT,
  side: THREE.BackSide,
  uniforms: { uWidth: { value: 0.0019 }, uInk: { value: new THREE.Color(INK) } },
});

/** Hang an inverted-hull ink outline off every opaque mesh under `root`. Call once per object. */
export function outline(root: THREE.Object3D) {
  const meshes: THREE.Mesh[] = [];
  root.traverse((node) => {
    if (node instanceof THREE.Mesh && node.material !== outlineMaterial) meshes.push(node);
  });
  for (const node of meshes) {
    if (node instanceof THREE.InstancedMesh) {
      const hull = new THREE.InstancedMesh(node.geometry, outlineMaterial, node.count);
      hull.instanceMatrix = node.instanceMatrix;
      node.add(hull);
    } else {
      node.add(new THREE.Mesh(node.geometry, outlineMaterial));
    }
  }
  return root;
}

export function isSharedOutline(material: THREE.Material) {
  return material === outlineMaterial;
}
