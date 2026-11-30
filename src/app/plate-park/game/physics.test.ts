import { shoreRadius } from "../world/shoreline";
import assert from "node:assert/strict";
import { it } from "node:test";
import { Rider, STEP, controls } from "./physics";
import { BOWLS, TABLE } from "../world/tray";
import { FISH_BASKETS, PILLARS, RAILS, LANDING_RAIL } from "../world/features";
import { heightAt, plateAt } from "../world/surface";

it("circles the breakfast plate and rides both banks hands-free", () => {
  const r = new Rider(),
    input = controls();
  r.respawn();
  let east = false,
    west = false,
    north = false,
    south = false;
  for (let n = 0; n < 60 / STEP; n++) {
    r.tick(input);
    assert.equal(plateAt(r.x, r.z), "home");
    east ||= r.x > 20;
    west ||= r.x < -20;
    north ||= r.z < -10;
    south ||= r.z > 10;
  }
  assert.ok(east && west && north && south);
});
it("carries momentum off a pressed lip and lands on the deck", () => {
  const r = new Rider(),
    b = BOWLS[1],
    i = controls();
  r.teleport(b.x, b.z);
  r.vz = 17;
  let air = false,
    land = false,
    peak = -Infinity;
  for (let n = 0; n < 720; n++) {
    r.tick(i);
    if (!r.grounded) {
      air = true;
      peak = Math.max(peak, r.y);
    } else if (air) {
      land = true;
      break;
    }
  }
  assert.ok(air && land && peak > 0.4);
});
it("survives a minute of seeded controls, including the rim and table", () => {
  let seed = 7431;
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const r = new Rider(),
    i = controls();
  r.respawn();
  for (let n = 0; n < 60 / STEP; n++) {
    if (n % 29 === 0) {
      i.steer = rand() * 2 - 1;
      i.push = rand() < 0.88 ? 1 : -1;
      i.jump = rand() < 0.33;
      i.trick = rand() < 0.5;
    }
    r.tick(i);
    assert.ok(Number.isFinite(r.speed + r.x + r.y + r.z));
    assert.ok(r.y >= heightAt(r.x, r.z) - 1e-8);
    assert.ok(Math.hypot(r.x, r.z) < shoreRadius(Math.atan2(r.z, r.x)) - 1);
  }
});
it("slides or rebounds outside a solid pillar", () => {
  const p = { id: "fixture", x: 50, z: 0, radius: 2, top: 8 };
  PILLARS.push(p);
  try {
    const r = new Rider(),
      i = controls();
    r.teleport(45, 0);
    r.vx = 14;
    for (let n = 0; n < 120; n++) {
      r.tick(i);
      assert.ok(r.x <= 47.67);
    }
    assert.ok(r.vx < 0);
  } finally {
    PILLARS.splice(PILLARS.indexOf(p), 1);
  }
});
it("catches a rail and rolls on after the end", () => {
  const rail = { id: "fixture", from: [41, 0, 0], to: [50, 0, 0] } satisfies (typeof RAILS)[number];
  RAILS.push(rail);
  try {
    const r = new Rider(),
      i = controls();
    r.teleport(41, 0);
    r.vx = 9;
    r.y = 0.2;
    r.grounded = false;
    r.tick(i);
    assert.equal(r.rail, rail);
    for (let n = 0; n < 360; n++) r.tick(i);
    assert.equal(r.rail, null);
    assert.ok(r.x >= 50 && r.speed > 8);
  } finally {
    RAILS.splice(RAILS.indexOf(rail), 1);
  }
});
it("launches on the first press and lands when jump stays held", () => {
  const r = new Rider(),
    i = controls();
  r.teleport(43, 38);
  r.vz = -13;
  i.jump = true;
  r.tick(i);
  assert.ok(!r.grounded && r.vy > 11);
  let peak = r.y;
  for (let k = 0; k < 180; k++) {
    r.tick(i);
    peak = Math.max(peak, r.y);
  }
  assert.ok(peak > TABLE.y + 2.8);
  assert.ok(r.grounded && r.speed > 12);
});
it("steers through the air and lands an unfinished tabletop on the same line", () => {
  const r = new Rider(),
    i = controls();
  r.teleport(43, 38);
  r.vz = -13;
  i.jump = true;
  r.tick(i);
  i.jump = false;
  i.steer = 1;
  for (let t = 0; t < 98; t++) r.tick(i);
  i.trick = true;
  r.tick(i);
  assert.ok(r.grab && r.trick === "Tabletop" && r.vx > 4);
  for (let t = 0; t < 40; t++) r.tick(i);
  assert.ok(r.grounded && r.speed > 10 && r.x > 43);
});
it("buffers a short tap just before landing", () => {
  const r = new Rider(),
    i = controls();
  r.teleport(43, 38);
  r.vz = -13;
  r.grounded = false;
  r.y = TABLE.y + 1.2;
  r.vy = -3;
  // Leave the grace period before tapping once on the way down.
  for (let t = 0; t < 20; t++) r.tick(i);
  i.jump = true;
  r.tick(i);
  i.jump = false;
  let landed = false,
    jumped = false;
  for (let t = 0; t < 45; t++) {
    r.tick(i);
    if (r.event === "land") landed = true;
    if (landed && r.event === "pop") jumped = true;
  }
  assert.ok(jumped);
});

it("flips the whole bike on a second tap after the apex of a bunny hop", () => {
  const rider = new Rider();
  const input = controls();
  rider.teleport(43, 38);
  input.jump = true;
  rider.tick(input);
  input.jump = false;
  for (let step = 0; step < 74; step++) rider.tick(input);
  const lift = rider.vy;
  input.jump = true;
  rider.tick(input);
  assert.ok(lift < 0 && rider.backflip > 0 && rider.trick === "Backflip");
  assert.ok(rider.vy < lift);
  let rotation = 0;
  while (!rider.grounded) {
    input.jump = !input.jump;
    rider.tick(input);
    rotation = Math.max(rotation, rider.backflip);
  }
  assert.ok(rotation > 0.94);
  assert.ok(rider.score >= 180);
  assert.equal(rider.backflip, 0);
});

it("gains a short burst of speed when the wheels roll out of a bank", () => {
  const rider = new Rider(),
    bowl = BOWLS[1],
    input = controls();
  rider.teleport(bowl.x - bowl.radius + 0.4, bowl.z);
  rider.vx = 12;
  let takeoffSpeed = 0,
    fastest = 0;
  for (let i = 0; i < 220; i++) {
    rider.tick(input);
    if (rider.event === "pump") takeoffSpeed = rider.speed;
    if (rider.boost > 0) fastest = Math.max(fastest, rider.speed);
  }
  assert.ok(takeoffSpeed > 0 && fastest - takeoffSpeed > 1);
  assert.equal(rider.boost, 0);
});

it("charges on held contact and banks a completed barspin on touchdown", () => {
  const r = new Rider(),
    input = controls();
  r.teleport(-56, 38);
  input.load = true;
  for (let t = 0; t < 80; t++) r.tick(input);
  assert.equal(r.charge, 1);
  assert.ok(r.grounded);
  input.load = false;
  input.jump = true;
  r.tick(input);
  assert.ok(!r.grounded && r.vy > 15.5);
  input.jump = false;
  input.trick = true;
  r.tick(input);
  assert.equal(r.event, "trick");
  input.trick = false;
  assert.equal(r.score, 0);
  for (let n = 0; n < 360 && !r.grounded; n++) r.tick(input);
  assert.ok(r.grounded);
  assert.ok(r.score >= 125 && r.score === r.combo);
  const score = r.score;
  for (let n = 0; n < 500; n++) r.tick(input);
  assert.equal(r.score, score);
  assert.equal(r.combo, 0);
  assert.equal(r.multiplier, 1);
});

it("rewards a timed pump release with more speed than the guided pump", () => {
  const r = new Rider(),
    bowl = BOWLS[1],
    input = controls();
  r.teleport(bowl.x - bowl.radius + 0.4, bowl.z);
  r.vx = 12;
  input.load = true;
  for (let n = 0; n < 220; n++) {
    r.tick(input);
    if (r.event !== "pump") continue;
    input.load = false;
    input.jump = true;
    r.tick(input);
    assert.equal(r.event, "pump");
    assert.ok(r.boost > 1.4 && r.grounded);
    return;
  }
  assert.fail("Expected to reach the bottom of the bowl");
});

it("banks along the waterline at speed without reversing or stopping", () => {
  for (let direction = 0; direction < 24; direction++) {
    const a = (direction * Math.PI) / 12;
    const start = shoreRadius(a) - 32;
    const r = new Rider(),
      input = controls();
    r.teleport(Math.cos(a) * start, Math.sin(a) * start);
    r.heading = a + Math.PI / 2;
    r.vx = Math.cos(a) * 21;
    r.vz = Math.sin(a) * 21;
    input.push = 1;
    let closest = Infinity;
    for (let i = 0; i < 450; i++) {
      const previous = r.heading;
      r.tick(input);
      const clearance = shoreRadius(Math.atan2(r.z, r.x)) - Math.hypot(r.x, r.z);
      closest = Math.min(closest, clearance);
      assert.ok(clearance > 1);
      // Hulls and palm trunks have their own collision response.
      if (clearance < 18) {
        assert.ok(Math.abs(Math.sin(r.heading - previous)) < 0.05);
        assert.ok(r.speed > 10);
      }
    }
    assert.ok(closest < 29);
  }
});

it("can land on the canoe landing's coping, grind it and ride away", () => {
  const rail = LANDING_RAIL;
  const [x, , z] = rail.from;
  const r = new Rider(),
    i = controls();
  r.teleport(x - 8, z);
  r.vx = 13;
  i.jump = true;
  r.tick(i);
  i.jump = false;
  let ground = false,
    grind = false;
  for (let n = 0; n < 360; n++) {
    r.tick(i);
    grind ||= r.rail === rail;
    ground ||= grind && r.grounded;
  }
  assert.ok(grind && ground);
});

const inside = (r: Rider) =>
  PILLARS.find(
    (p) => r.y < p.top - 0.02 && Math.hypot(r.x - p.x, r.z - p.z) < p.radius + 0.38 - 1e-6,
  );

it("lands on a low prop it drops onto instead of being shoved out of its side", () => {
  for (const prop of PILLARS.filter((p) => p.top < TABLE.y + 1)) {
    // Planters share their centre with a palm trunk, so drop beside the trunk.
    const offset = prop.id.startsWith("planter") ? 1.25 : 0.2;
    const r = new Rider(),
      input = controls();
    r.teleport(prop.x + offset, prop.z);
    r.grounded = false;
    r.y = prop.top + 1;
    r.vx = 0.3;
    r.vy = r.vz = 0;
    let landed = false;
    for (let n = 0; n < 240; n++) {
      const x = r.x,
        z = r.z,
        speed = r.speed;
      r.tick(input);
      assert.ok(Math.hypot(r.x - x, r.z - z) <= Math.max(speed, r.speed) * STEP + 1e-3, prop.id);
      if (r.event === "land" && !landed) {
        landed = true;
        assert.equal(r.y, prop.top, prop.id);
        assert.equal(r.normal[1], 1);
      }
      assert.equal(inside(r), undefined, prop.id);
    }
    assert.ok(landed, prop.id);
    // The cruise drive rolls the bike off the top and back onto the sand.
    assert.ok(r.grounded && r.y === heightAt(r.x, r.z), prop.id);
  }
});

it("slides out of the notch between the touching fish baskets instead of stalling", () => {
  const [a, b] = FISH_BASKETS;
  const mx = (a.x + b.x) / 2,
    mz = (a.z + b.z) / 2;
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  const ux = (b.x - a.x) / length,
    uz = (b.z - a.z) / length;
  const starts: [number, number, number, number][] = [
    // A seeded free ride that stalled at 0.5 m/s against both baskets.
    [-36.2267605, -56.18638, 1.6837824, 12.24397],
  ];
  for (const side of [-1, 1])
    for (const shift of [-0.4, 0, 0.4])
      for (const speed of [6, 13, 20]) {
        const x = mx + side * uz * 6 + ux * shift,
          z = mz - side * ux * 6 + uz * shift;
        starts.push([x, z, Math.atan2(mx - x, z - mz), speed]);
      }
  for (const [x, z, heading, speed] of starts) {
    const r = new Rider(),
      input = controls();
    r.teleport(x, z);
    r.heading = heading;
    r.vx = Math.sin(heading) * speed;
    r.vz = -Math.cos(heading) * speed;
    let slow = 0;
    for (let n = 0; n < 2.5 / STEP; n++) {
      r.tick(input);
      assert.equal(inside(r), undefined);
      slow = r.speed < 4 ? slow + STEP : 0;
      assert.ok(slow < 0.4, `${x},${z} stalled`);
    }
  }
});

it("never comes to rest inside the canoe's chain of hull circles", () => {
  const hull = PILLARS.filter((p) => p.id.startsWith("hull"));
  const cx = hull.reduce((s, p) => s + p.x, 0) / hull.length,
    cz = hull.reduce((s, p) => s + p.z, 0) / hull.length;
  for (let degree = 0; degree < 360; degree += 10)
    for (const speed of [7, 18]) {
      const a = (degree * Math.PI) / 180;
      const r = new Rider(),
        input = controls();
      r.teleport(cx + Math.cos(a) * 7, cz + Math.sin(a) * 7);
      if (inside(r)) continue; // Starts on a fish basket.
      r.heading = Math.atan2(-Math.cos(a), Math.sin(a)) + 0.25 * Math.sin(3 * a);
      r.vx = Math.sin(r.heading) * speed;
      r.vz = -Math.cos(r.heading) * speed;
      for (let n = 0; n < 150; n++) {
        const x = r.x,
          z = r.z;
        r.tick(input);
        assert.equal(inside(r), undefined, `${degree}`);
        assert.ok(Math.hypot(r.x - x, r.z - z) < speed * STEP * 1.6 + 0.06, `${degree}`);
      }
    }
});

it("keeps a full-speed rider hopping for the sea on the dry sand", () => {
  for (let k = 0; k < 120; k++) {
    const a = (k / 120) * Math.PI * 2;
    for (const steer of [-1, 0, 1]) {
      const r = new Rider(),
        input = controls();
      const d = shoreRadius(a) - 14;
      r.teleport(Math.cos(a) * d, Math.sin(a) * d);
      r.heading = Math.atan2(Math.cos(a), -Math.sin(a));
      r.vx = Math.sin(r.heading) * 24;
      r.vz = -Math.cos(r.heading) * 24;
      input.push = 1;
      input.steer = steer;
      for (let n = 0; n < 480; n++) {
        input.jump = n % 60 < 2;
        input.load = n % 60 > 40;
        r.tick(input, input.jump);
        const clearance = shoreRadius(Math.atan2(r.z, r.x)) - Math.hypot(r.x, r.z);
        assert.ok(clearance > 1 - 1e-6, `${a.toFixed(2)} ${steer} ${clearance}`);
      }
    }
  }
});

it("slides onto the landing coping from a wide catch instead of jumping to it", () => {
  const [x, , z] = LANDING_RAIL.from;
  for (const offset of [-0.7, 0.7]) {
    const r = new Rider(),
      input = controls();
    r.teleport(x - 8, z + offset);
    r.vx = 13;
    input.jump = true;
    r.tick(input);
    input.jump = false;
    let caught = false;
    for (let n = 0; n < 360; n++) {
      const px = r.x,
        pz = r.z;
      r.tick(input);
      caught ||= r.rail === LANDING_RAIL;
      const step = Math.hypot(r.x - px, r.z - pz);
      assert.ok(step < r.speed * STEP + 0.2, `${offset} ${step}`);
    }
    assert.ok(caught);
  }
});
