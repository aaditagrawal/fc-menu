import { APRON, CAUSEWAYS, causewayAt, crest } from "../world/beachRoutes";
import { PILLARS, RAILS, SPAWNS, type Rail } from "../world/features";
import { heightAt, normalAt, plateAt, trayInset } from "../world/surface";
import { TABLE, TRAY } from "../world/tray";
import { shoreRadius } from "../world/shoreline";
import type { TrailHit } from "../world/trail";

export const STEP = 1 / 120;
const GRAVITY = 23;
const CRUISE = 13;
export const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
export const controls = () => ({ steer: 0, push: 0, jump: false, trick: false, load: false });
type Input = ReturnType<typeof controls>;

// An easy circuit along the open well, dipping through the two bowl banks.
const LINE = [
  [-14, -8],
  [-3, -15],
  [15, -17],
  [25, -6],
  [24, 10],
  [15, 17],
  [0, 16],
  [-15, 12],
  [-24, 3],
  [-23, -9],
] as const;
const BEACH_LINE = [
  [-50, 20],
  [-53, -22],
  [-39, -49],
  [-18, -49],
  [-9, -56],
  [15, -50],
  [43, -34],
  [68, -21],
  [70, 0],
  [70, 28],
  [50, 32],
  [31, 36],
  [4, 48],
  [-27, 43],
] as const;
// The level strip meets the lip at deck height. The shoulders taper into sand.
function onSpine(x: number, z: number) {
  const ramp = causewayAt(x, z);
  return (
    !!ramp && Math.abs((x - ramp.x) * ramp.nz - (z - ramp.z) * ramp.nx) <= APRON.ridingHalfWidth
  );
}
const angleDelta = (from: number, to: number) =>
  Math.atan2(Math.sin(to - from), Math.cos(to - from));
/** Clearance kept between a prop's solid footprint and the wheel. */
const PROP_CLEARANCE = 0.38;
/** How far below a prop's top a wheel may sit and still count as on it. */
const PROP_TOP_SLACK = 0.02;
/** Seconds for a caught rail to pull the wheels onto its line. */
const RAIL_SETTLE = 0.035;
/** The bike stays on dry sand this far inside the waterline. */
const SHORE_MARGIN = 1;

/**
 * Top of a low prop (sand mound, basket, canoe) under (x, z) that a rider at
 * height `y` is already above, or -Infinity. A rider who drops onto a prop
 * lands on it instead of being shoved out of its side.
 */
export function propTopAt(x: number, z: number, y: number) {
  let top = -Infinity;
  for (const pillar of PILLARS) {
    if (pillar.top <= top || y < pillar.top - PROP_TOP_SLACK) continue;
    const reach = pillar.radius + PROP_CLEARANCE;
    const dx = x - pillar.x,
      dz = z - pillar.z;
    if (dx * dx + dz * dz < reach * reach) top = pillar.top;
  }
  return top;
}
/** What the wheels rest on at (x, z) for a rider at height `y`: ground or a prop top. */
export function supportAt(x: number, z: number, y: number) {
  return Math.max(heightAt(x, z), propTopAt(x, z, y));
}

export class Rider {
  x = 0;
  y = 0;
  z = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  heading = 0;
  lean = 0;
  flip = 0; // Handlebar spin time remaining.
  backflip = 0; // Fraction of a complete rider-and-bike rotation.
  private flipDuration = 0;
  grab = false;
  grounded = true;
  squash = 0;
  boost = 0;
  surge = 0;
  charge = 0;
  score = 0;
  combo = 0;
  multiplier = 1;
  trick = "";
  labelTime = 0;
  event: "" | "pop" | "land" | "rail" | "pump" | "trick" = "";
  landing = 0;
  rail: Rail | null = null;
  normal: [number, number, number] = [0, 1, 0];
  private railLock = 0;
  // Gap from the wheel to the rail line when it was caught; closes over a few ticks.
  private railSettle: [number, number, number] = [0, 0, 0];
  private bankTime = 0;
  private chainTime = 0;
  private chainHits = 0;
  private airTime = 0;
  private airPoints = 0;
  private wasJump = false;
  private wasTrick = false;
  private jumpBuffer = 0;
  private coyote = 0;
  private manualTime = 0;
  private guideBlend = 1;
  private waypoint = 0;
  private route: readonly (readonly [number, number])[] = LINE;
  private coastSide = 1;
  private tour = false;
  private entry: (typeof CAUSEWAYS)[number] | null = null;

  private home = SPAWNS[0];

  get speed() {
    return Math.hypot(this.vx, this.vz);
  }
  award(points: number) {
    this.multiplier = Math.min(5, 1 + Math.floor(this.chainHits / 2));
    const earned = points * this.multiplier;
    this.score += earned;
    this.combo += earned;
    this.chainTime = 3.5;
    this.chainHits++;
  }
  collect(hit: TrailHit) {
    this.award(hit === "lap" ? 300 : hit === "gate" ? 100 : 125);
    this.surge = hit === "lap" ? 1.25 : hit === "gate" ? 0.85 : 0.6;
  }
  teleport(x: number, z: number) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    const radius = Math.hypot(x, z);
    const scale = Math.min(1, (shoreRadius(Math.atan2(z, x)) - 8) / Math.max(radius, 1));
    this.x = x * scale;
    this.z = z * scale;
    this.coastSide = 1;
    this.route = plateAt(this.x, this.z) ? LINE : BEACH_LINE;
    this.y = heightAt(this.x, this.z);
    normalAt(this.x, this.z, this.normal);
    this.vx = this.vy = this.vz = 0;
    this.backflip = this.flipDuration = 0;
    this.flip = this.lean = this.squash = this.labelTime = this.boost = this.bankTime = 0;
    this.charge = this.surge = 0;
    this.guideBlend = 1;
    this.jumpBuffer = this.railLock = this.manualTime = 0;
    this.coyote = 0.14;
    this.combo = this.chainTime = this.chainHits = this.airTime = this.airPoints = this.landing = 0;
    this.multiplier = 1;
    this.trick = "";
    this.rail = this.entry = null;
    this.railSettle.fill(0);
    this.grounded = true;
    this.grab = this.wasJump = this.wasTrick = false;
    this.waypoint = this.closestWaypoint();
  }
  respawn(nearest = false) {
    if (!nearest) this.score = 0;
    const spawn = nearest ? this.home : SPAWNS[0];
    this.teleport(nearest ? spawn.x : -17.5, nearest ? spawn.z : 17);
    this.home = spawn;
    this.heading = nearest ? spawn.heading : -0.06;
    this.vx = Math.sin(this.heading) * CRUISE * 0.72;
    this.vz = -Math.cos(this.heading) * CRUISE * 0.72;
    this.tour = true;
    if (!nearest) this.waypoint = 0;
  }
  private closestWaypoint() {
    let distance = Infinity;
    let next = 0;
    for (let i = 0; i < this.route.length; i++) {
      const a = this.route[i],
        b = this.route[(i + 1) % this.route.length];
      const dx = b[0] - a[0],
        dz = b[1] - a[1];
      const t = clamp(((this.x - a[0]) * dx + (this.z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
      const d = Math.hypot(this.x - a[0] - t * dx, this.z - a[1] - t * dz);
      if (d < distance) {
        distance = d;
        next = (i + 1) % this.route.length;
      }
    }
    return next;
  }
  private steer(control: number) {
    const dx = Math.abs(this.x) - TRAY.halfWidth,
      dz = Math.abs(this.z) - TRAY.halfDepth;
    const route = dx > 2 || dz > 2 ? BEACH_LINE : dx < -3 && dz < -3 ? LINE : this.route;
    if (route !== this.route) {
      this.route = route;
      this.waypoint = this.closestWaypoint();
      this.guideBlend = 0;
    }
    if (Math.abs(control) > 0.04) {
      this.manualTime = 2.2;
      this.guideBlend = 0;
      return control;
    }
    if (this.manualTime > 0) {
      this.manualTime -= STEP;
      if (this.manualTime <= 0) this.waypoint = this.closestWaypoint();
      return 0;
    }
    if (!this.tour) return 0;
    const ramp = causewayAt(this.x, this.z);
    if (ramp && Math.abs(this.vx * ramp.nx + this.vz * ramp.nz) > 0.55 * this.speed) {
      const direction = Math.sign(this.vx * ramp.nx + this.vz * ramp.nz);
      return clamp(
        angleDelta(this.heading, Math.atan2(direction * ramp.nx, -direction * ramp.nz)) * 1.2,
        -0.45,
        0.45,
      );
    }
    this.guideBlend = Math.min(1, this.guideBlend + STEP / 0.9);
    let target = this.route[this.waypoint];
    if (Math.hypot(target[0] - this.x, target[1] - this.z) < 10) {
      this.waypoint = (this.waypoint + 1) % this.route.length;
      target = this.route[this.waypoint];
    }
    const desired = Math.atan2(target[0] - this.x, this.z - target[1]);
    return clamp(angleDelta(this.heading, desired) * 1.7, -0.85, 0.85) * this.guideBlend;
  }
  // Bank onto the wet-sand contour while there is still room to turn.
  private shoreSteer(steer: number) {
    if (Math.abs(this.x) < TABLE.halfWidth * 0.64 && Math.abs(this.z) < TABLE.halfDepth * 0.64)
      return steer;
    const a = Math.atan2(this.z, this.x);
    const radius = shoreRadius(a);
    const clearance = radius - Math.hypot(this.x, this.z);
    const reach = 9 + this.speed * 1.15;
    if (clearance > reach) return steer;
    const gradient = (shoreRadius(a + 0.01) - shoreRadius(a - 0.01)) / (0.02 * radius);
    const outward = a - Math.atan(gradient);
    const sx = Math.sin(this.heading),
      sz = -Math.cos(this.heading);
    const nx = Math.cos(outward),
      nz = Math.sin(outward);
    const cross = sz * nx - sx * nz;
    if (Math.abs(cross) > 0.35) this.coastSide = Math.sign(cross);
    else if (clearance > reach * 0.75 && Math.abs(steer) > 0.15) this.coastSide = Math.sign(steer);
    if (sx * nx + sz * nz < -0.4) return steer;
    const weight = clamp((reach - clearance) / (reach * 0.58), 0, 1);
    const direction = outward + this.coastSide * (Math.PI / 2 + 0.29);
    const correction = clamp(angleDelta(this.heading, direction + Math.PI / 2) * 2.6, -1.25, 1.25);
    return steer + (correction - steer) * weight * weight * (3 - 2 * weight);
  }
  private launch(lift: number) {
    this.grounded = false;
    this.charge = 0;
    this.bankTime = 0;
    this.coyote = this.jumpBuffer = 0;
    this.vy = lift;
    this.trick = "Bunny hop";
    this.labelTime = 0.9;
    this.event = "pop";
  }
  private catchRail() {
    if (this.railLock > 0 || this.vy > 2) return;
    for (const rail of RAILS) {
      const [x, y, z] = rail.from;
      const dx = rail.to[0] - x,
        dy = rail.to[1] - y,
        dz = rail.to[2] - z;
      const len = Math.hypot(dx, dz);
      const t = ((this.x - x) * dx + (this.z - z) * dz) / (len * len);
      const along = (this.vx * dx + this.vz * dz) / len;
      if (
        t < 0 ||
        t > 1 ||
        Math.abs(along) < Math.max(2, this.speed * 0.66) ||
        Math.hypot(this.x - x - t * dx, this.z - z - t * dz) > 0.85 ||
        Math.abs(this.y - y - t * dy) > 0.55
      )
        continue;
      this.rail = rail;
      // Catching can be up to 0.85 m off the line. Slide onto it rather than
      // jumping there in a single tick.
      this.railSettle[0] = this.x - (x + dx * t);
      this.railSettle[1] = this.y - (y + dy * t);
      this.railSettle[2] = this.z - (z + dz * t);
      this.vx = (along * dx) / len;
      this.vz = (along * dz) / len;
      this.vy = (along * dy) / len;
      this.heading = Math.atan2(this.vx, -this.vz);
      this.backflip = this.flipDuration = 0;
      this.flip = 0;
      this.grab = false;
      this.trick = "Double peg";
      this.labelTime = 1.1;
      this.event = "rail";
      this.award(70 + this.airPoints);
      this.airTime = this.airPoints = 0;
      break;
    }
  }
  private grind() {
    if (!this.rail) return;
    const rail = this.rail;
    const settle = this.railSettle,
      close = 1 - Math.exp(-STEP / RAIL_SETTLE);
    this.x += this.vx * STEP - settle[0] * close;
    this.y += this.vy * STEP - settle[1] * close;
    this.z += this.vz * STEP - settle[2] * close;
    for (let i = 0; i < 3; i++) settle[i] *= 1 - close;
    const along = this.vx * (rail.to[0] - rail.from[0]) + this.vz * (rail.to[2] - rail.from[2]);
    const end = along > 0 ? rail.to : rail.from;
    if (this.jumpBuffer > 0 || (end[0] - this.x) * this.vx + (end[2] - this.z) * this.vz <= 0) {
      this.rail = null;
      this.railSettle.fill(0);
      this.railLock = 0.45;
      this.launch(this.jumpBuffer > 0 ? 11.5 : 4);
    } else this.y = Math.max(this.y, heightAt(this.x, this.z));
  }
  private avoidPillars() {
    // The canoe is a chain of overlapping circles and the fish baskets touch.
    // Clearing one circle can push the wheel into its neighbour, so repeat
    // until the wheel is clear and respond once to the combined contact.
    let hitX = 0,
      hitZ = 0;
    for (let pass = 0; pass < 4; pass++) {
      let pushed = false;
      for (const pillar of PILLARS) {
        // A rider at or above the top rides over it; see propTopAt.
        if (this.y >= pillar.top - PROP_TOP_SLACK) continue;
        const dx = this.x - pillar.x,
          dz = this.z - pillar.z;
        const radius = pillar.radius + PROP_CLEARANCE;
        if (Math.abs(dx) >= radius || Math.abs(dz) >= radius) continue;
        const d = Math.hypot(dx, dz);
        if (d >= radius) continue;
        const nx = d > 0 ? dx / d : 1,
          nz = d > 0 ? dz / d : 0;
        this.x = pillar.x + nx * radius;
        this.z = pillar.z + nz * radius;
        hitX += nx;
        hitZ += nz;
        pushed = true;
      }
      if (!pushed) break;
    }
    const length = Math.hypot(hitX, hitZ);
    if (!length) return;
    const nx = hitX / length,
      nz = hitZ / length;
    const into = this.vx * nx + this.vz * nz;
    if (into >= 0) return;
    const speed = this.speed;
    const tangent = this.vx * -nz + this.vz * nx >= 0 ? 1 : -1;
    // A square hit costs 15% of the speed. Staying in contact while sliding
    // round a prop costs almost nothing, so a rider cannot stall against it.
    const keep = (1 - 0.15 * Math.min(1, -into / Math.max(speed, 1e-6))) * speed;
    this.vx = (nx * 0.24 - nz * tangent) * keep;
    this.vz = (nz * 0.24 + nx * tangent) * keep;
    this.heading = Math.atan2(this.vx, -this.vz);
  }
  // The play area ends at the wet sand. Glance along the waterline instead of
  // riding or flying out over the sea.
  private holdShore() {
    const a = Math.atan2(this.z, this.x);
    const radius = shoreRadius(a) - SHORE_MARGIN;
    const distance = Math.hypot(this.x, this.z);
    if (distance <= radius) return;
    const gradient = (shoreRadius(a + 0.01) - shoreRadius(a - 0.01)) / (0.02 * radius);
    const outward = a - Math.atan(gradient);
    const nx = Math.cos(outward),
      nz = Math.sin(outward);
    this.x = Math.cos(a) * radius;
    this.z = Math.sin(a) * radius;
    const out = this.vx * nx + this.vz * nz;
    if (out <= 0) return;
    const tx = -nz,
      tz = nx;
    const along = this.vx * tx + this.vz * tz;
    const glide = Math.max(Math.abs(along), this.speed * 0.45) * (Math.sign(along) || 1);
    this.vx = glide * tx;
    this.vz = glide * tz;
    this.heading = Math.atan2(this.vx, -this.vz);
  }
  /** Heading that points from the beach straight into the tray wall nearest (x, z). */
  private wallHeading() {
    const gx = trayInset(this.x + 0.05, this.z) - trayInset(this.x - 0.05, this.z);
    const gz = trayInset(this.x, this.z + 0.05) - trayInset(this.x, this.z - 0.05);
    return Math.atan2(gx, -gz);
  }
  // A rider who heads for a bare lip from the beach wants the plate. Swing
  // wide enough to meet the nearest causeway square on, then roll up its spine.
  private rimSteer(steer: number) {
    if (this.manualTime > 0) {
      this.entry = null;
      return steer;
    }
    const inset = trayInset(this.x, this.z);
    // Carry the line past the lip so the beach route cannot turn the bike
    // straight back out, then hand the guide to the plate circuit.
    if (this.entry && inset > 5) {
      this.route = LINE;
      this.waypoint = this.closestWaypoint();
      this.guideBlend = 0;
    }
    if (inset > 5 || inset < -22) this.entry = null;
    if ((!this.entry && inset >= 0) || inset < -22 || this.y > crest + 0.6) return steer;
    const aheadX = this.x + this.vx * 0.75,
      aheadZ = this.z + this.vz * 0.75;
    const bonk =
      inset < 0 &&
      inset > -11 &&
      this.y <= TRAY.rimHeight &&
      trayInset(aheadX, aheadZ) >= 0 &&
      !onSpine(this.x, this.z) &&
      !onSpine(aheadX, aheadZ);
    if (bonk) this.entry ??= this.nearestEntrance();
    const ramp = this.entry;
    if (!ramp) return steer;
    const along = (this.x - ramp.x) * ramp.nx + (this.z - ramp.z) * ramp.nz,
      across = (this.x - ramp.x) * ramp.nz - (this.z - ramp.z) * ramp.nx;
    // Hold a turning circle of room off the lip until the bike is in the
    // spine's mouth, then aim a few metres up the crown.
    const radius = clamp(this.speed * 0.65, 5.6, 12.6);
    const off = Math.abs(across) - 3.5;
    const goal = Math.max(along - 6, off > 0 ? Math.min(off, radius) : Math.max(off * 3, -radius));
    let desired = Math.atan2(ramp.x + goal * ramp.nx - this.x, this.z - ramp.z - goal * ramp.nz);
    let turn = angleDelta(this.heading, desired);
    // Beside the wall, the line to the causeway can cut across a rounded
    // corner, and a bike already running along the wall can be turned back
    // through it. Either way the lip glances it back every few ticks and it
    // grinds along at half speed. Aim along the wall instead, and swing out
    // over the open beach rather than turn through it. A bike meeting the
    // wall nearly square still glances toward the causeway.
    if (inset > -3 && !onSpine(this.x, this.z)) {
      const wall = this.wallHeading();
      const offWall = angleDelta(wall, desired);
      if (Math.abs(offWall) < Math.PI / 2 + 0.06)
        desired = wall + (Math.sign(offWall) || 1) * (Math.PI / 2 + 0.06);
      turn = angleDelta(this.heading, desired);
      const toWall = angleDelta(this.heading, wall);
      if (
        Math.abs(toWall) > Math.PI / 3 &&
        Math.sign(toWall) === Math.sign(turn) &&
        Math.abs(toWall) < Math.abs(turn)
      )
        turn -= Math.sign(turn) * 2 * Math.PI;
    }
    return clamp(turn * 2, -1, 1);
  }
  // The causeway a bike at the wall should make for. One behind it counts
  // double: the wall glances a bike along its line of travel, so turning back
  // costs a loop out over the beach.
  private nearestEntrance() {
    const cost = (ramp: (typeof CAUSEWAYS)[number]) => {
      const dx = ramp.x - this.x,
        dz = ramp.z - this.z;
      return Math.hypot(dx, dz) * (dx * this.vx + dz * this.vz < 0 ? 2 : 1);
    };
    return CAUSEWAYS.reduce((a, b) => (cost(a) <= cost(b) ? a : b));
  }
  private pumpBank() {
    const [nx, ny, nz] = this.normal;
    const slope = -(this.vx * nx + this.vz * nz) / Math.max(0.2, ny * this.speed);
    const landing = this.event === "land" && this.squash > 0.32 && slope < -0.24;
    const bottom = this.bankTime > 0.13 && slope > -0.12;
    if ((landing || bottom) && this.boost === 0 && this.speed > 6) {
      this.boost = 1;
      this.squash = Math.max(this.squash, 0.62);
      this.trick = "Pump";
      this.labelTime = 0.85;
      this.event = "pump";
      this.award(35);
      this.bankTime = 0;
    } else if (slope < -0.24) this.bankTime += STEP;
    else if (slope > -0.12) this.bankTime = 0;
  }
  tick(input: Input, jumpPulse = false) {
    this.event = "";
    this.landing = 0;
    this.chainTime = Math.max(0, this.chainTime - STEP);
    if (this.chainTime === 0 && this.chainHits > 0) {
      this.combo = this.chainHits = 0;
      this.multiplier = 1;
    }
    this.labelTime = Math.max(0, this.labelTime - STEP);
    this.railLock -= STEP;
    this.boost = Math.max(0, this.boost - STEP / 1.25);
    this.surge = Math.max(0, this.surge - STEP / 0.8);
    this.squash = Math.max(0, this.squash - 4.5 * STEP);
    if ((this.grounded || this.rail) && input.load)
      this.charge = Math.min(1, this.charge + STEP / 0.53);
    const tap = jumpPulse || (input.jump && !this.wasJump);
    // A late tap queues the next hop. Earlier taps have time for an airborne trick.
    const airTrick =
      tap &&
      !this.grounded &&
      !this.rail &&
      this.coyote <= 0 &&
      this.y + this.vy * 0.18 - 0.5 * GRAVITY * 0.18 ** 2 >
        heightAt(this.x + this.vx * 0.18, this.z + this.vz * 0.18);
    this.jumpBuffer = tap && !airTrick ? 0.18 : Math.max(0, this.jumpBuffer - STEP);
    const trick = input.trick && !this.wasTrick;
    this.wasJump = input.jump;
    this.wasTrick = input.trick;
    if (this.rail) {
      this.grind();
      return;
    }
    const steer = this.shoreSteer(this.rimSteer(this.steer(input.steer)));
    this.lean += (steer - this.lean) * 8 * STEP;
    const oldSpeed = this.speed;
    if (oldSpeed > 0.1) this.heading = Math.atan2(this.vx, -this.vz);
    this.heading += this.lean * (this.grounded ? 2.15 : 1.7) * STEP;
    const sx = Math.sin(this.heading),
      sz = -Math.cos(this.heading);
    const desired =
      CRUISE +
      5.4 * this.boost +
      3.7 * this.surge +
      Math.max(0, input.push) * 5 -
      Math.max(0, -input.push) * 7;
    let speed = oldSpeed;
    if (this.grounded) {
      const [nx, ny, nz] = this.normal;
      const slope = clamp(-(nx * sx + nz * sz) / Math.max(0.08, ny), -2.5, 2.5);
      speed +=
        (desired - clamp(slope * 2.7, -3.5, 3.5) - oldSpeed) * STEP * (1.45 + 2.8 * this.boost);
      this.vy = slope * speed;
      this.coyote = 0.14;
    } else this.coyote = Math.max(0, this.coyote - STEP);
    this.vx = sx * speed;
    this.vz = sz * speed;
    const pumpRelease =
      this.grounded &&
      tap &&
      this.charge > 0.35 &&
      ((this.bankTime > 0.09 &&
        heightAt(this.x + this.vx * 0.17, this.z + this.vz * 0.17) >
          this.y - this.speed * 0.17 * 0.28) ||
        (this.boost > 0.83 && this.boost <= 1));
    if (pumpRelease) {
      this.boost = 1.55;
      this.squash = 0.85;
      this.charge = this.jumpBuffer = this.bankTime = 0;
      this.trick = "Pump";
      this.labelTime = 0.9;
      this.event = "pump";
      this.award(85);
    } else if (this.jumpBuffer > 0 && this.coyote > 0)
      this.launch(11.8 + 4.25 * this.charge + clamp(this.vy * 0.3, 0, 4));

    if (!this.grounded) {
      this.airTime += STEP;
      this.vy -= GRAVITY * STEP;
      if (airTrick && !this.flipDuration && !this.grab && !this.flip) {
        // Finish before touchdown on a rising bank as well as on the flat.
        let duration = 0.58;
        for (let t = 0.18; t < duration; t += 0.04) {
          if (
            this.y + this.vy * t - 0.5 * GRAVITY * t * t <=
            heightAt(this.x + this.vx * t, this.z + this.vz * t)
          ) {
            duration = t - 0.04;
            break;
          }
        }
        this.flipDuration = duration;
        this.trick = "Backflip";
        this.labelTime = 1;
        this.event = "trick";
      }
      if (this.flipDuration) {
        this.backflip = Math.min(1, this.backflip + STEP / this.flipDuration);
        if (this.backflip === 1) {
          this.airPoints += 180;
          this.backflip = this.flipDuration = 0;
        }
      }
      if (trick && !this.flipDuration && !this.flip && !this.grab) {
        this.grab = input.push > 0.35 || Math.abs(input.steer) > 0.55;
        this.flip = this.grab ? 0 : 0.42;
        this.trick = this.grab ? "Tabletop" : "Barspin";
        this.labelTime = 1;
        this.event = "trick";
        if (this.grab) this.airPoints += 90;
      }
      if (this.flip > 0 && this.flip <= STEP) this.airPoints += 100;
      this.flip = Math.max(0, this.flip - STEP);
    }
    const nextX = this.x + this.vx * STEP,
      nextZ = this.z + this.vz * STEP;
    // A rider below a bare lip glances along its wall. Only a cleared lip
    // or a continuously rising apron can carry the wheels onto the deck.
    if (
      trayInset(this.x, this.z) < 0 &&
      trayInset(nextX, nextZ) >= 0 &&
      heightAt(nextX, nextZ) > this.y + 0.32
    ) {
      const nx = trayInset(nextX + 0.05, nextZ) - trayInset(nextX - 0.05, nextZ);
      const nz = trayInset(nextX, nextZ + 0.05) - trayInset(nextX, nextZ - 0.05);
      const length = Math.hypot(nx, nz) || 1,
        tx = nz / length,
        tz = -nx / length;
      const tangent = this.vx * tx + this.vz * tz;
      const ramp = this.entry ?? this.nearestEntrance();
      const side =
        Math.abs(tangent) > 1
          ? Math.sign(tangent)
          : Math.sign((ramp.x - this.x) * tx + (ramp.z - this.z) * tz) || 1;
      const glide = Math.max(this.speed * 0.45, Math.abs(tangent)) * side;
      this.vx = glide * tx;
      this.vz = glide * tz;
      this.heading = Math.atan2(this.vx, -this.vz);
      // The guide makes for the causeway the glance is now carrying it toward.
      if (this.entry) this.entry = this.nearestEntrance();
      this.x += this.vx * STEP;
      this.z += this.vz * STEP;
      // A tangent taken at the predicted contact can end just inside a rounded
      // corner. Keep the wheel on the beach side before sampling ground height.
      const overlap = trayInset(this.x, this.z) + 0.025;
      if (overlap > 0) {
        this.x -= (nx / length) * overlap;
        this.z -= (nz / length) * overlap;
      }
    } else {
      this.x = nextX;
      this.z = nextZ;
    }
    this.avoidPillars();
    this.holdShore();
    const floor = heightAt(this.x, this.z);
    const prop = propTopAt(this.x, this.z, this.y);
    const ground = Math.max(floor, prop);
    const nextY = this.y + this.vy * STEP;
    if (this.grounded && nextY - ground > 0.035) {
      this.grounded = false;
      this.bankTime = 0;
      this.vy = clamp(this.vy, -5, 12);
    }
    this.y = this.grounded ? ground : Math.max(ground, nextY);
    if (!this.grounded) {
      this.catchRail();
      if (!this.rail && nextY <= ground) {
        this.grounded = true;
        this.contactNormal(prop > floor);
        const [nx, ny, nz] = this.normal;
        const impact = Math.max(0, -(this.vx * nx + this.vy * ny + this.vz * nz));
        this.squash = clamp(impact / 13, 0.1, 1);
        if (this.airTime > 0.15) {
          this.landing = this.squash;
          this.award(10 + 5 * Math.round(Math.min(2, this.airTime) * 4) + this.airPoints);
        }
        this.airTime = this.airPoints = 0;
        this.backflip = this.flipDuration = 0;
        this.flip = 0;
        this.grab = false;
        this.event = "land";
      }
    }
    if (this.grounded) {
      this.contactNormal(prop > floor);
      this.pumpBank();
    }
  }
  private contactNormal(onProp: boolean) {
    if (!onProp) normalAt(this.x, this.z, this.normal);
    else {
      this.normal[0] = this.normal[2] = 0;
      this.normal[1] = 1;
    }
  }
}
