import * as THREE from "three";

// The sun's shadow map is rendered once, so most receivers are entirely lit or
// entirely shaded across the 17-tap PCF footprint. A coarse tile map of the
// depth range under each footprint settles those fragments with one lookup.
// The test is conservative, so the shaded image is the same as the full filter.
const TILE = 4;
// 65535 split across two unsigned bytes.
const PACK = "vec2(65280./65535., 255./65535.)";

const reduce = (first: boolean) => /* glsl */ `
#include <packing>
uniform sampler2D source;
uniform ivec2 size;
uniform ivec2 axis;
uniform int margin;
vec2 range(ivec2 p) {
  vec4 v = texelFetch(source, clamp(p, ivec2(0), size - 1), 0);
  ${first ? "float d = unpackRGBAToDepth(v); return vec2(d);" : `return vec2(dot(v.xy, ${PACK}), dot(v.zw, ${PACK}));`}
}
vec2 pack(float q) {
  float high = floor(q / 256.);
  return vec2(high, q - high * 256.) / 255.;
}
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy) * (ivec2(1) + axis * ${TILE - 1});
  float lo = 1., hi = 0.;
  for (int k = -margin; k < ${TILE} + margin; k++) {
    vec2 r = range(at + axis * k);
    lo = min(lo, r.x);
    hi = max(hi, r.y);
  }
  // Round outwards by an extra step so unpacking never narrows the range.
  gl_FragColor = vec4(
    pack(clamp(floor(lo * 65535.) - 1., 0., 65535.)),
    pack(clamp(ceil(hi * 65535.) + 1., 0., 65535.)));
}`;

const VERTEX = "void main() { gl_Position = vec4(position.xy, 0., 1.); }";

const EARLY_OUT = /* glsl */ `
			#if NUM_DIR_LIGHT_SHADOWS == 1 && NUM_SPOT_LIGHT_SHADOWS == 0
			vec4 sunRange = textureLod( sunShadowRange, shadowCoord.xy, 0. );
			if ( shadowCoord.z <= dot( sunRange.xy, ${PACK} ) ) shadow = 1.0;
			else if ( shadowCoord.z > dot( sunRange.zw, ${PACK} ) ) shadow = 0.0;
			else
			#endif
`;

const ANCHOR = "float dy3 = dy1 / 2.0;";

/** three's shadow chunk with the tile test ahead of the PCF taps, or null if its layout changed. */
export function patchedChunk() {
  const chunk = THREE.ShaderChunk.shadowmap_pars_fragment;
  if (chunk.split(ANCHOR).length !== 2 || !chunk.includes("#ifdef USE_SHADOWMAP")) return null;
  return chunk
    .replace("#ifdef USE_SHADOWMAP", "#ifdef USE_SHADOWMAP\n\tuniform sampler2D sunShadowRange;")
    .replace(ANCHOR, ANCHOR + "\n" + EARLY_OUT);
}

function pass(first: boolean) {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: reduce(first),
    uniforms: {
      source: { value: null },
      size: { value: new THREE.Vector2() },
      axis: { value: new THREE.Vector2() },
      margin: { value: 0 },
    },
    depthTest: false,
    depthWrite: false,
  });
}

function rangeTarget(width: number, height: number) {
  return new THREE.WebGLRenderTarget(width, height, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    depthBuffer: false,
    generateMipmaps: false,
  });
}

/** Patches lit, shadow-receiving materials under `roots` to skip PCF taps over uniform tiles. */
export function sunShadowRange(sun: THREE.DirectionalLight, roots: THREE.Object3D[]) {
  const chunk = patchedChunk();
  // Until the map is reduced, a full range makes every fragment take the filter.
  const open = new THREE.DataTexture(new Uint8Array([0, 0, 255, 255]), 1, 1);
  open.needsUpdate = true;
  const range = new THREE.Uniform<THREE.Texture>(open);
  const materials = new Set<THREE.Material>();
  if (chunk)
    for (const root of roots)
      root.traverse((object) => {
        if (!(object instanceof THREE.Mesh) || !object.receiveShadow) return;
        for (const material of Array.isArray(object.material) ? object.material : [object.material])
          if (
            material.isMeshStandardMaterial ||
            material.isMeshLambertMaterial ||
            material.isMeshToonMaterial ||
            material.isMeshPhongMaterial
          )
            materials.add(material);
      });
  for (const material of materials) {
    const previous = material.onBeforeCompile,
      key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + "-sun-range";
    material.onBeforeCompile = function (shader, renderer) {
      previous.call(this, shader, renderer);
      shader.uniforms.sunShadowRange = range;
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <shadowmap_pars_fragment>",
        chunk!,
      );
    };
    material.needsUpdate = true;
  }

  const quad = new THREE.BufferGeometry();
  quad.setAttribute(
    "position",
    new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
  );
  const rows = pass(true),
    columns = pass(false);
  const mesh = new THREE.Mesh(quad, rows);
  mesh.frustumCulled = false;
  const stage = new THREE.Scene();
  stage.add(mesh);
  const camera = new THREE.Camera();
  let tiles: THREE.WebGLRenderTarget | undefined;

  function run(
    renderer: THREE.WebGLRenderer,
    material: THREE.ShaderMaterial,
    source: THREE.Texture,
    size: THREE.Vector2,
    axis: [number, number],
    margin: number,
    target: THREE.WebGLRenderTarget,
  ) {
    material.uniforms.source.value = source;
    material.uniforms.size.value.copy(size);
    material.uniforms.axis.value.set(...axis);
    material.uniforms.margin.value = margin;
    mesh.material = material;
    renderer.setRenderTarget(target);
    renderer.render(stage, camera);
  }

  return {
    materials: materials.size,
    /** Call right after a frame that re-rendered the sun's shadow map. */
    bake(renderer: THREE.WebGLRenderer) {
      const map = sun.shadow.map?.texture;
      if (!chunk || !materials.size || !map || renderer.shadowMap.type !== THREE.PCFShadowMap)
        return;
      const width = sun.shadow.map!.width,
        height = sun.shadow.map!.height;
      const across = Math.ceil(width / TILE),
        down = Math.ceil(height / TILE);
      // Nearest taps land within ceil(radius) texels of the fragment's texel; one
      // more covers a texel that rounds into the neighbouring tile.
      const margin = Math.ceil(sun.shadow.radius) + 1;
      const wide = rangeTarget(across, height);
      if (!tiles || tiles.width !== across || tiles.height !== down) {
        tiles?.dispose();
        tiles = rangeTarget(across, down);
      }
      const previous = renderer.getRenderTarget(),
        autoClear = renderer.autoClear;
      renderer.autoClear = false;
      run(renderer, rows, map, new THREE.Vector2(width, height), [1, 0], margin, wide);
      run(
        renderer,
        columns,
        wide.texture,
        new THREE.Vector2(across, height),
        [0, 1],
        margin,
        tiles,
      );
      renderer.setRenderTarget(previous);
      renderer.autoClear = autoClear;
      wide.dispose();
      range.value = tiles.texture;
    },
    dispose() {
      tiles?.dispose();
      open.dispose();
      quad.dispose();
      rows.dispose();
      columns.dispose();
    },
  };
}
