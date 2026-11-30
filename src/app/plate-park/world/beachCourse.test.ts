import assert from "node:assert/strict";
import { it } from "node:test";
import * as THREE from "three";
import { floatCourse } from "./beachCourse";
import { FLOAT_GATES } from "./beachRoutes";

it("marks whichever float pair counts next, including the way back", () => {
  const c = floatCourse(),
    tint = new THREE.Color();
  const shades = () =>
    FLOAT_GATES.map((_, i) => {
      c.floats.getColorAt(2 * i, tint);
      const left = tint.getHex();
      c.floats.getColorAt(2 * i + 1, tint);
      assert.equal(tint.getHex(), left);
      return left;
    });
  const cross = (i: number, dir: number) => {
    const g = FLOAT_GATES[i];
    return c.cross(g.x, g.z - dir, g.x, g.z + dir);
  };
  try {
    const [open, , , other] = shades();
    assert.equal(open, other);
    assert.notEqual(shades()[1], open);
    cross(0, -1);
    assert.deepEqual(
      shades().map((s) => s === open),
      [false, true, false, false],
    );
    [1, 2, 3].forEach((i) => cross(i, -1));
    assert.deepEqual(
      shades().map((s) => s === open),
      [false, false, true, false],
    );
    assert.equal(cross(2, 1), "gate");
    assert.deepEqual(
      shades().map((s) => s === open),
      [false, true, false, false],
    );
  } finally {
    c.dispose();
  }
});
