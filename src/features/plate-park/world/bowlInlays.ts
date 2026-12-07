import * as THREE from "three";
import { BOWLS } from "./tray";

/**
 * Each band is a unit ring scaled to `radius + outer`. Its inner edge sits a few
 * centimetres past the lip of every bowl, so the whole band lies on flat deck.
 */
export const INLAY = { outer: 0.4, inner: 0.947 } as const;
const BREATH = 2.6,
  STAGGER = 0.12,
  SWELL = BOWLS.length * STAGGER + 0.12,
  RIPPLE = SWELL + 0.9;

// A brass band in the glaze around each katori. Bowls still to ring breathe
// toward saffron, a rung bowl holds brass, and a full circuit replays the six
// in the order they were ridden before the whole tray swells once.
export function bowlInlays(
  still = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false,
) {
  const geometry = new THREE.RingGeometry(INLAY.inner, 1, 96).rotateX(-Math.PI / 2);
  const mesh = new THREE.InstancedMesh(
    geometry,
    new THREE.MeshStandardMaterial({
      roughness: 0.6,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    BOWLS.length,
  );
  mesh.receiveShadow = true;
  const pearl = new THREE.Color("#cbd0c3"),
    saffron = new THREE.Color("#e2a94e"),
    brass = new THREE.Color("#b48a45"),
    bright = new THREE.Color("#f7b53d");
  const tint = new THREE.Color();
  const stamp = new THREE.Object3D();
  BOWLS.forEach((b, i) => {
    stamp.position.set(b.x, 0.008, b.z);
    stamp.scale.setScalar(b.radius + INLAY.outer);
    stamp.updateMatrix();
    mesh.setMatrixAt(i, stamp.matrix);
    mesh.setColorAt(i, pearl);
  });
  const order = new Int8Array(BOWLS.length),
    none: ReadonlySet<number> = new Set();
  let clock = 0,
    rung = 0,
    pulse = 0,
    struck = -1,
    all = false,
    ripple = -1,
    shown = -1,
    moving = false;
  /** How brightly the k-th bowl of the finished circuit is lit in the replay. */
  function replay(k: number) {
    const u = ripple - k * STAGGER,
      late = ripple - SWELL;
    const flash = u < 0 ? 0 : Math.exp(-4 * u);
    const swell = late < 0 ? 0 : 0.75 * Math.sin(Math.PI * Math.min(1, late / 0.9));
    return Math.max(flash, swell);
  }
  function update(visited: ReadonlySet<number>, dt: number, refresh = false) {
    clock += dt;
    pulse = Math.max(0, pulse - dt * 1.5);
    if (ripple >= 0 && (ripple += dt) > RIPPLE) ripple = -1;
    const open = visited.size < BOWLS.length;
    const idle = pulse === 0 && ripple < 0 && (still || !open);
    // Paint one last frame after any animation so its tail never lingers.
    if (!refresh && idle && !moving && shown === visited.size) return;
    moving = !idle;
    shown = visited.size;
    const breath = still
      ? 0.38
      : 0.12 + 0.43 * (0.5 - 0.5 * Math.cos((clock * 2 * Math.PI) / BREATH));
    for (let i = 0; i < BOWLS.length; i++) {
      if (visited.has(i)) tint.copy(brass);
      else tint.copy(pearl).lerp(saffron, open ? breath : 0);
      if (all || struck === i) tint.lerp(bright, pulse);
      mesh.setColorAt(i, tint);
    }
    if (ripple >= 0)
      for (let k = 0; k < rung; k++) {
        mesh.getColorAt(order[k], tint);
        mesh.setColorAt(order[k], tint.lerp(bright, replay(k)));
      }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  return {
    mesh,
    update,
    strike(i: number, complete: boolean) {
      if (rung >= BOWLS.length) rung = 0;
      order[rung++] = i;
      struck = i;
      pulse = 1;
      all = false;
      ripple = -1;
      if (!complete) return;
      if (rung < BOWLS.length) {
        // Joined mid-circuit: fall back to the tray's own order.
        for (let k = 0; k < BOWLS.length; k++) order[k] = k;
        rung = BOWLS.length;
      }
      if (still) all = true;
      else {
        struck = -1;
        pulse = 0;
        ripple = 0;
      }
    },
    reset() {
      rung = 0;
      struck = -1;
      pulse = 0;
      all = false;
      ripple = -1;
      update(none, 0, true);
    },
    dispose() {
      geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    },
  };
}
