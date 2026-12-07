import assert from "node:assert/strict";
import { it } from "node:test";
import { Rider, STEP, controls } from "./physics";
import { APRON, CAUSEWAYS, FLOAT_GATES, ROLLERS } from "../world/beachRoutes";
import { floatCourse } from "../world/beachCourse";
import { plateAt, trayInset } from "../world/surface";

it("rolls onto and off each apron at an angle without an automatic jump or vertical snap", () => {
  for (const b of CAUSEWAYS)
    for (const sign of [-1, 1])
      for (const oblique of [-0.12, 0.12]) {
        const r = new Rider(),
          input = controls(),
          d = sign < 0 ? 18 : -3;
        r.teleport(b.x + b.nx * d, b.z + b.nz * d);
        r.heading = Math.atan2(sign * b.nx + oblique * b.nz, -sign * b.nz + oblique * b.nx);
        r.vx = 13 * Math.sin(r.heading);
        r.vz = -13 * Math.cos(r.heading);
        for (let n = 0; n < 360; n++) {
          const oldY = r.y;
          r.tick(input);
          assert.ok(Math.abs(r.y - oldY) < 0.18);
          assert.notEqual(r.event, "pop");
          const along = (r.x - b.x) * b.nx + (r.z - b.z) * b.nz;
          if (sign < 0 ? along < APRON.inner : along > APRON.outer) break;
          assert.ok(n < 359);
        }
        assert.equal(plateAt(r.x, r.z) === "home", sign < 0);
      }
});

it("sheds a head-on approach to an unbridged lip without lifting the bike through it", () => {
  const r = new Rider(),
    input = controls();
  r.teleport(35.6, -10);
  r.vx = -13;
  for (let i = 0; i < 20; i++) {
    const y = r.y;
    r.tick(input);
    assert.ok(Math.abs(r.y - y) < 0.18);
    assert.equal(plateAt(r.x, r.z), null);
  }
  assert.ok(Math.abs(r.z + 10) > 0.4);
});

it("can pump the eastern dune line without jumping", () => {
  const r = new Rider(),
    i = controls();
  r.teleport(ROLLERS.x, ROLLERS.z - ROLLERS.halfLength - 1);
  r.vz = 14;
  let pumps = 0;
  for (let n = 0; n < 4 / STEP && r.z < ROLLERS.z + ROLLERS.halfLength; n++) {
    r.tick(i);
    if (r.event === "pump") pumps++;
  }
  assert.ok(pumps > 0);
  assert.ok(r.z >= ROLLERS.z + ROLLERS.halfLength);
});

it("awards the float run in sequence, then allows an immediate return run", () => {
  const c = floatCourse();
  const cross = (i: number, dir: number, offset = 0) => {
    const g = FLOAT_GATES[i];
    return c.cross(g.x + offset, g.z - dir, g.x + offset, g.z + dir);
  };
  try {
    assert.equal(cross(1, -1), undefined);
    assert.equal(cross(0, -1, 4), undefined);
    assert.deepEqual(
      [0, 1, 2, 3].map((i) => cross(i, -1)),
      ["gate", "gate", "gate", "lap"],
    );
    assert.deepEqual(
      [3, 2, 1, 0].map((i) => cross(i, 1)),
      [undefined, "gate", "gate", "lap"],
    );
  } finally {
    c.dispose();
  }
});

it("funnels a hands-free rider who heads for a bare lip up the nearest causeway", () => {
  for (const b of CAUSEWAYS)
    for (const across of [-10, -5, 5, 10]) {
      const r = new Rider(),
        input = controls();
      // Eight metres out on the beach, aimed square at the wall beside the causeway.
      r.teleport(b.x + b.nx * 8 + b.nz * across, b.z + b.nz * 8 - b.nx * across);
      r.heading = Math.atan2(-b.nx, b.nz);
      r.vx = 13 * Math.sin(r.heading);
      r.vz = -13 * Math.cos(r.heading);
      let entered = false;
      for (let n = 0; n < 6 / STEP && !entered; n++) {
        r.tick(input);
        entered = plateAt(r.x, r.z) === "home" && r.y < 0.5;
      }
      assert.ok(entered, `${b.x},${b.z} across ${across}`);
    }
});

it("rolls across the full marked entrance without catching a wheel at the lip", () => {
  for (const ramp of CAUSEWAYS) {
    for (const across of [-5, 5]) {
      const rider = new Rider();
      const input = controls();
      rider.teleport(
        ramp.x + ramp.nx * 12 + ramp.nz * across,
        ramp.z + ramp.nz * 12 - ramp.nx * across,
      );
      rider.heading = Math.atan2(-ramp.nx, ramp.nz);
      rider.vx = -13 * ramp.nx;
      rider.vz = -13 * ramp.nz;
      while ((rider.x - ramp.x) * ramp.nx + (rider.z - ramp.z) * ramp.nz > -1) {
        const x = rider.x,
          z = rider.z,
          y = rider.y;
        rider.tick(input);
        assert.ok((rider.x - x) * ramp.nx + (rider.z - z) * ramp.nz < -0.05);
        assert.ok(Math.abs(rider.y - y) < 0.15);
      }
    }
  }
});

it("lets a manual turn peel away from a bare rim in either direction", () => {
  for (const direction of [-1, 1]) {
    const rider = new Rider();
    rider.teleport(43, -10);
    rider.heading = -Math.PI / 2;
    rider.vx = -13;
    const input = { ...controls(), steer: direction };
    for (let tick = 0; tick < 36; tick++) rider.tick(input);
    assert.ok(direction * rider.lean > 0.8);
  }
});

it("keeps wheel contact outside a rounded corner when a low rider grazes the lip", () => {
  const input = controls();
  for (const [x, z] of [
    [-35.1749553, 16.8631159],
    [-33.4321299, -20.8890958],
  ]) {
    for (let degree = 0; degree < 360; degree += 2) {
      const rider = new Rider();
      rider.teleport(x, z);
      rider.heading = (degree * Math.PI) / 180;
      rider.vx = 13 * Math.sin(rider.heading);
      rider.vz = -13 * Math.cos(rider.heading);
      const y = rider.y;
      rider.tick(input);
      assert.ok(rider.y - y < 0.32);
    }
  }
});

it("rides a causeway shoulder beside the lip without the wall launching it", () => {
  for (const ramp of CAUSEWAYS)
    for (const side of [-1, 1])
      for (const distance of [6.2, 6.6, 7])
        for (const angle of [0.05, 0.2, 0.4]) {
          const r = new Rider(),
            input = controls();
          const across = distance * side;
          r.teleport(
            ramp.x + ramp.nx * 0.05 + ramp.nz * across,
            ramp.z + ramp.nz * 0.05 - ramp.nx * across,
          );
          // Head along the lip toward the spine, angled into the wall.
          const dx = -ramp.nz * side - ramp.nx * angle,
            dz = ramp.nx * side - ramp.nz * angle;
          r.heading = Math.atan2(dx, -dz);
          r.vx = Math.sin(r.heading) * 12;
          r.vz = -Math.cos(r.heading) * 12;
          for (let n = 0; n < 120; n++) {
            const grounded = r.grounded,
              beach = trayInset(r.x, r.z) < 0;
            r.tick(input);
            if (grounded && beach && !r.grounded)
              assert.ok(r.vy < 3, `${ramp.x},${ramp.z} ${across} ${angle} vy ${r.vy}`);
          }
        }
});

it("leads a hands-free rider off a bare wall instead of grinding along it", () => {
  // Seeded hands-free runs that ground a corner or wall, glancing every few ticks.
  const runs = [
    { x: -36.4872365, z: -23.192872, heading: 1.7070552, speed: 13.29678, tour: false },
    { x: 18.9486104, z: 39.1671267, heading: 0.5073532, speed: 10.065429, tour: true },
    { x: 22.4438523, z: 28.686326, heading: -0.8539287, speed: 9.0197435, tour: false },
  ];
  for (const run of runs) {
    const r = new Rider(),
      input = controls();
    if (run.tour) r.respawn();
    r.teleport(run.x, run.z);
    r.heading = run.heading;
    r.vx = Math.sin(run.heading) * run.speed;
    r.vz = -Math.cos(run.heading) * run.speed;
    let contact = 0,
      entered = false;
    for (let n = 0; n < 6 / STEP; n++) {
      r.tick(input);
      const inset = trayInset(r.x, r.z);
      const ramp = CAUSEWAYS.find(
        (b) =>
          Math.abs((r.x - b.x) * b.nz - (r.z - b.z) * b.nx) <= APRON.halfWidth &&
          Math.abs((r.x - b.x) * b.nx + (r.z - b.z) * b.nz) < 1,
      );
      if (r.grounded && inset < 0 && inset > -0.15 && !ramp) contact++;
      entered ||= plateAt(r.x, r.z) === "home";
    }
    assert.ok(contact * STEP < 0.6, `${run.x},${run.z} grinding ${(contact * STEP).toFixed(2)} s`);
    if (!run.tour) assert.ok(entered, `${run.x},${run.z}`);
  }
});
