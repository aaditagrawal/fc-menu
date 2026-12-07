import { BOWLS } from "../world/tray";

// A bowl rings once the wheels settle on its wall, and stays occupied until
// the rider climbs back over its lip. The gap between the two radii keeps a
// carve along the coping from ringing the same bowl twice.
const ENTER = 0.9,
  LEAVE = 0.3;

export class BowlCircuit {
  readonly visited = new Set<number>();
  laps = 0;
  private occupied = -1;

  reset() {
    this.visited.clear();
    this.occupied = -1;
    this.laps = 0;
  }

  enter(x: number, z: number, grounded: boolean) {
    if (this.occupied >= 0) {
      const held = BOWLS[this.occupied];
      if ((x - held.x) ** 2 + (z - held.z) ** 2 < (held.radius + LEAVE) ** 2) return;
      this.occupied = -1;
    }
    if (!grounded) return;
    let bowl = -1;
    for (let i = 0; i < BOWLS.length; i++) {
      const b = BOWLS[i];
      if ((x - b.x) ** 2 + (z - b.z) ** 2 < (b.radius - ENTER) ** 2) bowl = i;
    }
    if (bowl < 0) return;
    this.occupied = bowl;
    if (this.visited.size === BOWLS.length) this.visited.clear();
    if (this.visited.has(bowl)) return;
    this.visited.add(bowl);
    const complete = this.visited.size === BOWLS.length;
    if (complete) this.laps++;
    return { bowl, complete };
  }
}
