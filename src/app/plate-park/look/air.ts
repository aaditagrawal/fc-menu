import * as THREE from "three";
import cloudBanks from "./cloud-banks.webp";

import smallCloudBanks from "./cloud-banks-small.webp";

export function cloudPanorama() {
  const compact = window.matchMedia("(prefers-reduced-data: reduce)").matches;
  const src = compact ? smallCloudBanks.src : cloudBanks.src;
  if (!faithfulBitmaps()) {
    const map = new THREE.TextureLoader().load(src);
    map.premultiplyAlpha = true;
    map.wrapS = THREE.RepeatWrapping;
    return map;
  }
  // Decoding to a flipped, premultiplied bitmap happens off the main thread and
  // cuts the upload a moment into the ride to about a third of an image element's.
  const map = new THREE.Texture();
  map.flipY = map.premultiplyAlpha = false;
  map.wrapS = THREE.RepeatWrapping;
  let disposed = false;
  map.addEventListener("dispose", () => {
    disposed = true;
    if (map.image instanceof ImageBitmap) map.image.close();
  });
  new THREE.ImageBitmapLoader()
    .setOptions({ imageOrientation: "flipY", premultiplyAlpha: "premultiply" })
    .load(src, (bitmap) => {
      if (disposed) return bitmap.close();
      map.image = bitmap;
      map.needsUpdate = true;
    });
  return map;
}

// The same test three's glTF loader uses: Safari and early Firefox ignore some
// bitmap options, which would turn the clouds upside down or fringe them.
function faithfulBitmaps() {
  const agent = navigator.userAgent;
  const firefox = /Firefox\/(\d+)/.exec(agent);
  return (
    "createImageBitmap" in globalThis &&
    !/^((?!chrome|android).)*safari/i.test(agent) &&
    !(firefox && Number(firefox[1]) < 98)
  );
}

export function addAir(root: THREE.Group, clouds: THREE.Texture) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { clouds: { value: clouds }, time: { value: 0 } },
    vertexShader: `
      varying vec3 bearing;
      void main() {
        bearing = position;
        gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + position, 1.);
        gl_Position.z = gl_Position.w * .99999;
      }`,
    fragmentShader: `
      uniform sampler2D clouds;
      uniform float time;
      varying vec3 bearing;
      void main() {
        vec3 ray = normalize(bearing);
        float west = .5 + .5*dot(ray.xz,normalize(vec2(-.65,-.76)));
        vec3 horizon = mix(vec3(.86,.835,.85),vec3(.96,.825,.82),west);
        vec3 sky = mix(horizon,vec3(.57,.77,.87),smoothstep(-.035,.215,ray.y));
        sky = mix(sky,vec3(.32,.64,.84),smoothstep(.14,.58,ray.y));
        float u = atan(ray.x,-ray.z)/6.2831853+.541 + time*.00006;
        vec4 bank = texture2D(clouds,vec2(u,(ray.y+.018)/.61));
        float cover = bank.a*smoothstep(-.006,.065,ray.y);
        float luminance = dot(bank.rgb,vec3(.30,.53,.17))/max(.01,bank.a);
        float light = smoothstep(.45,.76,luminance);
        vec3 cloud = mix(vec3(.83,.75,.81),vec3(1.,.945,.851),light);
        gl_FragColor = vec4(mix(sky,cloud,cover*.86),1.);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(260, 32, 12), material);
  sky.frustumCulled = false;
  sky.renderOrder = 100;
  root.add(sky);
  return (time: number) => {
    material.uniforms.time.value = time;
  };
}
