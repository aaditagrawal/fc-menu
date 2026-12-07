import * as THREE from "three";

export const SKY = "#8bc8df";
export const SUN_DIRECTION = new THREE.Vector3(-0.69, 0.82, 0.34).normalize();

export function configureRenderer(renderer: THREE.WebGLRenderer) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
}

export function stageLights(size: number) {
  const sun = new THREE.DirectionalLight("#fff5e9", 2.15);
  sun.position.copy(SUN_DIRECTION).multiplyScalar(100);
  sun.castShadow = true;
  // The entire plate fits in one fixed shadow map.
  Object.assign(sun.shadow.camera, {
    left: -53,
    right: 53,
    top: 45,
    bottom: -45,
    near: 1,
    far: 180,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(size, size);
  sun.shadow.radius = 3.5;
  sun.shadow.intensity = 0.72;
  sun.shadow.normalBias = 0.035;
  sun.shadow.bias = -0.00012;
  return [sun, new THREE.HemisphereLight("#e3efff", "#d1c7ba", 1.48)];
}
