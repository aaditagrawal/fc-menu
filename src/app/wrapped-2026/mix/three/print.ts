import * as THREE from "three";

/**
 * The "print" look: every prop is drawn as a flat-colour illustration with halftone-dot shading,
 * hard white highlights and an ink outline, instead of as a physically lit 3D model.
 */

const INK = "#16131a";
const SHADOW = 0.5;

const HALFTONE = /* glsl */ `
uniform float uCell;
float inkDots(float dark) {
  vec2 grid = mat2(0.7071, -0.7071, 0.7071, 0.7071) * gl_FragCoord.xy / uCell;
  float reach = length(fract(grid) - 0.5);
  float edge = 1.2 / uCell;
  float radius = sqrt(clamp(dark, 0.0, 1.0)) * 0.76 - edge;
  return 1.0 - smoothstep(radius - edge, radius + edge, reach);
}
`;

/**
 * The entrance, in canvas space. `uSpan` is the prop's vertical extent on the canvas (0 bottom, 1 top)
 * so each front crosses exactly the drawing, not the empty canvas around it.
 *   uDraw  - the ink drawing itself prints upward through a halftone edge (below the front is drawn)
 *   uFill  - colour floods upward behind it (below the front is coloured, above is blank paper)
 *   uDrain - on the way out the colour drains away upward again
 */
const FRONTS = /* glsl */ `
uniform float uDraw;
uniform float uFill;
uniform float uDrain;
uniform float uTime;
uniform vec2 uSpan;
uniform vec4 uViewport;
const float BAND = 0.09;
vec2 viewAt() {
  return (gl_FragCoord.xy - uViewport.xy) / uViewport.zw;
}
float frontAt(float amount) {
  vec2 at = viewAt();
  float wobble = sin(at.x * 8.0 + uTime * 2.3) * 0.014 + sin(at.x * 21.0 - uTime * 3.4) * 0.006;
  return mix(uSpan.x - BAND * 1.6, uSpan.y + BAND * 0.6, amount) + wobble;
}
/** 0 below the front, 1 a band above it, with halftone dots growing across the band. */
float past(float amount) {
  if (amount >= 1.0) return 0.0;
  float reach = (viewAt().y - frontAt(amount)) / BAND;
  return max(inkDots(clamp(reach, 0.0, 1.0)), step(1.0, reach));
}
void undrawn() {
  if (past(uDraw) > 0.5) discard;
}
`;

const SURFACE = /* glsl */ `
{
  undrawn();
  vec3 albedo = diffuseColor.rgb;
  float lit = dot(reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, vec3(1.0471976))
    / max(dot(albedo, vec3(0.3333)), 0.02);
  float dark = 1.0 - smoothstep(0.1, 0.6, lit);
  float dots = inkDots(dark);
  vec3 shade = albedo * vec3(0.5, 0.38, 0.56);
  vec3 tone = mix(albedo, shade, dots);

  vec3 bounce = reflect(-normalize(vViewPosition), normal);
  float sky = bounce.y * 0.5 + 0.5;
  vec3 chrome = mix(albedo * 0.66, albedo * 1.06, 1.0 - inkDots(1.0 - smoothstep(0.34, 0.6, sky)));
  float streak = smoothstep(0.8, 0.825, sky) * (1.0 - smoothstep(0.93, 0.955, sky));
  chrome = mix(chrome, vec3(1.0), streak);
  chrome = mix(chrome, shade, dots * 0.9);
  tone = mix(tone, chrome, uMetal);

  float sparkle = dot(reflectedLight.directSpecular, vec3(0.3333)) * 25.13 / (shininess + 2.0);
  tone = mix(tone, vec3(1.0), smoothstep(0.5, 0.58, sparkle) * uGloss);
  // Blank paper above the colour front, and below the drain front once the prop is leaving.
  float drained = 1.0 - past(uDrain);
  outgoingLight = mix(tone, vec3(0.93, 0.91, 0.85), max(past(uFill), drained * step(0.001, uDrain)));
}
#include <opaque_fragment>
`;

const OUTLINE_VERTEX = /* glsl */ `
attribute vec3 outlineNormal;
uniform float uWidth;
uniform vec4 uViewport;
void main() {
  vec4 local = vec4(position, 1.0);
  vec3 bent = outlineNormal;
  #ifdef USE_INSTANCING
    local = instanceMatrix * local;
    mat3 basis = mat3(instanceMatrix);
    vec3 scaleSquared = vec3(dot(basis[0], basis[0]), dot(basis[1], basis[1]), dot(basis[2], basis[2]));
    bent = basis * (bent / max(scaleSquared, vec3(1e-8)));
  #endif
  vec4 clip = projectionMatrix * modelViewMatrix * local;
  vec3 seen = normalMatrix * bent;
  seen /= max(length(seen), 1e-6);
  vec2 push = seen.xy / max(length(seen.xy), 0.3);
  clip.xy += push * uWidth * clip.w * 2.0 / uViewport.zw;
  gl_Position = clip;
}
`;

const OUTLINE_FRAGMENT = /* glsl */ `
uniform vec3 uInk;
${HALFTONE}
${FRONTS}
void main() {
  undrawn();
  gl_FragColor = vec4(uInk, 1.0);
  #include <colorspace_fragment>
}
`;

/** Normals averaged across every vertex sharing a position, so outlines don't split at creases. */
function addOutlineNormals(geometry: THREE.BufferGeometry) {
  const position = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  if (!position || !normal || geometry.attributes.outlineNormal) return;
  const sums = new Map<string, THREE.Vector3>();
  const keys: string[] = [];
  for (let index = 0; index < position.count; index += 1) {
    const key = `${position.getX(index).toFixed(3)},${position.getY(index).toFixed(3)},${position.getZ(index).toFixed(3)}`;
    keys.push(key);
    const sum = sums.get(key) ?? new THREE.Vector3();
    sum.x += normal.getX(index);
    sum.y += normal.getY(index);
    sum.z += normal.getZ(index);
    sums.set(key, sum);
  }
  const smooth = new Float32Array(position.count * 3);
  keys.forEach((key, index) => {
    const sum = sums.get(key);
    if (!sum) return;
    const length = sum.length() || 1;
    smooth[index * 3] = sum.x / length;
    smooth[index * 3 + 1] = sum.y / length;
    smooth[index * 3 + 2] = sum.z / length;
  });
  geometry.setAttribute("outlineNormal", new THREE.BufferAttribute(smooth, 3));
}

/** Where a prop stands in its entrance; every value runs 0 to 1. */
export interface PrintMoment {
  /** How much of the ink drawing has printed, bottom to top. */
  draw: number;
  /** How far colour has flooded up through the drawing. */
  fill: number;
  /** How far colour has drained away again on the way out. */
  drain: number;
  /** Outline weight, 1 being the resting width. */
  line: number;
  /** Seconds, for the wobble of the fronts. */
  time: number;
}

export function createPrint(pixelRatio: number) {
  const cell = { value: 5 * pixelRatio };
  const baseWidth = 1.5 * pixelRatio;
  const width = { value: baseWidth };
  const viewport = { value: new THREE.Vector4(0, 0, 1, 1) };
  const span = { value: new THREE.Vector2(0, 1) };
  const draw = { value: 1 };
  const fill = { value: 1 };
  const drain = { value: 0 };
  const time = { value: 0 };
  const fronts = {
    uCell: cell,
    uViewport: viewport,
    uSpan: span,
    uDraw: draw,
    uFill: fill,
    uDrain: drain,
    uTime: time,
  };

  const outline = new THREE.ShaderMaterial({
    vertexShader: OUTLINE_VERTEX,
    fragmentShader: OUTLINE_FRAGMENT,
    side: THREE.BackSide,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
    uniforms: { ...fronts, uWidth: width, uInk: { value: new THREE.Color(INK) } },
  });

  /** See-through materials (steam, glass) fade in with the colour instead of flooding. */
  const glazes: Array<{ material: THREE.MeshStandardMaterial; opacity: number }> = [];
  const converted = new Map<THREE.Material, THREE.Material>();
  const surface = (source: THREE.Material) => {
    const known = converted.get(source);
    if (known) return known;
    if (!(source instanceof THREE.MeshStandardMaterial)) return source;
    if (source.transparent) {
      // Steam and glass stay see-through and flat: self-lit, so the key light can't grey them.
      source.emissive.copy(source.color);
      source.color.set("#000000");
      glazes.push({ material: source, opacity: source.opacity });
      converted.set(source, source);
      return source;
    }
    const metalness = source.metalness > 0.5 ? 1 : 0;
    const gloss = source.roughness < 0.3 ? 1 : source.roughness < 0.7 ? 0.7 : 0;
    const made = new THREE.MeshPhongMaterial({
      color: source.color,
      map: source.map,
      side: source.side,
      vertexColors: source.vertexColors,
      specular: "#ffffff",
      shininess: source.roughness < 0.3 ? 34 : 70,
    });
    made.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, fronts);
      shader.uniforms.uGloss = { value: gloss };
      shader.uniforms.uMetal = { value: metalness };
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>\nuniform float uGloss;\nuniform float uMetal;\n${HALFTONE}\n${FRONTS}`,
        )
        .replace("#include <opaque_fragment>", SURFACE);
    };
    made.customProgramCacheKey = () => "print-surface";
    converted.set(source, made);
    // The map now belongs to the new material; dispose only the old shader state.
    source.dispose();
    return made;
  };
  /** Swap every opaque material for the print surface and hang an ink outline off each mesh. */
  const apply = (root: THREE.Object3D) => {
    const meshes: THREE.Mesh[] = [];
    root.traverse((node) => {
      if (node instanceof THREE.Mesh) meshes.push(node);
    });
    for (const node of meshes) {
      if (Array.isArray(node.material)) {
        node.material = node.material.map(surface);
        continue;
      }
      const before = node.material;
      node.material = surface(before);
      if (
        node.userData.inkOutline === false ||
        node.material === before ||
        node.material.side !== THREE.FrontSide
      )
        continue;
      addOutlineNormals(node.geometry);
      if (!node.geometry.attributes.outlineNormal) continue;
      if (node instanceof THREE.InstancedMesh) {
        const hull = new THREE.InstancedMesh(node.geometry, outline, node.instanceMatrix.count);
        hull.instanceMatrix = node.instanceMatrix;
        hull.frustumCulled = false;
        hull.onBeforeRender = () => {
          hull.count = node.count;
        };
        hull.count = node.count;
        node.add(hull);
      } else {
        node.add(new THREE.Mesh(node.geometry, outline));
      }
    }
  };

  const shadow = new THREE.ShadowMaterial({ color: INK, opacity: SHADOW });
  /** A ground plane that catches the prop's shadow as a patch of halftone dots. */
  const ground = () => {
    const material = shadow;
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uCell = cell;
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\n${HALFTONE}`)
        .replace(
          "gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );",
          "gl_FragColor = vec4( color, opacity * inkDots( ( 1.0 - getShadowMask() ) * 0.42 ) );",
        );
    };
    material.customProgramCacheKey = () => "print-ground";
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), material);
    plane.rotation.x = -Math.PI / 2;
    plane.receiveShadow = true;
    return plane;
  };

  /** The part of the canvas this print draws into, in drawing-buffer pixels from bottom-left. */
  const setViewport = (x: number, y: number, drawWidth: number, drawHeight: number) => {
    viewport.value.set(x, y, drawWidth, drawHeight);
  };

  /** The prop's vertical extent on the canvas, 0 at the bottom edge and 1 at the top. */
  const setSpan = (low: number, high: number) => {
    span.value.set(low, high);
  };

  const setMoment = (moment: PrintMoment) => {
    draw.value = moment.draw;
    fill.value = moment.fill;
    drain.value = moment.drain;
    time.value = moment.time;
    width.value = baseWidth * moment.line;
    // The shadow prints with the drawing; glass and steam arrive with the colour.
    shadow.opacity = SHADOW * moment.draw * (1 - moment.drain * 0.6);
    const glaze = moment.fill * (1 - moment.drain);
    for (const entry of glazes) entry.material.opacity = entry.opacity * glaze;
  };

  return { apply, ground, setViewport, setSpan, setMoment };
}
