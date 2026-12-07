import * as THREE from "three";
import { normalAt, plateAt, heightAt } from "../world/surface";
import { landingRise } from "../world/landing";
import { WHEELBASE } from "./bmx";
import type { Rider } from "./physics";

export function tyreTrack() {
  const capacity = 180;
  const geometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const births = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(
    THREE.DynamicDrawUsage,
  );
  geometry.setAttribute("birth", births);
  const clock = { value: 0 };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { clock },
    vertexShader: `attribute float birth; varying float age; varying vec2 st; uniform float clock;
    void main(){st=uv;age=clock-birth;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader: `varying float age;varying vec2 st;
    void main(){float bed=1.-smoothstep(.26,.5,abs(st.x-.5));
      gl_FragColor=vec4(.40,.25,.20,bed*.41*(1.-smoothstep(4.,7.8,age)));}`,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  const stamp = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0),
    normal = new THREE.Vector3(),
    slopes: [number, number, number] = [0, 1, 0];
  let cursor = 0,
    prevX = NaN,
    prevZ = NaN;
  return {
    mesh,
    update(r: Rider, dt: number) {
      clock.value += dt;
      const x = r.x - Math.sin(r.heading) * WHEELBASE * 0.5,
        z = r.z + Math.cos(r.heading) * WHEELBASE * 0.5;
      const length = Math.hypot(x - prevX, z - prevZ);
      if (!r.grounded || r.rail || plateAt(x, z) || landingRise(x, z) > 0.03) {
        prevX = NaN;
        return;
      }
      if (length < 0.24) return;
      if (length < 3) {
        const cx = (x + prevX) * 0.5,
          cz = (z + prevZ) * 0.5;
        stamp.position.set(cx, heightAt(cx, cz) + 0.026, cz);
        normalAt(cx, cz, slopes);
        stamp.quaternion.setFromUnitVectors(up, normal.fromArray(slopes));
        stamp.scale.set(0.14, 1, length + 0.026);
        stamp.rotateY(Math.atan2(x - prevX, z - prevZ));
        stamp.updateMatrix();
        const i = cursor++ % capacity;
        mesh.setMatrixAt(i, stamp.matrix);
        births.setX(i, clock.value);
        births.needsUpdate = true;
        mesh.count = Math.min(cursor, capacity);
        mesh.instanceMatrix.needsUpdate = true;
      }
      prevX = x;
      prevZ = z;
    },
    reset() {
      mesh.count = 0;
      cursor = 0;
      prevX = NaN;
    },
    dispose() {
      mesh.dispose();
      material.dispose();
      geometry.dispose();
    },
  };
}
