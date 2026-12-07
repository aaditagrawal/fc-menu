import assert from "node:assert/strict";
import { it } from "node:test";
import * as THREE from "three";
import { INLAY, bowlInlays } from "./bowlInlays";
import { heightAt } from "./surface";
import { BOWLS } from "./tray";

const tint = new THREE.Color();
function colours(inlays: ReturnType<typeof bowlInlays>) {
  return BOWLS.map((_, i) => {
    inlays.mesh.getColorAt(i, tint);
    return tint.getHexString();
  });
}

it("lays every band on flat deck just outside its bowl", () => {
  for (const b of BOWLS) {
    const inner = (b.radius + INLAY.outer) * INLAY.inner;
    assert.ok(inner > b.radius + 0.02, b.id);
    for (let a = 0; a < 360; a += 3)
      for (const r of [inner, b.radius + INLAY.outer]) {
        const x = b.x + r * Math.cos((a * Math.PI) / 180),
          z = b.z + r * Math.sin((a * Math.PI) / 180);
        assert.ok(Math.abs(heightAt(x, z)) < 0.006, `${b.id} at ${a}°`);
      }
  }
});

it("lets unrung bowls breathe, holds rung ones and replays a circuit in ridden order", () => {
  const inlays = bowlInlays(false),
    visited = new Set<number>();
  try {
    inlays.reset();
    inlays.update(visited, 1.3);
    const waiting = colours(inlays);
    assert.equal(new Set(waiting).size, 1);
    inlays.update(visited, 1.3);
    assert.notDeepEqual(colours(inlays), waiting);

    const ridden = [4, 1, 5, 0, 3, 2];
    ridden.forEach((bowl, i) => {
      visited.add(bowl);
      inlays.strike(bowl, i === ridden.length - 1);
      inlays.update(visited, 1);
    });
    inlays.update(visited, 2);
    const held = colours(inlays);
    assert.equal(new Set(held).size, 1);
    inlays.update(visited, 0.5);
    assert.deepEqual(colours(inlays), held);

    // Restart the replay and sample it just after the third bowl lights.
    visited.clear();
    inlays.reset();
    ridden.forEach((bowl, i) => {
      visited.add(bowl);
      inlays.strike(bowl, i === ridden.length - 1);
    });
    inlays.update(visited, 0.25);
    const lit = colours(inlays).map(
      (hex) => new THREE.Color(`#${hex}`).getHSL({ h: 0, s: 0, l: 0 }).l,
    );
    assert.ok(lit[ridden[2]] > lit[ridden[3]] && lit[ridden[3]] >= lit[ridden[5]]);
    assert.ok(lit[ridden[0]] < lit[ridden[2]]);

    // A new circuit clears to one rung bowl and five breathing ones.
    visited.clear();
    visited.add(3);
    inlays.strike(3, false);
    inlays.update(visited, 2);
    const next = colours(inlays);
    assert.equal(next.filter((hex) => hex === held[0]).length, 1);
  } finally {
    inlays.dispose();
  }
});

it("holds still colours when motion is reduced", () => {
  const inlays = bowlInlays(true),
    visited = new Set([2]);
  try {
    inlays.strike(2, false);
    inlays.update(visited, 1);
    const first = colours(inlays);
    inlays.update(visited, 1.3);
    assert.deepEqual(colours(inlays), first);
    assert.notEqual(first[0], first[2]);
  } finally {
    inlays.dispose();
  }
});
