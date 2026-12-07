// A missed refresh is more informative than the CPU time spent submitting WebGL commands.
const STEPS = [0.7, 0.85, 1, 1.25, 1.5, 2, 2.5, 3] as const;
const TOP = STEPS.length - 1;
// Above 60 Hz, resolution is only traded down to this level. Past it a steady 60 Hz
// at a sharper buffer looks better than a soft image at a high refresh.
const HIGH_REFRESH_FLOOR = 3;
const WINDOW = 0.8;
const SIXTY = 1 / 60;

/** The rider's moving shadow uses three levels of detail. */
export function shadowTier(level: number) {
  return level <= 1 ? 0 : level >= 5 ? 2 : 1;
}

export class RenderQuality {
  level = 3;
  /** The refresh interval the controller is currently trying to meet, in seconds. */
  budget = SIXTY;
  private ceiling: number = STEPS[TOP];
  private samples = 0;
  private missed = 0;
  private elapsed = 0;
  private quick = 0;
  private quickest = 0;
  private fastRefresh = 0;
  private stable = 0;
  private upgradeDelay = 0;
  // Climbing back into a level that just failed waits 3 s, then 6, 12, 24, 48.
  private failures = new Uint8Array(STEPS.length);
  private hold = 0;
  private paceAtSixty = false;

  // While a confirmed 120 Hz panel recovers, draw on every second refresh.
  // Measure from the last drawn frame so simulation time includes skipped callbacks.
  shouldSkipFrame(elapsed: number) {
    return this.paceAtSixty && this.hold > 0 && elapsed > 0 && elapsed < 0.0095;
  }

  private holdNext = 15;
  // A step down is judged over the two windows after it. `probe` is the miss
  // rate that prompted it, `probeInterval` the mean frame interval at that point,
  // and `peak` the level before a run of steps that bought nothing.
  private probe = -1;
  private probeInterval = 0;
  private probeFrom = 0;
  private probeMissed = 0;
  private probeFrames = 0;
  private probeTime = 0;
  private probeWindows = 0;
  private futile = 0;
  private peak = -1;
  private block = 0;
  private blockNext = 15;
  // Shader compiles and texture uploads make the opening frames unrepresentative.
  private warmup = 1.5;

  observe(dt: number) {
    if (dt < 0.004 || dt > 1) return false;
    if (this.warmup > 0) {
      this.warmup -= dt;
      return false;
    }
    // One long stall can span many refreshes. Give the current buffer time
    // to recover before an upgrade allocates a larger drawing surface.
    this.upgradeDelay = dt > 0.05 ? 8 : Math.max(0, this.upgradeDelay - dt);
    this.hold = Math.max(0, this.hold - dt);
    this.block = Math.max(0, this.block - dt);
    const quick = dt < this.budget * 0.84;
    // Twelve fast frames in a row confirm a faster display straight away.
    this.fastRefresh = quick ? this.fastRefresh + 1 : 0;
    if (this.fastRefresh >= 12 && this.tighten(dt < 0.0095)) return false;
    this.samples++;
    this.elapsed += dt;
    if (quick) this.quick++;
    if (dt < 0.0095) this.quickest++;
    if (dt > this.budget * 1.35) this.missed++;
    if (this.elapsed < WINDOW) return false;
    const fraction = this.missed / this.samples;
    // Each miss is a visible hitch, so judge them per second, not per frame:
    // the same share of misses is twice as many hitches at 120 Hz.
    let rate = this.missed / this.elapsed;
    // A frame pipeline that alternates short and long vsyncs never strings twelve
    // together, yet a quarter of its frames still prove the panel is faster.
    const faster = this.quick >= this.samples * 0.25,
      fastest = this.quickest * 2 >= this.quick;
    const elapsed = this.elapsed;
    let interval = elapsed / this.samples;
    this.probeFrames += this.samples;
    this.restart();
    if (faster && this.tighten(fastest)) return false;
    const fast = this.budget < SIXTY;
    // Nothing arrived on the faster cadence: the panel has dropped to 60 Hz
    // (battery saver, adaptive refresh) or this load can only make every other
    // vsync. Either way, shedding pixels would not buy the faster cadence back.
    if (fast && fraction > 0.95) {
      this.relax();
      return false;
    }
    this.stable = rate < 2 && !this.upgradeDelay ? this.stable + elapsed : 0;
    if (this.probe >= 0) {
      this.probeMissed += rate * elapsed;
      this.probeTime += elapsed;
      // One window can flatter or slander a step; wait for a second.
      if (++this.probeWindows < 2) return false;
      rate = this.probeMissed / this.probeTime;
      interval = this.probeTime / this.probeFrames;
      if (this.judge(rate, interval)) return true;
    }
    if (rate > 5) {
      if (fast && (this.block || this.level <= this.floor())) {
        this.relax();
        return false;
      }
      const lower = this.lower();
      if (this.block || lower === this.level) return false;
      if (this.peak < 0) this.peak = this.level;
      this.probe = rate;
      this.probeInterval = interval;
      this.probeFrom = this.settle(this.level);
      this.probeMissed = this.probeTime = this.probeFrames = this.probeWindows = 0;
      this.level = lower;
      return true;
    }
    const higher = this.higher();
    if (higher !== this.level && this.stable >= 3 * 2 ** this.failures[higher]) {
      this.stable = 0;
      this.level = higher;
      return true;
    }
    return false;
  }

  ratio(width: number, height: number, dpr: number, maxSize: number) {
    this.ceiling = Math.min(
      dpr,
      3,
      Math.sqrt(6000000 / (width * height)),
      maxSize / Math.max(width, height),
    );
    return this.scale(this.level);
  }

  private scale(level: number) {
    return Math.min(this.ceiling, STEPS[level]);
  }

  // Levels that produce the same buffer and shadow tier are one step. Each move
  // lands on the lowest level of a group, so every transition changes the cost.
  private same(a: number, b: number) {
    return this.scale(a) === this.scale(b) && shadowTier(a) === shadowTier(b);
  }

  private settle(level: number) {
    while (level > 0 && this.same(level - 1, level)) level--;
    return level;
  }

  private lower() {
    const base = this.settle(this.level);
    return base > 0 ? this.settle(base - 1) : base;
  }

  private higher() {
    let level = this.level;
    while (level < TOP && this.same(level + 1, this.level)) level++;
    return level < TOP ? level + 1 : this.level;
  }

  private judge(rate: number, interval: number) {
    // Below half the refresh rate every frame misses, so a step that speeds the
    // frames up adds misses per second. Credit it by the frame interval instead.
    const helped = rate < 5 || rate < this.probe * 0.8 || interval < this.probeInterval * 0.9;
    this.probe = -1;
    if (helped) {
      this.failures[this.probeFrom] = Math.min(4, this.failures[this.probeFrom] + 1);
      this.futile = 0;
      this.peak = -1;
      return false;
    }
    if (++this.futile < 2) return false;
    // Two steps down bought nothing, so frames are bound by script, garbage
    // collection or the compositor rather than pixels. Restore the sharper
    // buffer and stop shedding for a while.
    const peak = this.peak;
    this.futile = 0;
    this.peak = -1;
    this.block = this.blockNext;
    this.blockNext = Math.min(60, this.blockNext * 2);
    if (peak <= this.level) return false;
    this.level = peak;
    this.stable = 0;
    return true;
  }

  private floor() {
    return this.settle(HIGH_REFRESH_FLOOR);
  }

  private tighten(fastest: boolean) {
    this.fastRefresh = 0;
    const budget = fastest ? 1 / 120 : 1 / 90;
    if (budget >= this.budget || this.hold || this.level < this.floor()) return false;
    this.retarget(budget);
    return true;
  }

  private relax() {
    this.paceAtSixty = this.budget === 1 / 120;
    this.retarget(SIXTY);
    // Each fallback waits longer before chasing a fast refresh again, so scenes
    // that straddle the budget do not flip the cadence back and forth.
    this.hold = this.holdNext;
    this.holdNext = Math.min(120, this.holdNext * 2);
  }

  // Failures measured against one refresh say nothing about another.
  private retarget(budget: number) {
    this.budget = budget;
    this.stable = 0;
    this.fastRefresh = 0;
    this.failures.fill(0);
    this.probe = this.peak = -1;
    this.futile = 0;
    this.restart();
  }

  private restart() {
    this.elapsed = this.samples = this.missed = this.quick = this.quickest = 0;
  }
}
