import * as THREE from "three";
import { SUN_DIRECTION } from "../look/stage";

/** A light-space depth map of the animated bike alone. Static sunlight is baked separately. */
export function riderShadow(rider: THREE.Object3D, receivers: THREE.Object3D[]) {
  const size = 192;
  const depth = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
  depth.compareFunction = THREE.LessEqualCompare;
  depth.minFilter = depth.magFilter = THREE.LinearFilter;
  const target = new THREE.WebGLRenderTarget(size, size, {
    depthTexture: depth,
    format: THREE.RedFormat,
  });
  const camera = new THREE.OrthographicCamera(-1.85, 1.85, 1.85, -1.85, 0.1, 45);
  const projection = { value: new THREE.Matrix4() };
  const focus = new THREE.Vector3();
  const casters = new THREE.Scene();
  casters.matrixWorldAutoUpdate = false;
  const ink = new THREE.MeshDepthMaterial({ colorWrite: false });
  rider.traverse((part) => {
    if (!(part instanceof THREE.Mesh)) return;
    const caster = new THREE.Mesh(part.geometry, ink);
    caster.matrixWorld = part.matrixWorld;
    caster.matrixWorldAutoUpdate = false;
    casters.add(caster);
  });
  const materials = new Set<THREE.Material>();
  for (const receiver of receivers)
    receiver.traverse((object) => {
      if (!(object instanceof THREE.Mesh) || !object.receiveShadow) return;
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        if (
          material.isMeshStandardMaterial ||
          material.isMeshLambertMaterial ||
          material.isMeshToonMaterial
        )
          materials.add(material);
      }
    });
  for (const material of materials) {
    const previous = material.onBeforeCompile,
      key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + "-cyclist";
    material.onBeforeCompile = function (shader, renderer) {
      previous.call(this, shader, renderer);
      shader.uniforms.cyclistDepth = { value: depth };
      shader.uniforms.cyclistProjection = projection;
      shader.vertexShader =
        "uniform mat4 cyclistProjection; varying vec3 riderUV;\n" +
        shader.vertexShader.replace(
          "#include <project_vertex>",
          `#include <project_vertex>
         vec4 riderReceiver=vec4(transformed,1.);
         #ifdef USE_INSTANCING
          riderReceiver=instanceMatrix*riderReceiver;
         #endif
         riderUV=(cyclistProjection*modelMatrix*riderReceiver).xyz*.5+.5;`,
        );
      shader.fragmentShader =
        "uniform highp sampler2DShadow cyclistDepth; varying vec3 riderUV;\n" +
        shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `if(all(greaterThan(riderUV,vec3(0.))) && all(lessThan(riderUV,vec3(1.)))) {
          vec3 uv=vec3(riderUV.xy,riderUV.z-.00028);
          vec2 k=vec2(.0065,.0025);
          float lit=.25*(texture(cyclistDepth,uv+vec3(k,0.))+texture(cyclistDepth,uv-vec3(k,0.))
                       +texture(cyclistDepth,uv+vec3(-k.y,k.x,0.))+texture(cyclistDepth,uv+vec3(k.y,-k.x,0.)));
          outgoingLight*=mix(vec3(.62,.65,.71),vec3(1.),lit);
        }
        #include <opaque_fragment>`,
        );
    };
    material.needsUpdate = true;
  }
  return {
    setSize(next: number) {
      if (target.width !== next) target.setSize(next, next);
    },
    draw(renderer: THREE.WebGLRenderer) {
      rider.updateWorldMatrix(true, true);
      focus.setFromMatrixPosition(rider.matrixWorld);
      focus.y += 0.85;
      camera.position.copy(focus).addScaledVector(SUN_DIRECTION, 10);
      camera.lookAt(focus);
      camera.updateMatrixWorld();
      projection.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      const previous = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.render(casters, camera);
      renderer.setRenderTarget(previous);
    },
    dispose() {
      target.dispose();
      ink.dispose();
      casters.clear();
    },
  };
}
