import * as THREE from "three";
import { SUN_DIRECTION } from "./stage";

export function coastalHaze(material: THREE.MeshBasicMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.sunDirection = { value: SUN_DIRECTION };
    shader.vertexShader =
      "uniform vec3 sunDirection; varying vec2 maritimeAir;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        vec3 p = (modelMatrix * vec4(transformed,1.)).xyz;
        vec3 travel = p-cameraPosition;
        float distanceFade = smoothstep(38.,410.,length(travel));
        float lowMist = 1.-smoothstep(-3.,41.,p.y);
        maritimeAir = vec2(distanceFade*(.32+.22*lowMist),
                            pow(max(0.,dot(normalize(travel),sunDirection)),3.));`,
      );
    shader.fragmentShader =
      "varying vec2 maritimeAir;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `vec3 haze = mix(vec3(.48,.37,.50),vec3(.87,.59,.43),maritimeAir.y);
         outgoingLight = mix(outgoingLight,haze,maritimeAir.x);
         #include <opaque_fragment>`,
      );
  };
}

// Project mirrored landmarks onto the water they reflect in. The original
// stitched meshes provide the silhouette, including the colour of each hull.
export function reflectionMaterial(waterLevel: number) {
  return new THREE.ShaderMaterial({
    uniforms: { level: { value: waterLevel }, clock: { value: 0 } },
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float level;
      uniform float clock;
      varying vec2 surface;
      varying float height;
      varying vec3 pigment;
      void main() {
        vec3 p = (modelMatrix*vec4(position,1.)).xyz;
        height = level-p.y;
        pigment = color;
        p.y = level-max(0.,height);
        float eyeHeight = max(.01,cameraPosition.y-level);
        float fraction = eyeHeight/(eyeHeight+max(0.,height));
        surface = mix(cameraPosition.xz,p.xz,fraction);
        float ruffle = sin(surface.y*.91+clock*.81+.64*sin(surface.x*.48));
        p.x += min(.86,.065+.051*max(0.,height))*ruffle;
        surface.x = mix(cameraPosition.x,p.x,fraction);
        vec4 mirrored = projectionMatrix*viewMatrix*vec4(p,1.);
        vec4 plane = projectionMatrix*viewMatrix*vec4(surface.x,level+.024,surface.y,1.);
        gl_Position = mirrored;
        gl_Position.z = plane.z / max(plane.w,.01) * mirrored.w;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float clock;
      varying vec2 surface;
      varying float height;
      varying vec3 pigment;
      void main() {
        if(height<0.) discard;
        float phase = surface.y*.28 + surface.x*.087 + .44*sin(surface.x*.28) - clock*.21;
        float resolved = 1.-smoothstep(.11,.51,fwidth(phase));
        float wave = smoothstep(-.68,.61,sin(phase*6.2832))*resolved;
        float weight = (.24+.42*wave)*mix(1.,.49,smoothstep(3.,32.,height));
        vec3 tint = mix(sqrt(max(pigment,vec3(0.))),vec3(.38,.45,.57),.47);
        gl_FragColor = vec4(tint,weight);
      }
    `,
  });
}
