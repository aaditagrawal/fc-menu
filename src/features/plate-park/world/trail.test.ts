import assert from "node:assert/strict";
import { it } from "node:test";
import { heightAt } from "./surface";
import { buildTrail } from "./trail";

it("lights gates in order, changes the circuit on a finish, and restores the first loop on restart", () => {
  const trail = buildTrail();
  try {
    const pass = (x: number, z: number, t: number) => trail.update(x, heightAt(x, z), z, t);
    assert.equal(pass(14, -47, 0), false);
    const line = [
      [-10.6, 34],
      [14, -47],
      [-78, -42],
      [-57, 6],
      [75, -12],
      [61, -69],
    ];
    line.forEach(([x, z], i) => {
      assert.equal(pass(x, z, i + 1), true);
      assert.equal(pass(x, z, i + 1.1), false);
    });
    assert.equal(pass(-7, 11, 10), true);
    trail.reset();
    assert.equal(pass(-10.6, 34, 11), true);
  } finally {
    trail.dispose();
  }
});
it("collects an airborne chainring once and makes it available again on restart", () => {
  const trail = buildTrail(),
    x = -63,
    z = -62,
    y = heightAt(x, z);
  try {
    assert.equal(trail.update(x, y, z, 1), false);
    assert.equal(trail.update(x, y + 2, z, 1.2), true);
    assert.equal(trail.update(x, y + 2, z, 1.3), false);
    trail.reset();
    assert.equal(trail.update(x, y + 2, z, 2), true);
  } finally {
    trail.dispose();
  }
});
