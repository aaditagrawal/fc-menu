import * as T from "three";
import { TABLE } from "../world/tray";
import { tyreTrack } from "./tyreTrack";
import type { Rider } from "./physics";

export function wake() {
  const root = new T.Group();
  const tyre = tyreTrack();
  root.add(tyre.mesh);
  const particles = Array.from({ length: 32 }, () => ({
    life: 0,
    sand: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
  }));
  const puff = new T.IcosahedronGeometry(1, 0),
    ink = new T.MeshBasicMaterial(),
    cloud = new T.InstancedMesh(puff, ink, particles.length);
  // Allocate the colour attribute up front: adding it at the first burst would
  // switch the material to a new program mid-ride.
  cloud.setColorAt(0, new T.Color());
  cloud.count = 0;
  cloud.frustumCulled = false;
  root.add(cloud);
  const dummy = new T.Object3D();
  const dust = new T.Color(0xdaa477),
    fleck = new T.Color(0xffdf97);
  let index = 0;
  function burst(r: Rider, n: number) {
    for (let i = 0; i < Math.min(n, 7); i++) {
      const p = particles[index++ % particles.length];
      const angle = i * 2.4 + r.heading;
      p.sand = Math.abs(r.y - TABLE.y) < 0.12;
      p.life = (p.sand ? 0.42 : 0.29) + (i % 3) * 0.038;
      p.x = r.x - Math.sin(r.heading) * 0.5;
      p.z = r.z + Math.cos(r.heading) * 0.5;
      p.y = r.y + 0.12;
      p.vx = Math.cos(angle) * 2.8 + r.vx * 0.17;
      p.vy = 1.4 + (i % 3) * 0.65;
      p.vz = Math.sin(angle) * 2.8 + r.vz * 0.17;
    }
  }
  function update(r: Rider, dt: number) {
    tyre.update(r, dt);
    let visible = 0;
    for (const p of particles) {
      p.life -= dt;
      if (p.life <= 0) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= 8 * dt;
      dummy.position.set(p.x, p.y, p.z);
      dummy.scale.set(
        p.life * (p.sand ? 0.45 : 0.19),
        p.life * (p.sand ? 0.33 : 0.78),
        p.life * 0.28,
      );
      dummy.rotation.z = -p.vx * 0.4;
      dummy.updateMatrix();
      cloud.setColorAt(visible, p.sand ? dust : fleck);
      cloud.setMatrixAt(visible++, dummy.matrix);
    }
    cloud.count = visible;
    cloud.instanceMatrix.needsUpdate = true;
    if (cloud.instanceColor) cloud.instanceColor.needsUpdate = true;
  }
  return {
    root,
    burst,
    reset() {
      tyre.reset();
      particles.forEach((p) => {
        p.life = 0;
      });
      cloud.count = 0;
    },
    update,
    dispose() {
      tyre.dispose();
      cloud.dispose();
      puff.dispose();
      ink.dispose();
    },
  };
}
