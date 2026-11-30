import { RenderQuality, shadowTier } from "./renderQuality";
import { floatCourse } from "../world/beachCourse";
import { clearCameraBoom } from "./cameraBoom";
import { rememberRidePose, sampleRidePose } from "./ridePose";
import { BowlCircuit } from "./bowlCircuit";
import { bowlInlays } from "../world/bowlInlays";
import * as THREE from "three";
import type { HudState } from "../contract";
import { cloudPanorama } from "../look/air";
import { sunShadowRange } from "../look/shadowRange";
import { SKY, configureRenderer } from "../look/stage";
import { buildWorld } from "../world/build";
import { buildCoast } from "../world/coast";
import { PILLARS } from "../world/features";
import { zoneAt } from "../world/surface";
import { Rider, STEP, clamp, controls, supportAt } from "./physics";
import { riderShadow } from "./riderShadow";
import { buildRider } from "./rider";
import { androidSoftwareDisplay } from "./presentation";
import { soundtrack } from "./sound";
import { wake } from "./wake";

export interface Display extends HudState {
  paused: boolean;
  muted: boolean;
}
export const initialHud: Display = {
  score: 0,
  combo: 0,
  multiplier: 1,
  trick: "",
  timeLeft: null,
  speed: 0,
  best: 0,
  phase: "title",
  paused: false,
  muted: false,
};
export function boot(canvas: HTMLCanvasElement, onHud: (state: Display) => void) {
  const touch = window.matchMedia("(pointer: coarse)").matches;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  const softwareDisplay = androidSoftwareDisplay(renderer);
  configureRenderer(renderer);
  const quality = new RenderQuality();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog("#e6cfd2", 75, 335);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const clouds = cloudPanorama();
  const world = buildWorld(clouds, Math.min(2048, renderer.capabilities.maxTextureSize)),
    coast = buildCoast(),
    riderModel = buildRider(),
    effects = wake(),
    audio = soundtrack(),
    r = new Rider();
  const previousPose = { x: 0, y: 0, z: 0, heading: 0, lean: 0 },
    pose = { ...previousPose };
  const coastRun = floatCourse();
  scene.add(coastRun.floats);
  const circuit = new BowlCircuit(),
    inlays = bowlInlays();
  scene.add(inlays.mesh, world.root, coast.root, riderModel.root, effects.root);
  const shadow = riderShadow(riderModel.root, [world.root, coast.root, inlays.mesh]);
  const sun = world.root.children.find(
    (light): light is THREE.DirectionalLight =>
      light instanceof THREE.DirectionalLight && light.castShadow,
  );
  const sunRange = sun ? sunShadowRange(sun, [scene]) : null;
  const camera = new THREE.PerspectiveCamera(60, 1, 0.12, 1100);
  const target = new THREE.Vector3(),
    eye = new THREE.Vector3(),
    look = new THREE.Vector3();
  const hud = { ...initialHud },
    input = controls(),
    virtual = controls(),
    keys = new Set<string>();
  let acc = 0,
    time = 0,
    last = performance.now(),
    frame = 0,
    report = 0,
    sparks = 0;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let arrival = 0;
  let cameraSnap = true,
    heading = 0;
  const jumpEdges: boolean[] = [];
  let jumpDown = false,
    airbornePress = false,
    trickLatch = false,
    needsRender = true;
  let tapSteer = 0,
    tapRemaining = 0;
  let padIndex: number | null = null;
  for (const pad of navigator.getGamepads?.() ?? []) if (pad) padIndex = pad.index;
  const connect = (e: GamepadEvent) => {
    padIndex = e.gamepad.index;
  };
  const disconnect = (e: GamepadEvent) => {
    if (e.gamepad.index === padIndex) padIndex = null;
  };
  window.addEventListener("gamepadconnected", connect);
  window.addEventListener("gamepaddisconnected", disconnect);
  const resize = () => {
    needsRender = true;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (w && h) {
      const ratio = quality.ratio(
        w,
        h,
        window.devicePixelRatio,
        renderer.capabilities.maxTextureSize,
      );
      if (
        canvas.width !== Math.floor(w * ratio) ||
        canvas.height !== Math.floor(h * ratio) ||
        renderer.getPixelRatio() !== ratio
      )
        renderer.setDrawingBufferSize(w, h, ratio);
      const tier = shadowTier(quality.level);
      // The sun map is baked once. Only the moving rider needs a dynamic shadow tier.
      shadow.setSize([128, 192, 384][tier]);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  function resetPose() {
    rememberRidePose(r, previousPose);
    rememberRidePose(r, pose);
    riderModel.update(r, 0, 0, pose, true);
    acc = 0;
    cameraSnap = true;
  }
  r.respawn();
  resetPose();
  const send = () => {
    onHud({ ...hud });
    world.showHud?.(hud);
  };
  function resetInput() {
    keys.clear();
    Object.assign(virtual, controls());
    jumpEdges.length = 0;
    trickLatch = false;
    jumpDown = airbornePress = false;
    r.charge = 0;
    tapRemaining = 0;
  }
  function start(_mode: "run" | "free") {
    resetInput();
    r.respawn();
    resetPose();
    effects.reset();
    circuit.reset();
    coastRun.reset();
    inlays.reset();
    hud.phase = "playing";
    hud.paused = false;
    hud.trick = "";
    hud.score = hud.combo = hud.speed = 0;
    hud.multiplier = 1;
    cameraSnap = true;
    arrival = reducedMotion ? 0 : 1;
    acc = 0;
    last = performance.now();
    send();
  }
  function pause() {
    if (hud.phase !== "playing") return;
    hud.paused = !hud.paused;
    resetInput();
    last = performance.now();
    send();
  }
  function mute() {
    hud.muted = !hud.muted;
    audio.mute(hud.muted);
    if (!hud.muted) unlock();
    send();
  }
  function respawn() {
    arrival = 0;
    r.respawn(true);
    resetPose();
    needsRender = true;
  }
  function queueJumpEdge() {
    const held = virtual.jump || keys.has("Space") || keys.has("ArrowUp");
    if (held !== (jumpEdges.at(-1) ?? jumpDown) && jumpEdges.length < 16) jumpEdges.push(held);
  }
  function press(b: "jump" | "trick" | "grind") {
    if (hud.phase !== "playing" || hud.paused) return;
    if (b === "jump") {
      virtual.jump = true;
      queueJumpEdge();
    }
    if (b === "trick" && !virtual.trick) trickLatch = virtual.trick = true;
  }
  function release(b: "jump" | "trick" | "grind") {
    if (b !== "grind") virtual[b] = false;
    if (b === "jump") queueJumpEdge();
  }
  function cancelJump() {
    jumpEdges.length = 0;
    jumpDown = airbornePress = virtual.jump = false;
    r.charge = 0;
  }
  const handled = new Set([
    "ArrowLeft",
    "ArrowRight",
    "ArrowUp",
    "ArrowDown",
    "KeyA",
    "KeyD",
    "KeyW",
    "KeyS",
    "Space",
    "KeyX",
    "KeyR",
    "Escape",
    "KeyP",
    "Enter",
  ]);
  function steerTap(direction: number) {
    tapSteer = direction;
    tapRemaining = 0.16;
  }
  function keydown(e: KeyboardEvent) {
    if (!handled.has(e.code) || e.altKey || e.ctrlKey || e.metaKey) return;
    if (
      e.target instanceof HTMLElement &&
      (e.target.isContentEditable ||
        e.target.closest("input, textarea, select") ||
        ((e.code === "Enter" || e.code === "Space") && e.target.closest("button, a")))
    )
      return;
    if (hud.phase !== "playing") {
      if (e.code === "Enter" && !e.repeat) {
        e.preventDefault();
        start("free");
      }
      return;
    }
    e.preventDefault();
    if (e.repeat) return;
    if (e.code === "KeyP" || e.code === "Escape") {
      pause();
      return;
    }
    if (hud.paused) return;
    if (e.code === "KeyR") respawn();
    keys.add(e.code);
    if (e.code === "ArrowLeft" || e.code === "KeyA") steerTap(-1);
    if (e.code === "ArrowRight" || e.code === "KeyD") steerTap(1);
    if (e.code === "Space" || e.code === "ArrowUp") queueJumpEdge();
    if (e.code === "KeyX") trickLatch = true;
  }
  const keyup = (e: KeyboardEvent) => {
    keys.delete(e.code);
    if (e.code === "Space" || e.code === "ArrowUp") queueJumpEdge();
  };
  const blur = () => {
    resetInput();
  };
  function visibility() {
    if (document.hidden && !hud.paused) pause();
  }
  function unlock() {
    if (!hud.muted && "AudioContext" in window) audio.unlock();
    window.removeEventListener("pointerup", unlock, true);
    window.removeEventListener("keydown", unlock, true);
  }
  window.addEventListener("pointerup", unlock, true);
  window.addEventListener("keydown", unlock, true);
  document.addEventListener("visibilitychange", visibility);
  window.addEventListener("keydown", keydown);
  window.addEventListener("keyup", keyup);
  window.addEventListener("blur", blur);
  const down = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
  const debug = {
    state: () => ({
      x: r.x,
      y: r.y,
      z: r.z,
      speed: r.speed,
      heading: r.heading,
      trick: r.labelTime > 0 ? r.trick : "",
      boost: r.boost,
      grounded: r.grounded,
      phase: hud.phase,
      score: hud.score,
      combo: hud.combo,
      multiplier: hud.multiplier,
      charge: r.charge,
      bowls: circuit.visited.size,
      laps: circuit.laps,
    }),
    teleport: (x: number, z: number) => {
      arrival = 0;
      r.teleport(x, z);
      resetPose();
    },
    setInput: (v: Partial<ReturnType<typeof controls>>) => {
      if (v.push !== undefined && Number.isFinite(v.push)) virtual.push = clamp(v.push, -1, 1);
      if (v.steer !== undefined && Number.isFinite(v.steer)) virtual.steer = clamp(v.steer, -1, 1);
      if (v.jump !== undefined) {
        if (v.jump) press("jump");
        else release("jump");
      }
      if (v.trick !== undefined) {
        if (v.trick) press("trick");
        else release("trick");
      }
    },
  };
  window.__platePark = debug;
  let lastFocusX = 0,
    lastFocusZ = 0;
  function updateCamera(dt: number) {
    const turn = Math.atan2(Math.sin(pose.heading - heading), Math.cos(pose.heading - heading));
    heading += turn * (cameraSnap ? 1 : 1 - Math.exp(-5.2 * dt));
    const portrait = camera.aspect < 1;
    const sx = Math.sin(heading),
      cz = Math.cos(heading);
    const sweep = arrival * arrival * (3 - 2 * arrival);
    const distance = (portrait ? 5.65 : 5.9) + r.speed * 0.065 + 19 * sweep;
    const side = (portrait ? -1.55 : -2.55) + (portrait ? 7 : 19) * sweep;
    const dx = -sx * distance - cz * side,
      dz = cz * distance - sx * side;
    const support = supportAt(pose.x, pose.z, pose.y);
    const air = Math.max(0, pose.y - support);
    // Let the wheels rise in the frame through a hop. Track the deck with
    // the boom so the approach, apex, and touchdown use the same horizon.
    const followY = pose.y - Math.min(1.45, air * 0.32);
    const riderY = Math.max(followY, support) + 0.9;
    const rise =
      (portrait ? 4.95 : 3.55) +
      (portrait ? 12 : 14) * sweep -
      Math.min(0.95, air * 0.24) -
      (reducedMotion ? 0 : r.squash * 0.34);
    const span = dx * dx + dz * dz;
    let travel = 1;
    for (const prop of PILLARS) {
      const px = prop.x - pose.x,
        pz = prop.z - pose.z;
      const t = (px * dx + pz * dz) / span;
      if (t <= 0 || t > 1.25 || riderY + rise * t > prop.top + 0.4) continue;
      const away = (px - t * dx) ** 2 + (pz - t * dz) ** 2;
      const radius = (prop.radius + 0.32) ** 2;
      if (away < radius)
        travel = Math.min(travel, Math.max(0.32, t - Math.sqrt((radius - away) / span)));
    }
    eye.set(pose.x + dx * travel, riderY + rise * travel, pose.z + dz * travel);
    const lead = 2.2 + Math.max(0, r.speed - 9) * 0.09 + (portrait ? 4 : 5.5) * sweep;
    const gaze = pose.heading + (reducedMotion ? 0 : pose.lean * 0.24);
    const aheadX = pose.x + Math.sin(gaze) * lead,
      aheadZ = pose.z - Math.cos(gaze) * lead;
    const deckRise = clamp(supportAt(aheadX, aheadZ, pose.y) - support, -1.8, 1.8);
    const horizon = (portrait ? 2.7 : 2.5) + (portrait ? 3 : 5) * sweep;
    look.set(aheadX, followY + horizon + deckRise * 0.23, aheadZ);
    const ease = cameraSnap ? 1 : 1 - Math.exp(-12 * dt);
    if (!cameraSnap) {
      camera.position.x += pose.x - lastFocusX;
      camera.position.z += pose.z - lastFocusZ;
      target.x += pose.x - lastFocusX;
      target.z += pose.z - lastFocusZ;
    }
    lastFocusX = pose.x;
    lastFocusZ = pose.z;
    camera.position.lerp(eye, ease);
    clearCameraBoom(pose.x, riderY, pose.z, camera.position);
    target.lerp(look, ease);
    camera.lookAt(target);
    const fov = (portrait ? 75 : 60) + (reducedMotion ? 0 : 3.8 * Math.max(r.boost, r.surge));
    if (Math.abs(fov - camera.fov) > 0.025) {
      camera.fov += (fov - camera.fov) * (cameraSnap ? 1 : 1 - Math.exp(-9 * dt));
      camera.updateProjectionMatrix();
    }
    cameraSnap = false;
  }
  function render(now: number) {
    if (linking.length && stillLinking(now)) {
      last = now;
      frame = requestAnimationFrame(render);
      return;
    }
    const elapsed = Math.max(0, (now - last) / 1000);
    if (!hud.paused && !needsRender && quality.shouldSkipFrame(elapsed)) {
      frame = requestAnimationFrame(render);
      return;
    }
    const dt = Math.min(0.15, elapsed);
    last = now;
    const playing = !hud.paused && hud.phase === "playing";
    if (!hud.paused) {
      if (!document.hidden && quality.observe(elapsed)) resize();
      time += dt;
      world.update(time, dt);
      coast.update(time);
    }
    if (playing) {
      arrival = Math.max(0, arrival - dt / 2.15);
      const pad = padIndex === null ? null : navigator.getGamepads?.()[padIndex];
      const axis = pad?.axes[0] ?? 0;
      const steer = clamp(
        down("KeyD", "ArrowRight") -
          down("KeyA", "ArrowLeft") +
          virtual.steer +
          (Math.abs(axis) > 0.14 ? axis : 0),
        -1,
        1,
      );
      input.push = clamp(
        Number(keys.has("KeyW")) -
          down("KeyS", "ArrowDown") +
          virtual.push +
          (pad?.buttons[7]?.value ?? 0) -
          (pad?.buttons[6]?.value ?? 0),
        -1,
        1,
      );
      const heldJump =
        keys.has("Space") || keys.has("ArrowUp") || virtual.jump || !!pad?.buttons[0]?.pressed;
      const trick = keys.has("KeyX") || virtual.trick || !!pad?.buttons[2]?.pressed;
      // Drop excess backlog after a stall. Replaying eighteen ticks before drawing
      // can make a single missed frame spill into the next one.
      acc += Math.min(dt, 6 * STEP);
      while (acc >= STEP) {
        input.steer = steer || (tapRemaining > 0 ? tapSteer : 0);
        tapRemaining -= STEP;
        const jump = jumpEdges.shift() ?? heldJump;
        const newPress = jump && !jumpDown;
        if (newPress) airbornePress = !r.grounded && !r.rail;
        input.jump = (newPress && airbornePress) || (!jump && !airbornePress && jumpDown);
        input.load = jump && !airbornePress;
        jumpDown = jump;
        input.trick = trick || trickLatch;
        trickLatch = false;
        rememberRidePose(r, previousPose);
        r.tick(input, input.jump);
        const buoy = coastRun.cross(previousPose.x, previousPose.z, r.x, r.z);
        if (buoy) {
          r.collect(buoy);
          audio.hit(buoy, buoy === "lap" ? 5 : 3);
          effects.burst(r, 4);
        }
        const chime = circuit.enter(r.x, r.z, r.grounded);
        if (chime) {
          const reward = chime.complete ? "lap" : "gate";
          r.collect(reward);
          audio.hit(reward, chime.bowl);
          inlays.strike(chime.bowl, chime.complete);
        }
        acc -= STEP;
        if (r.event) {
          if (r.event !== "land") audio.hit(r.event);
        }
        if (r.landing > 0.2) {
          audio.hit("land", r.landing, zoneAt(r.x, r.z) === "table");
          if (
            touch &&
            !reducedMotion &&
            navigator.userActivation?.hasBeenActive &&
            r.landing > 0.75
          )
            navigator.vibrate?.(9);
          effects.burst(r, Math.ceil(r.landing * 8));
        }
      }
      sparks += dt;
      if (sparks > 0.07) {
        if (r.rail || r.boost > 0.55) effects.burst(r, 2);
        sparks = 0;
      }
      inlays.update(circuit.visited, dt);
      effects.update(r, dt);
      sampleRidePose(previousPose, r, acc / STEP, pose);
      riderModel.update(r, dt, input.push, pose);
      updateCamera(dt);
      const trickLabel = r.labelTime > 0 ? r.trick : "";
      report += dt;
      if (
        hud.score !== r.score ||
        hud.combo !== r.combo ||
        (report >= 0.2 && (hud.trick !== trickLabel || hud.speed !== Math.round(r.speed)))
      ) {
        hud.score = r.score;
        hud.combo = r.combo;
        hud.multiplier = r.multiplier;
        hud.best = Math.max(hud.best, r.score);
        hud.trick = trickLabel;
        hud.speed = Math.round(r.speed);
        send();
        report = 0;
      }
    }
    if (playing || hud.phase === "title" || needsRender) {
      if (!playing) updateCamera(dt);
      shadow.draw(renderer);
      const sunRedrawn = renderer.shadowMap.needsUpdate;
      renderer.render(scene, camera);
      if (sunRedrawn) sunRange?.bake(renderer);
      softwareDisplay?.present();
      needsRender = false;
    }
    audio.update(r.speed, r.combo, r.grounded, !!r.rail, zoneAt(r.x, r.z) === "table", playing);
    frame = requestAnimationFrame(render);
  }
  // Three links a program the first time its object reaches the frustum. Start
  // every program now so riding into view of new scenery never stalls a frame.
  // Where the driver links in parallel, the first frame waits for them instead of
  // freezing the page; the clock holds, so the arrival plays in full.
  const linking = [...renderer.compile(scene, camera)];
  const linkDeadline = performance.now() + 4000;
  type Linked = { currentProgram?: { isReady(): boolean } };
  function stillLinking(now: number) {
    if (now > linkDeadline) linking.length = 0;
    for (let i = linking.length - 1; i >= 0; i--) {
      // SAFETY: compile() just prepared every material in `linking`, so three holds
      // a property record for each; `currentProgram` stays optional for a reset one.
      const record = renderer.properties.get(linking[i]) as Linked;
      if (record.currentProgram?.isReady() !== false) linking.splice(i, 1);
    }
    return linking.length > 0;
  }
  frame = requestAnimationFrame(render);
  send();
  return {
    start,
    pause,
    mute,
    respawn,
    press,
    release,
    cancelJump,
    leave() {
      resetInput();
      r.respawn();
      resetPose();
      hud.phase = "title";
      hud.paused = false;
      cameraSnap = true;
      send();
    },
    setTouch(steer: number, push: number) {
      if (steer && !virtual.steer) steerTap(steer);
      virtual.steer = clamp(steer, -1, 1);
      virtual.push = clamp(push, -1, 1);
    },
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("pointerup", unlock, true);
      window.removeEventListener("keydown", unlock, true);
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("keyup", keyup);
      window.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("gamepadconnected", connect);
      window.removeEventListener("gamepaddisconnected", disconnect);
      if (window.__platePark === debug) delete window.__platePark;
      audio.dispose();
      effects.dispose();
      coastRun.dispose();
      inlays.dispose();
      shadow.dispose();
      sunRange?.dispose();
      riderModel.dispose();
      coast.dispose();
      world.dispose();
      softwareDisplay?.dispose();
      renderer.dispose();
      if (!canvas.isConnected) renderer.forceContextLoss();
    },
  };
}
declare global {
  interface Window {
    __platePark?: {
      state: () => {
        x: number;
        y: number;
        z: number;
        speed: number;
        heading: number;
        trick: string;
        boost: number;
        grounded: boolean;
        phase: HudState["phase"];
        score: number;
        combo: number;
        multiplier: number;
        charge: number;
        bowls: number;
        laps: number;
      };
      teleport: (x: number, z: number) => void;
      setInput: (v: Partial<ReturnType<typeof controls>>) => void;
    };
  }
}
