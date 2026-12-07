import * as THREE from "three";
import { createPrint } from "./print";

export interface PropView {
  /** Camera distance from the look-at point. */
  distance: number;
  /** Camera elevation in degrees above the horizon. */
  elevation: number;
  /** Height the camera looks at. */
  lookY: number;
}

export interface Prop {
  /** Small printed labels benefit from native display resolution. */
  finePrint?: boolean;
  root: THREE.Object3D;
  view: PropView;
  /** Per-frame animation; `time` is seconds since the prop appeared. */
  tick?: (time: number) => void;
  /** Radians per second of continuous turntable spin; omit for a gentle sway. */
  spin?: number;
  /** Sway amplitude in radians when not spinning. */
  sway?: number;
}

const KEY_DIRECTION = new THREE.Vector3(3.5, 7, 4.5).normalize();
/** How far a point's shadow slides along the ground per unit of height. */
const SHADOW_X = -KEY_DIRECTION.x / KEY_DIRECTION.y;
const SHADOW_Z = -KEY_DIRECTION.z / KEY_DIRECTION.y;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const easeOutBack = (progress: number) => {
  const overshoot = 1.7;
  const shifted = progress - 1;
  return 1 + (overshoot + 1) * shifted ** 3 + overshoot * shifted ** 2;
};
const easeOutCubic = (progress: number) => 1 - (1 - progress) ** 3;
const easeInOut = (progress: number) =>
  progress < 0.5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2;

/**
 * Where a scene stands relative to the stage: 1 is a full stop below (not yet arrived), 0 is on
 * stage and -1 is a full stop above (gone). Scroll position or a tap tween drives it, so the
 * entrance scrubs and reverses with the deck instead of running on its own clock.
 */
export type StageOffset = () => number;

function disposeTree(root: THREE.Object3D) {
  root.traverse((node) => {
    if (node instanceof THREE.DirectionalLight) node.shadow.dispose();
    if (!(node instanceof THREE.Mesh)) return;
    if (node instanceof THREE.InstancedMesh) node.dispose();
    node.geometry.dispose();
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) value.dispose();
      }
      material.dispose();
    }
  });
}

/** One prop with its own scene, light and camera, drawn into a rectangle of the shared canvas. */
function buildPart(prop: Prop, pixelRatio: number) {
  const print = createPrint(pixelRatio);
  const scene = new THREE.Scene();

  // One white key light at full strength: the print shader turns its falloff into halftone dots.
  const key = new THREE.DirectionalLight("#ffffff", 1);
  key.position.set(3.5, 7, 4.5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -4;
  key.shadow.camera.right = 4;
  key.shadow.camera.top = 4;
  key.shadow.camera.bottom = -4;
  key.shadow.camera.far = 24;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  scene.add(key);
  scene.add(print.ground());

  const turntable = new THREE.Group();
  turntable.add(prop.root);
  scene.add(turntable);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 140);
  const lift = (prop.view.elevation * Math.PI) / 180;

  // Everything the prop will ever occupy: sampled vertices across the animation.
  const cloud: number[] = [];
  const point = new THREE.Vector3();
  const keep = (matrix: THREE.Matrix4) => {
    point.applyMatrix4(matrix);
    cloud.push(point.x, point.y, point.z);
  };
  const sampled = new Map<THREE.Mesh, { matrix: THREE.Matrix4; version: number }>();
  for (const moment of prop.tick ? [0, 0.7, 1.5, 2.5, 4, 6] : [0]) {
    prop.tick?.(moment);
    prop.root.updateMatrixWorld(true);
    prop.root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      if (node instanceof THREE.InstancedMesh) {
        node.computeBoundingBox();
        const box = node.boundingBox;
        if (!box || box.isEmpty()) return;
        for (let corner = 0; corner < 8; corner += 1) {
          point.set(
            corner & 1 ? box.max.x : box.min.x,
            corner & 2 ? box.max.y : box.min.y,
            corner & 4 ? box.max.z : box.min.z,
          );
          keep(node.matrixWorld);
        }
        return;
      }
      const position = node.geometry.attributes.position;
      if (!position) return;
      if (position instanceof THREE.BufferAttribute) {
        const last = sampled.get(node);
        if (last && last.matrix.equals(node.matrixWorld) && last.version === position.version)
          return;
        sampled.set(node, { matrix: node.matrixWorld.clone(), version: position.version });
      }
      const stride = Math.max(1, Math.floor(position.count / 160));
      for (let index = 0; index < position.count; index += stride) {
        point.fromBufferAttribute(position, index);
        keep(node.matrixWorld);
      }
    });
  }
  let lowest = Infinity;
  let highest = -Infinity;
  for (let index = 1; index < cloud.length; index += 3) {
    const height = cloud[index] ?? 0;
    lowest = Math.min(lowest, height);
    highest = Math.max(highest, height);
  }
  let widest = 0;
  for (let index = 0; index < cloud.length; index += 3) {
    widest = Math.max(widest, Math.hypot(cloud[index] ?? 0, cloud[index + 2] ?? 0));
  }
  // Grow the shadow frustum to cover the whole prop so its shadow is never cut off square.
  const span = Math.max(4, (widest + Math.max(0, highest)) * 1.15);
  key.position.copy(KEY_DIRECTION).multiplyScalar(span * 3);
  key.shadow.camera.left = -span;
  key.shadow.camera.right = span;
  key.shadow.camera.top = span;
  key.shadow.camera.bottom = -span;
  key.shadow.camera.far = span * 6;
  key.shadow.camera.updateProjectionMatrix();
  const centreY = cloud.length > 0 ? (lowest + highest) / 2 : 0;
  // A horizontal ring encloses every yaw of its vertices. Group rings by height
  // so fitting a complete turn costs the same for a spoon and a tray of rice.
  const bands = Array.from({ length: 32 }, () => ({ radius: 0, low: Infinity, high: -Infinity }));
  for (let i = 0; i < cloud.length; i += 3) {
    const y = cloud[i + 1];
    const band =
      bands[Math.min(31, Math.floor((32 * (y - lowest)) / Math.max(0.001, highest - lowest)))];
    band.radius = Math.max(band.radius, Math.hypot(cloud[i], cloud[i + 2]));
    band.low = Math.min(band.low, y);
    band.high = Math.max(band.high, y);
  }
  const occupied = bands.filter((band) => band.low <= band.high);
  const frame = () => {
    const tall = Math.tan((camera.fov * Math.PI) / 360) * 0.9;
    const wide = tall * camera.aspect;
    const sinLift = Math.sin(lift);
    const cosLift = Math.cos(lift);
    let distance = 1;
    // Furthest projection onto each frustum plane, including the ground shadow.
    function fitPlane(x: number, y: number, z: number, origin: number) {
      for (const pitch of [-0.12, -0.06, 0, 0.06, 0.12]) {
        const vertical = y * Math.cos(pitch) + z * Math.sin(pitch);
        const radial = Math.hypot(x, z * Math.cos(pitch) - y * Math.sin(pitch));
        for (const band of occupied) {
          const height = vertical >= 0 ? band.high : band.low;
          distance = Math.max(distance, origin + 1.06 * (vertical * height + radial * band.radius));
        }
      }
    }
    for (const [x, y, z] of [
      [1 / wide, sinLift, cosLift],
      [-1 / wide, sinLift, cosLift],
      [0, sinLift + cosLift / tall, cosLift - sinLift / tall],
      [0, sinLift - cosLift / tall, cosLift + sinLift / tall],
    ]) {
      fitPlane(x, y, z, -centreY * y);
      fitPlane(x, x * SHADOW_X + z * SHADOW_Z, z, -centreY * y);
    }
    camera.position.set(0, centreY + Math.sin(lift) * distance, Math.cos(lift) * distance);
    camera.lookAt(0, centreY, 0);
    camera.updateMatrixWorld();
    // Where the prop sits on the canvas, so the drawing and colour fronts cross just the prop.
    let low = 1;
    let high = 0;
    for (let index = 0; index < cloud.length; index += 3) {
      point.set(cloud[index] ?? 0, cloud[index + 1] ?? 0, cloud[index + 2] ?? 0).project(camera);
      const height = point.y * 0.5 + 0.5;
      low = Math.min(low, height);
      high = Math.max(high, height);
    }
    if (low < high) print.setSpan(clamp01(low), clamp01(high));
  };

  print.apply(prop.root);

  /** The rectangle this part draws into, in CSS pixels from the canvas's bottom-left corner. */
  const rect = { x: 0, y: 0, width: 0, height: 0 };
  const place = (x: number, y: number, width: number, height: number) => {
    const previousX = rect.x,
      previousY = rect.y;
    const sameSize = rect.width === width && rect.height === height;
    rect.x = x;
    rect.y = y;
    rect.width = width;
    rect.height = height;
    if (width === 0 || height === 0 || (sameSize && previousX === x && previousY === y)) return;
    print.setViewport(x * pixelRatio, y * pixelRatio, width * pixelRatio, height * pixelRatio);
    camera.aspect = width / height;
    // Keep the prop the same apparent width on narrow, tall canvases.
    camera.fov = camera.aspect < 1 ? 30 / camera.aspect ** 0.85 : 30;
    camera.updateProjectionMatrix();
    frame();
  };

  return { prop, scene, camera, print, turntable, rect, place };
}

/**
 * Mounts one or more props on a single transparent canvas: one WebGL context per poster, however
 * many models it shows. Each prop draws into the rectangle of its `element` (a child of the
 * canvas's container). Returns a handle to tear it down.
 */
export function createStage(
  canvas: HTMLCanvasElement,
  views: ReadonlyArray<{ prop: Prop; element: HTMLElement }>,
  offset?: StageOffset,
  onFirstDraw?: () => void,
  readRotation?: () => number,
) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  const mobile = window.matchMedia("(pointer: coarse)").matches;
  const finePrint = views.some((view) => view.prop.finePrint);
  const pixels = Math.max(1, canvas.clientWidth * canvas.clientHeight);
  const limit = finePrint ? Math.min(3, Math.sqrt(2_400_000 / pixels)) : mobile ? 1.35 : 2;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, limit));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.autoClear = false;
  const pixelRatio = renderer.getPixelRatio();
  const parts = views.map((view) => ({
    ...buildPart(view.prop, pixelRatio),
    element: view.element,
  }));

  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pointer = { x: 0, y: 0 };
  const eased = { x: 0, y: 0 };
  const onPointer = (event: PointerEvent) => {
    pointer.x = (event.clientX / window.innerWidth - 0.5) * 2;
    pointer.y = (event.clientY / window.innerHeight - 0.5) * 2;
  };
  window.addEventListener("pointermove", onPointer, { passive: true });

  const mountedAt = performance.now();
  /** Restarts whenever the scene is fully off stage, so the prop's own animation replays on return. */
  let bornAt = mountedAt;
  let ready = false;
  let pending = 0;

  let rotation = 0;
  let lastFrame = mountedAt;
  const draw = (now: number) => {
    const dt = Math.max(0, now - lastFrame);
    lastFrame = now;
    rotation += ((readRotation?.() ?? 0) - rotation) * (1 - Math.exp(-dt / 75));
    // Without a deck to follow, enter on a clock of our own.
    const place = offset ? offset() : 1 - clamp01((now - mountedAt) / 1000 - 0.15);
    if (Math.abs(place) >= 0.999 && !still) {
      bornAt = now;
      return;
    }
    const time = (now - bornAt) / 1000;
    const arrival = still ? 1 : clamp01(1 - place);
    const leave = still ? 0 : clamp01(-place);
    const pop = clamp01(arrival / 0.72);
    // The drawing prints in first with a thick, eager line that settles, then colour floods up.
    const moment = {
      draw: easeOutCubic(clamp01(arrival / 0.5)),
      fill: easeInOut(clamp01((arrival - 0.3) / 0.66)),
      drain: easeInOut(clamp01((leave - 0.15) / 0.7)),
      line: 1 + 0.7 * Math.sin(Math.PI * clamp01((arrival - 0.1) / 0.6)),
      time,
    };
    eased.x += (pointer.x - eased.x) * 0.06;
    eased.y += (pointer.y - eased.y) * 0.06;
    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);
    for (const part of parts) {
      const { prop, rect, turntable } = part;
      if (rect.width === 0 || rect.height === 0) continue;
      part.print.setMoment(moment);
      turntable.scale.setScalar(Math.max(0.001, 0.72 + 0.28 * easeOutBack(pop)));
      const base =
        prop.spin === undefined ? Math.sin(time * 0.55) * (prop.sway ?? 0.32) : time * prop.spin;
      turntable.rotation.y =
        (still ? 0 : base) +
        (1 - easeOutCubic(pop)) * -0.9 +
        leave * 0.5 +
        eased.x * 0.35 +
        rotation;
      turntable.rotation.x = eased.y * 0.12;
      prop.tick?.(still ? 4 : time);
      renderer.setViewport(rect.x, rect.y, rect.width, rect.height);
      renderer.setScissor(rect.x, rect.y, rect.width, rect.height);
      // Later parts overlap earlier ones; each keeps its own depth.
      renderer.clearDepth();
      renderer.render(part.scene, part.camera);
      if (onFirstDraw) {
        onFirstDraw();
        onFirstDraw = undefined;
      }
    }
  };
  const loop = (now: number) => {
    draw(now);
    pending = requestAnimationFrame(loop);
  };

  let canvasWidth = 0,
    canvasHeight = 0;
  const resize = () => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) return;
    if (canvasWidth !== width || canvasHeight !== height) {
      renderer.setSize(width, height, false);
      canvasWidth = width;
      canvasHeight = height;
    }
    // Offsets ignore CSS transforms, so the rectangles hold while the poster is moving.
    for (const part of parts) {
      const box = part.element;
      const top = box.offsetTop - canvas.offsetTop;
      part.place(
        box.offsetLeft - canvas.offsetLeft,
        height - top - box.offsetHeight,
        box.offsetWidth,
        box.offsetHeight,
      );
    }
    // A resize clears the canvas; a still stage has no loop to repaint it.
    if (still && ready) draw(performance.now());
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  for (const part of parts) observer.observe(part.element);
  resize();

  let disposed = false;
  // Compile off the main thread where the browser allows it, so mounting mid-transition doesn't hitch.
  const begin = () => {
    if (disposed) return;
    ready = true;
    draw(performance.now());
    if (!still) pending = requestAnimationFrame(loop);
  };
  // Compile every part's programs before the first frame; in parallel where the browser can.
  if (renderer.extensions.has("KHR_parallel_shader_compile")) {
    Promise.all(parts.map((part) => renderer.compileAsync(part.scene, part.camera))).then(
      begin,
      begin,
    );
  } else {
    for (const part of parts) renderer.compile(part.scene, part.camera);
    begin();
  }

  const dispose = () => {
    disposed = true;
    cancelAnimationFrame(pending);
    observer.disconnect();
    window.removeEventListener("pointermove", onPointer);
    for (const part of parts) disposeTree(part.scene);
    renderer.dispose();
    renderer.forceContextLoss();
  };
  return { dispose };
}
