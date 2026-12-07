import assert from "node:assert/strict";
import { it } from "node:test";
import { RenderQuality } from "./renderQuality";

type Panel = readonly [width: number, height: number, dpr: number, maxSize: number];

// A 393x852 CSS-pixel phone panel.
const PHONE: Panel = [393, 852, 3, 8192];

function feed(
  quality: RenderQuality,
  seconds: number,
  interval: (n: number) => number,
  ratio: Panel = PHONE,
) {
  let changes = 0;
  for (let t = 0, n = 0; t < seconds; n++) {
    const dt = interval(n);
    t += dt;
    if (quality.observe(dt)) {
      quality.ratio(...ratio);
      changes++;
    }
  }
  return changes;
}

/** A controller past its warm-up, on the 393x852 phone. */
function fresh() {
  const quality = new RenderQuality();
  quality.ratio(...PHONE);
  feed(quality, 1.6, () => 1 / 60);
  return quality;
}

it("climbs to the sharpest buffer a steady 60 Hz panel sustains", () => {
  const quality = fresh();
  feed(quality, 40, () => 1 / 60);
  assert.equal(quality.ratio(...PHONE), 3);
  assert.equal(quality.budget, 1 / 60);
});

it("keeps its resolution when a 120 Hz panel drops to 60 Hz", () => {
  const quality = fresh();
  feed(quality, 20, () => 1 / 120);
  assert.equal(quality.budget, 1 / 120);
  const before = quality.ratio(...PHONE);
  assert.ok(before >= 2);
  feed(quality, 1.7, () => 1 / 60);
  assert.equal(quality.budget, 1 / 60);
  // No more than the one window that straddled the switch may shed a step.
  assert.ok(quality.ratio(...PHONE) >= before - 0.5);
});

it("settles for 60 Hz instead of trading below 1.25x for a faster refresh", () => {
  const quality = fresh();
  feed(quality, 1, () => 1 / 120);
  assert.equal(quality.budget, 1 / 120);
  // Alternating one- and two-vsync frames: too slow for 120 Hz at any useful size.
  feed(quality, 1.7, (n) => (n % 2 ? 2 : 1) / 120);
  assert.equal(quality.budget, 1 / 60);
  assert.equal(quality.ratio(...PHONE), 1.25);
  assert.ok(quality.shouldSkipFrame(1 / 120));
  assert.ok(!quality.shouldSkipFrame(1 / 60));
  assert.ok(!quality.shouldSkipFrame(1 / 90));
  // The fallback holds for a while even though short frames keep arriving...
  feed(quality, 10, () => 1 / 120);
  assert.equal(quality.budget, 1 / 60);
  // ...and then chases the panel again.
  feed(quality, 6, () => 1 / 120);
  assert.ok(!quality.shouldSkipFrame(1 / 120));
  assert.equal(quality.budget, 1 / 120);
});

it("sheds resolution on a slow phone that misses a tenth of its frames", () => {
  const quality = fresh();
  // Fill-bound: every tenth frame misses until the buffer is below 1x.
  for (let t = 0, n = 0; t < 6; n++) {
    const dt = (quality.ratio(...PHONE) >= 1 && n % 10 === 0 ? 2 : 1) / 60;
    t += dt;
    quality.observe(dt);
  }
  assert.equal(quality.ratio(...PHONE), 0.85);
});

it("puts the resolution back when shedding pixels does not help", () => {
  const quality = fresh();
  feed(quality, 20, () => 1 / 60);
  const sharp = quality.ratio(...PHONE);
  // Script-bound: every other frame misses whatever the buffer size.
  feed(quality, 4.2, (n) => (n % 2 ? 2 : 1) / 60);
  assert.equal(quality.ratio(...PHONE), sharp);
  // And it stops trying for a while.
  assert.equal(
    feed(quality, 12, (n) => (n % 2 ? 2 : 1) / 60),
    0,
  );
  assert.equal(quality.ratio(...PHONE), sharp);
});

it("only takes steps that change the buffer or the shadow tier", () => {
  const twoX: Panel = [375, 667, 2, 8192];
  const quality = new RenderQuality();
  quality.ratio(...twoX);
  feed(quality, 1.6, () => 1 / 60, twoX);
  const climbs = feed(quality, 60, () => 1 / 60, twoX);
  // 1.25x -> 1.5x -> 2x with the high shadow tier, and no climbs past the panel.
  assert.equal(climbs, 2);
  assert.equal(quality.level, 5);
  assert.equal(
    feed(quality, 0.85, () => 2 / 60, twoX),
    1,
  );
  assert.equal(quality.ratio(...twoX), 1.5);
});

it("backs off before retrying a level that just failed", () => {
  const quality = fresh();
  // Holds 1.5x; 2x misses every other frame.
  let changes = 0;
  for (let t = 0; t < 60;) {
    const dt = quality.ratio(...PHONE) > 1.5 ? 2 / 60 : 1 / 60;
    t += dt;
    if (quality.observe(dt)) changes++;
  }
  // 1.25 -> 1.5, then probes of 2x at growing intervals: 3 + 6 + 12 + 24 s.
  assert.ok(changes <= 9, `changed ${changes} times`);
  assert.equal(quality.ratio(...PHONE), 1.5);
});

it("holds its buffer size through a long ride with periodically stalled frames", () => {
  const quality = fresh();
  const changes = feed(quality, 180, (frame) => (frame % 120 === 0 ? 0.22 : 1 / 60));
  assert.equal(changes, 0);
  feed(quality, 14, () => 1 / 60);
  assert.ok(quality.ratio(...PHONE) > 1.25);
});

it("keeps the smaller buffer when it raises a sub-30 Hz frame rate", () => {
  const quality = fresh();
  // Fill-bound: 45 ms of GPU work at 1.25x, scaled by pixel count and
  // rounded up to whole 60 Hz refreshes. Every frame misses until 0.7x, so
  // misses per second rise from 20 to 30 as the buffer shrinks.
  let changes = 0;
  for (let t = 0; t < 180;) {
    const scale = quality.ratio(...PHONE);
    const dt = Math.ceil((0.045 * (scale / 1.25) ** 2) / (1 / 60) - 1e-9) / 60;
    t += dt;
    if (quality.observe(dt)) changes++;
  }
  assert.ok(quality.ratio(...PHONE) <= 0.85, `ended at ${quality.ratio(...PHONE)}x`);
  // Three steps down, then only backed-off probes of the next level up
  // (after 6, 12, 24, 48 and 48 s), each undone by one step.
  assert.ok(changes <= 13, `changed ${changes} times`);
});
