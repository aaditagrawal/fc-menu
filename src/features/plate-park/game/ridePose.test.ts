import assert from "node:assert/strict";
import { it } from "node:test";
import { Vector3 } from "three";
import { sampleRidePose } from "./ridePose";
import { clearCameraBoom } from "./cameraBoom";
import { heightAt } from "../world/surface";
import { BOWLS, TRAY } from "../world/tray";

it("moves between fixed steps and crosses the heading seam along the short turn", () => {
  const a = { x: 0, y: 1, z: 2, heading: Math.PI - 0.02, lean: 0 };
  const b = { x: 1, y: 0.5, z: 3, heading: -Math.PI + 0.02, lean: 0.1 };
  const out = { ...a };
  sampleRidePose(a, b, 0.5, out);
  assert.ok(Math.abs(out.heading - Math.PI) < 1e-10);
  assert.deepEqual([out.x, out.y, out.z, out.lean], [0.5, 0.75, 2.5, 0.05]);
});

it("keeps a rotating chase camera and its sightline clear of the bowls and outer lip", () => {
  const eye = new Vector3();
  for (const [x, z] of [
    ...BOWLS.map((b) => [b.x + b.radius * 0.7, b.z]),
    [TRAY.halfWidth + 0.12, 0],
    [0, -TRAY.halfDepth - 0.15],
  ]) {
    const y = heightAt(x, z) + 0.9;
    for (let i = 0; i < 72; i++) {
      const angle = (i * Math.PI) / 36;
      eye.set(x + 8 * Math.cos(angle), y + 2, z + 8 * Math.sin(angle));
      clearCameraBoom(x, y, z, eye);
      for (let k = 1; k <= 64; k++) {
        const t = k / 64;
        const hubY = y - 0.67;
        assert.ok(
          hubY + (eye.y - hubY) * t > heightAt(x + (eye.x - x) * t, z + (eye.z - z) * t) + 0.08,
        );
      }
    }
  }
});
