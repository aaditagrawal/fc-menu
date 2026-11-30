import { beachEarthworks } from "./beachCourse";
import * as THREE from "three";
import type { World } from "../contract";
import { addAir } from "../look/air";
import { plateBody } from "./plate-body";
import { beachSand } from "../look/sand";
import { stageLights } from "../look/stage";
import { isSharedOutline } from "../look/toon";
import { tabletopGeometry, trayGeometry } from "./mesh";
import { addScenery } from "./scenery";
import { HOME } from "./tray";

function disposeWorld(root: THREE.Group) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  root.traverse((node) => {
    if (node instanceof THREE.Mesh || node instanceof THREE.Line || node instanceof THREE.Points) {
      geometries.add(node.geometry);
      if (node instanceof THREE.InstancedMesh) node.dispose();
      if (Array.isArray(node.material))
        node.material.forEach((material) => materials.add(material));
      else materials.add(node.material);
    }
    if (node instanceof THREE.Sprite) materials.add(node.material);
  });
  for (const material of materials) {
    if (isSharedOutline(material)) continue;
    if (material instanceof THREE.ShaderMaterial) {
      for (const { value } of Object.values(material.uniforms)) {
        if (value instanceof THREE.Texture) textures.add(value);
      }
    }
    if (material instanceof THREE.MeshBasicMaterial || material instanceof THREE.SpriteMaterial) {
      if (material.map) textures.add(material.map);
    }
    material.dispose();
  }
  for (const texture of textures) texture.dispose();
  for (const geometry of geometries) geometry.dispose();
  root.clear();
}

export function buildWorld(clouds: THREE.Texture, shadowSize = 2048): World {
  const root = new THREE.Group();
  root.add(...stageLights(shadowSize));
  const sand = beachSand();
  const beach = new THREE.Mesh(tabletopGeometry(), sand);
  beach.receiveShadow = true;
  // The floor spans the whole park. Drawn after the props and plate that stand on
  // it, the depth test discards the sand they cover before it is shaded.
  beach.renderOrder = 1;
  root.add(beach);
  const porcelain = new THREE.MeshStandardMaterial({ color: "#ecebe0", roughness: 0.68 });
  const sheet = trayGeometry(0.85, HOME);
  const points = sheet.getAttribute("position");
  const colors = new Float32Array(points.count * 3);
  const ivory = new THREE.Color("#f2eee1");
  const cool = new THREE.Color("#bbcac7");
  const tint = new THREE.Color();
  for (let i = 0; i < points.count; i++) {
    // Diffuse sky light falls off towards the floor of each pressed compartment.
    tint.copy(ivory).lerp(cool, 0.83 * THREE.MathUtils.smoothstep(-points.getY(i), -0.1, 3.45));
    tint.toArray(colors, i * 3);
  }
  sheet.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const plate = new THREE.Mesh(
    sheet,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68 }),
  );
  // The plate fills most of a portrait view; laid down first, it hides what lies
  // behind it from the depth test before that is shaded.
  plate.renderOrder = -1;
  root.add(plate, plateBody(HOME, porcelain));
  beachEarthworks(root);
  const updatePalms = addScenery(root);
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh) || node.material.transparent) return;
    node.castShadow = node !== plate && node.material !== sand;
    node.receiveShadow = true;
  });
  const updateAir = addAir(root, clouds);
  return {
    root,
    update(time) {
      updatePalms(time);
      updateAir(time);
    },
    dispose() {
      for (const light of root.children)
        if (light instanceof THREE.DirectionalLight) light.shadow.dispose();
      disposeWorld(root);
    },
  };
}
