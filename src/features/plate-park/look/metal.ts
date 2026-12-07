import * as THREE from "three";
import { SUN_DIRECTION } from "./stage";

const VERTEX = /* glsl */ `
#ifdef PRESSED
attribute vec2 finish;
varying vec2 vFinish;
#endif
#if defined(CYLINDER)
varying vec2 decalUv;
#endif
varying vec3 vWorld;
varying vec3 vLocal;
varying vec3 vView;
varying vec3 vNormal;

void main() {
  vec4 local = vec4(position, 1.);
  vec3 normalLocal = normal;
  #ifdef USE_INSTANCING
  local = instanceMatrix * local;
  mat3 transform = mat3(instanceMatrix);
  normalLocal /= vec3(dot(transform[0], transform[0]), dot(transform[1], transform[1]), dot(transform[2], transform[2]));
  normalLocal = transform * normalLocal;
  #endif
  vec4 view = modelViewMatrix * local;
  vView = -view.xyz;
  vNormal = normalMatrix * normalLocal;
  vWorld = (modelMatrix * local).xyz;
  vLocal = position;
  #ifdef PRESSED
  vFinish = finish;
  #endif
  #if defined(CYLINDER)
  decalUv = uv;
  #endif
  gl_Position = projectionMatrix * view;
}
`;

const METAL = /* glsl */ `
varying vec3 vWorld;
varying vec3 vLocal;
varying vec3 vView;
varying vec3 vNormal;
uniform float uTime;
uniform float uGlazed;
uniform vec3 sunDirection;
uniform sampler2D artwork;
#ifdef PRESSED
varying vec2 vFinish;
#endif
#if defined(CYLINDER)
varying vec2 decalUv;
#endif

vec3 worldDirection(vec3 direction) {
  return normalize(vec3(dot(viewMatrix[0].xyz,direction),dot(viewMatrix[1].xyz,direction),dot(viewMatrix[2].xyz,direction)));
}

void main() {
  vec3 normal = normalize(vNormal);
  vec3 view = normalize(vView);
  vec3 up = worldDirection(normal);
  vec3 ray = worldDirection(reflect(-view, normal));
  float horizon = ray.y;
  vec3 sand = mix(vec3(.31,.275,.29),vec3(.79,.665,.54),smoothstep(-.87,-.17,horizon));
  vec3 sky = mix(vec3(.60,.68,.74),vec3(.49,.56,.67),smoothstep(.10,.79,horizon));
  vec3 steel = mix(sand,sky,smoothstep(-.07,.12,horizon));
  float horizonBand = exp(-abs(horizon-.009)*13.);
  steel = mix(steel,vec3(.99,.922,.80),.91*horizonBand);
  float sunward = dot(up,sunDirection);
  float sun = max(0.,dot(ray,sunDirection));
  steel += vec3(.27,.195,.12)*pow(sun,14.) + vec3(.39,.32,.23)*pow(sun,170.);
  steel *= .89 + .13*smoothstep(-.61,.63,sunward);
  float incidence = 1.-max(0.,dot(view,normal));
  steel += .033*incidence*incidence;

  #ifdef PRESSED
    vec4 painted = texture2D(artwork,vec2(.5 + vLocal.x / 76.8,.5 - vLocal.z / 57.6));
    float pocket = smoothstep(.10,3.30,-vLocal.y);
    // A sparse grid of repoussé pin marks gives the eye scale as the horizon slides across the steel.
    vec2 repeatAt = vLocal.xz / 1.82;
    repeatAt.x += .5*mod(floor(repeatAt.y),2.);
    vec2 spot = fract(repeatAt)-.5;
    float pixel = max(fwidth(vLocal.x),fwidth(vLocal.z))/1.82;
    float pin = 1.-smoothstep(.048-pixel*.48,.048+pixel*.48,length(spot));
    steel *= 1.-.17*pin*smoothstep(.64,.94,up.y)*(1.-smoothstep(.035,.16,pixel));
    steel *= 1.-.285*pocket;
    vec3 glaze = painted.rgb*(.90+.10*smoothstep(-.65,.62,sunward)-.155*pocket);
    glaze += vec3(.17,.13,.09)*pow(sun,34.) + .018*incidence*incidence;
    if (vFinish.y >= 0.) {
      steel = mix(steel,glaze,painted.a);
      float groove = 1.-smoothstep(.038,.125,abs(vFinish.y-.16));
      steel *= 1.-groove*mix(.19,.26,uGlazed);
      float bead = smoothstep(.25,.96,vFinish.y)*(1.-uGlazed*.68);
      steel = mix(steel,vec3(.96,.91,.80),bead*.68);
    }
  #endif
  #if defined(CYLINDER)
    vec4 painted = texture2D(artwork, decalUv);
    steel = mix(steel, painted.rgb * (.83 + .17 * max(0., dot(normal, view))), painted.a);
  #endif
  gl_FragColor = vec4(steel, 1.);
}
`;

export function steel(artwork?: THREE.Texture, mode?: "PRESSED" | "CYLINDER", glazed = false) {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: METAL,
    defines: mode ? { [mode]: 1 } : {},
    uniforms: {
      uTime: { value: 0 },
      sunDirection: { value: SUN_DIRECTION },
      uGlazed: { value: glazed ? 1 : 0 },
      artwork: { value: artwork ?? null },
    },
  });
}

/** Cotton dhurries drape from the lips of the plates into the sand. */
export function runnerMaterial(shortCrossing = false) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ink: {
        value: shortCrossing
          ? new THREE.Vector3(0.32, 0.49, 0.56)
          : new THREE.Vector3(0.66, 0.25, 0.19),
      },
      gridSize: { value: new THREE.Vector2(11, shortCrossing ? 5 : 13) },
    },
    vertexShader: /* glsl */ `
      varying vec2 cloth;
      varying vec3 orientation;
      void main(){
        cloth=uv;
        orientation=mat3(modelMatrix)*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 cloth;
      varying vec3 orientation;
      uniform vec3 ink;
      uniform vec2 gridSize;
      float band(float x,float lo,float hi) {
        float aa=max(fwidth(x),.0003);
        return smoothstep(lo-aa,lo+aa,x)*(1.-smoothstep(hi-aa,hi+aa,x));
      }
      void main(){
        float x=min(cloth.x,1.-cloth.x);
        float y=min(cloth.y,1.-cloth.y);
        float wobble=.005 + .002*sin(cloth.y*12.) + .0012*sin(cloth.y*47.+cloth.x);
        if (x<wobble) discard;
        vec2 grid = cloth*gridSize + vec2(.026*sin(cloth.y*10.), .037*sin(cloth.x*12.));
        vec2 aa = min(vec2(.45),fwidth(grid));
        vec2 check = smoothstep(vec2(-.09)-aa,vec2(.09)+aa,cos(6.28318*grid));
        vec3 cotton=vec3(.95,.84,.69);
        vec3 dye=ink;
        vec3 color=mix(cotton,dye,.44*(check.x+check.y));
        // Striped selvedges and a white lozenge chain woven across the end bands.
        float border=band(x,.024,.038)+band(x,.053,.063);
        color=mix(color,dye*.88,border);
        float panel=band(y,.041,.111);
        color=mix(color,dye,panel);
        vec2 diamond=abs(vec2(fract(cloth.x*18.+.5)-.5, (y-.076)/.075));
        float lozenge=1.-smoothstep(.29,.35+fwidth(cloth.x)*6.,diamond.x+diamond.y);
        color=mix(color,cotton,panel*lozenge);
        color=mix(color,dye,band(y,.117,.129));
        float warp=floor(cloth.x*85.);
        float end=.007+.009*fract(sin(warp*63.29)*437.179);
        if(y<end || (y<.029 && fract(cloth.x*85.)<.27)) discard;
        color=mix(cotton*.96,color,smoothstep(.028,.032,y));
        vec2 thread=cloth*vec2(78.,96.);
        vec2 weave=cos(thread*6.28318)*(1.-smoothstep(vec2(.16),vec2(.72),fwidth(thread)));
        color *= .92 + .10*dot(normalize(orientation),normalize(vec3(.72,.62,-.32))) + .036*(weave.x+weave.y);
        gl_FragColor=vec4(color,1.);
      }
    `,
  });
}
