import * as THREE from "three";
import { SUN_DIRECTION } from "./stage";
import { isSharedOutline } from "./toon";

type ShadowShader = Parameters<THREE.Material["onBeforeCompile"]>[0];

function shadowCascade(renderer: THREE.WebGLRenderer, size: number, width: number, height: number) {
  const resolution = Math.min(size, renderer.capabilities.maxTextureSize);
  const depth = new THREE.DepthTexture(resolution, resolution, THREE.UnsignedIntType);
  depth.compareFunction = THREE.LessEqualCompare;
  depth.minFilter = depth.magFilter = THREE.LinearFilter;
  const target = new THREE.WebGLRenderTarget(resolution, resolution, {
    depthTexture: depth,
    format: THREE.RedFormat,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
  });
  const camera = new THREE.OrthographicCamera(
    -width / 2,
    width / 2,
    height / 2,
    -height / 2,
    0.2,
    530,
  );
  const projection = new THREE.Matrix4();
  const center = new THREE.Vector3();
  const lightBasis = new THREE.Matrix4().lookAt(SUN_DIRECTION, new THREE.Vector3(), camera.up);
  const right = new THREE.Vector3().setFromMatrixColumn(lightBasis, 0);
  const up = new THREE.Vector3().setFromMatrixColumn(lightBasis, 1);
  return {
    map: { value: depth },
    projection: { value: projection },
    texel: { value: 1 / resolution },
    bake(casters: THREE.Scene, x: number, z: number) {
      center.set(x, 2, z);
      // Snapping in the light's basis keeps static edges from crawling as the rider moves.
      const sx = width / resolution,
        sy = height / resolution;
      const px = center.dot(right),
        py = center.dot(up);
      center.addScaledVector(right, Math.round(px / sx) * sx - px);
      center.addScaledVector(up, Math.round(py / sy) * sy - py);
      camera.position.copy(center).addScaledVector(SUN_DIRECTION, 265);
      camera.lookAt(center);
      camera.updateMatrixWorld(true);
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      const previous = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(casters, camera);
      renderer.setRenderTarget(previous);
    },
    dispose() {
      target.dispose();
    },
  };
}

const VERTEX_DECLARATIONS = `
uniform mat4 coastShadowProject, nearShadowProject;
uniform vec2 shadowCenter;
uniform vec3 duskSun;
varying vec3 coastCoord, nearCoord;
varying vec2 nearOffset;
varying float duskRange, duskFacing;
`;

const FRAGMENT_DECLARATIONS = /* glsl */ `
uniform highp sampler2DShadow coastShadowMap, nearShadowMap;
uniform float duskTexel;
uniform float nearTexel;
varying vec3 coastCoord, nearCoord;
varying vec2 nearOffset;
varying float duskRange, duskFacing;

float filteredShade(highp sampler2DShadow map, vec3 p, vec2 slope, float texel, float softness, float maxBias) {
  if (any(lessThan(p,vec3(0.))) || any(greaterThan(p,vec3(1.)))) return 0.;
  // Every texture lookup compares four depths in hardware. Compensate for
  // the receiver's pitch, especially where the sun skims a dished surface.
  float bias=.000055+texel*.9*(abs(slope.x)+abs(slope.y));
  float limit=texel*maxBias;
  float z=p.z-min(bias,limit);
  float lit=.24*texture(map,vec3(p.xy,z));
  vec2 tap=vec2(.66,.23)*texel*softness;
  for(int i=0;i<4;i++){
    lit+=.19*texture(map,vec3(p.xy+tap,z+clamp(dot(slope,tap),-limit,limit)));
    tap=vec2(-tap.y,tap.x);
  }
  return 1.-smoothstep(.025,.975,lit);
}
vec2 receiverSlope(vec3 dx,vec3 dy){
  float det=dx.x*dy.y-dy.x*dx.y;
  return det>.000000000004 ? clamp(vec2(dx.z*dy.y-dy.z*dx.y,dx.x*dy.z-dy.x*dx.z)/det,vec2(-15.),vec2(15.)) : vec2(0.);
}
float duskShade(){
  vec2 localSlope=receiverSlope(dFdx(nearCoord),dFdy(nearCoord));
  vec2 farSlope=receiverSlope(dFdx(coastCoord),dFdy(coastCoord));
  float side=max(abs(nearCoord.x-.5),abs(nearCoord.y-.5));
  float distant=max(smoothstep(11.,16.,length(nearOffset)),smoothstep(.34,.475,side));
  float nearShade=0.,farShade=0.;
  if(distant<1.) nearShade=filteredShade(nearShadowMap,nearCoord,localSlope,nearTexel,3.3,.726);
  if(distant>0.) farShade=filteredShade(coastShadowMap,coastCoord,farSlope,duskTexel,2.4,5.04);
  // The curved lip rolls away from direct light before its triangles turn edge-on.
  float terminator=1.-smoothstep(-.065,.11,duskFacing);
  return max(terminator,mix(nearShade,farShade,distant));
}
`;

function appendMain(source: string, body: string) {
  return source.slice(0, source.lastIndexOf("}")) + body + "\n}";
}

export function bakeSun(renderer: THREE.WebGLRenderer, park: THREE.Object3D, compact: boolean) {
  const distant = shadowCascade(renderer, compact ? 2048 : 3072, 340, 246);
  const local = shadowCascade(renderer, compact ? 1536 : 2048, 34, 32);
  const casters = new THREE.Scene();
  const depth = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide, colorWrite: false });
  const receivers = new Set<THREE.Material>();
  park.updateMatrixWorld(true);
  park.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const m = obj.material;
    if (Array.isArray(m) || !m.depthWrite || m.transparent || isSharedOutline(m)) return;
    receivers.add(m);
    if (obj.name === "beach-floor" || obj instanceof THREE.InstancedMesh) return;
    const proxy = new THREE.Mesh(obj.geometry, depth);
    proxy.matrixAutoUpdate = false;
    proxy.matrix.copy(obj.matrixWorld);
    casters.add(proxy);
  });
  distant.bake(casters, 0, -25);
  const center = { value: new THREE.Vector2(-10, 53) };
  local.bake(casters, center.value.x, center.value.y);
  for (const m of receivers) {
    const previous = m.onBeforeCompile,
      baseKey = m.customProgramCacheKey();
    m.customProgramCacheKey = () => baseKey + "-filtered-coastal-sun";
    m.onBeforeCompile = function (shader: ShadowShader, context) {
      previous.call(this, shader, context);
      Object.assign(shader.uniforms, {
        coastShadowProject: distant.projection,
        coastShadowMap: distant.map,
        duskTexel: distant.texel,
        nearShadowProject: local.projection,
        nearShadowMap: local.map,
        nearTexel: local.texel,
        shadowCenter: center,
        duskSun: { value: SUN_DIRECTION },
      });
      shader.vertexShader =
        VERTEX_DECLARATIONS +
        appendMain(
          shader.vertexShader,
          `
        vec4 duskPoint=vec4(position,1.);
        vec3 duskNormal=normal;
        #ifdef USE_INSTANCING
          mat3 basis=mat3(instanceMatrix);
          duskNormal=basis*(duskNormal/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2])));
          duskPoint=instanceMatrix*duskPoint;
        #endif
        duskNormal=normalMatrix*duskNormal;
        duskFacing=dot(duskNormal,duskNormal)>0. ? dot(normalize(duskNormal),mat3(viewMatrix)*duskSun) : 1.;
        duskPoint=modelMatrix*duskPoint;
        coastCoord=(coastShadowProject*duskPoint).xyz*.5+.5;
        nearCoord=(nearShadowProject*duskPoint).xyz*.5+.5;
        nearOffset=duskPoint.xz-shadowCenter;
        duskRange=gl_Position.w;`,
        );
      shader.fragmentShader =
        FRAGMENT_DECLARATIONS +
        appendMain(
          shader.fragmentShader,
          `
        float duskOcclusion=duskShade();
        gl_FragColor.rgb*=mix(vec3(1.),vec3(.69,.71,.86),duskOcclusion);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.80,.59,.67),smoothstep(64.,240.,duskRange)*.33);`,
        );
    };
    m.needsUpdate = true;
  }
  return {
    track(x: number, z: number) {
      // The near tile can travel with the bike without re-rendering static scenery every frame.
      if (Math.hypot(center.value.x - x, center.value.y - z) < 4.8) return;
      center.value.set(x, z);
      local.bake(casters, x, z);
    },
    dispose() {
      local.dispose();
      distant.dispose();
      depth.dispose();
      casters.clear();
    },
  };
}
