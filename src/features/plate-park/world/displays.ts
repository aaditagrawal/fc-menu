import * as THREE from "three";
import type { HudState } from "../contract";
import { COFFEE } from "./features";

function spun(profile: number[][]) {
  return new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    72,
  );
}

/** A davara and tumbler held mid-pour above the high stack. */
export function addDisplays(root: THREE.Group, metal: THREE.ShaderMaterial) {
  const stand = new THREE.Group();
  stand.position.set(COFFEE.x, COFFEE.floor, COFFEE.z);
  stand.rotation.y = -0.27;
  root.add(stand);
  const bowl = new THREE.Mesh(
    spun([
      [0.01, 0.06],
      [4.95, 0.06],
      [5.12, 0.17],
      [5.08, 0.36],
      [4.92, 0.46],
      [5.36, 0.58],
      [6.7, 0.96],
      [8.33, 1.92],
      [9.24, 2.82],
      [9.48, 2.87],
      [9.55, 3.04],
      [9.39, 3.2],
      [9.15, 3.14],
      [8.85, 2.86],
      [7.76, 2.02],
      [6.24, 1.21],
      [4.9, 0.86],
      [0.01, 0.86],
    ]),
    metal,
  );
  stand.add(bowl);

  const tumbler = new THREE.Group();
  tumbler.position.set(-2.6, 15.4, 0.6);
  tumbler.rotation.z = 2.13;
  stand.add(tumbler);
  const cup = new THREE.Mesh(
    spun([
      [0.01, -8.4],
      [2.36, -8.4],
      [2.58, -8.29],
      [2.62, -8.05],
      [2.54, -7.91],
      [2.69, -7.76],
      [3.04, -5.7],
      [3.64, -2.04],
      [3.74, -1.84],
      [3.7, -1.64],
      [3.82, -1.4],
      [3.79, -1.25],
      [3.98, -0.37],
      [4.19, -0.19],
      [4.23, 0.01],
      [4.11, 0.16],
      [3.92, 0.08],
      [3.81, -0.29],
      [3.5, -2.1],
      [2.31, -7.85],
      [0.01, -7.85],
    ]),
    metal,
  );
  // A shallow flute fades into the plain spun neck. Both ends of each flute
  // are on the same metal sheet, with a rounded return on the outer rim.
  const verts = cup.geometry.getAttribute("position");
  for (let i = 0; i < verts.count; i++) {
    const x = verts.getX(i),
      y = verts.getY(i),
      z = verts.getZ(i),
      r = Math.hypot(x, z);
    if (r < 2.4) continue;
    const band =
      THREE.MathUtils.smoothstep(y, -7.8, -6.7) * (1 - THREE.MathUtils.smoothstep(y, -3.3, -2.05));
    const flute = 1 + 0.018 * band * Math.cos(16 * Math.atan2(x, z));
    verts.setXYZ(i, x * flute, y, z * flute);
  }
  cup.geometry.computeVertexNormals();
  const rimMetal = metal.clone();
  rimMetal.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "gl_FragColor = vec4(steel, 1.);",
      `float band=smoothstep(-2.06,-2.01,vLocal.y)*(1.-smoothstep(-1.31,-1.27,vLocal.y));
       steel=mix(steel,steel*vec3(1.05,.80,.53),band*.86);
       gl_FragColor=vec4(steel,1.);`,
    );
  };
  cup.material = rimMetal;
  tumbler.add(cup);
  const coffee = new THREE.ShaderMaterial({
    uniforms: { clock: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 form;
      varying vec3 n;
      varying vec2 streamUv;
      uniform float clock;
      void main(){
        streamUv=uv;
        form=position;
        n=normalize(mat3(modelMatrix)*normal);
        float wave=sin(uv.y*18.85+uv.x*12.-clock*3.7)*sin(uv.x*3.14159);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*.065*wave,1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 form;
      varying vec3 n;
      varying vec2 streamUv;
      uniform float clock;
      void main(){
        float lit=dot(normalize(n),normalize(vec3(.7,.56,.42)));
        float gloss=.5+.5*cos(atan(n.z,n.x)*6.+sin(form.y*1.8+clock*4.)*.17);
        vec3 roast=mix(vec3(.265,.085,.064),vec3(.73,.306,.108),smoothstep(-.5,.62,lit));
        float eddy=sin(streamUv.y*31.+streamUv.x*8.+clock*2.5+.75*sin(streamUv.x*24.-clock*5.));
        roast+=vec3(.25,.17,.10)*smoothstep(.85,.98,gloss)+vec3(.18,.13,.073)*smoothstep(.71,.98,eddy);
        gl_FragColor=vec4(roast,1.);
      }`,
  });
  const lip = new THREE.Vector3(-4.1, -0.07, 0).applyEuler(tumbler.rotation).add(tumbler.position);
  const catchPoint = new THREE.Vector3(lip.x - 2.52, 2.56, lip.z);
  const pour = new THREE.CubicBezierCurve3(
    lip,
    lip.clone().add(new THREE.Vector3(-1.45, -0.38, 0)),
    catchPoint.clone().add(new THREE.Vector3(0.12, 3.3, 0)),
    catchPoint,
  );
  const stream = new THREE.TubeGeometry(pour, 44, 1, 20, false);
  const p = stream.getAttribute("position"),
    st = stream.getAttribute("uv");
  for (let i = 0; i < p.count; i++) {
    const u = st.getX(i),
      a = st.getY(i) * 2 * Math.PI;
    const center = pour.getPointAt(u);
    // A broad sheet over the lip draws into a narrower, twisting rope as it falls.
    const w = (0.39 + 0.48 * (1 - u) ** 4 + 0.21 * u ** 8) * (1 + 0.115 * Math.sin(3 * a + 6 * u));
    p.setXYZ(
      i,
      center.x + (p.getX(i) - center.x) * w,
      center.y + (p.getY(i) - center.y) * w,
      center.z + (p.getZ(i) - center.z) * w * (1 + 0.58 * (1 - u) ** 3),
    );
  }
  stream.computeVertexNormals();
  stand.add(new THREE.Mesh(stream, coffee));
  const darkCoffee = new THREE.MeshBasicMaterial({ color: "#823915" });
  const inside = new THREE.Mesh(
    new THREE.CircleGeometry(3.74, 64).rotateX(-Math.PI / 2),
    darkCoffee,
  );
  inside.position.y = -0.9;
  tumbler.add(inside);
  // Crema breaks into loose freckles and widening rings where the stream lands.
  const crema = new THREE.ShaderMaterial({
    uniforms: {
      clock: { value: 0 },
      impact: { value: new THREE.Vector2(catchPoint.x, catchPoint.z) },
    },
    vertexShader: `varying vec2 p; void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: /* glsl */ `
      uniform float clock;
      uniform vec2 impact;
      varying vec2 p;
      float hash(vec2 a){return fract(sin(dot(a,vec2(31.4,71.2)))*3917.32);}
      void main(){
        float d=length(p-impact);
        float ring=.5+.5*cos(d*4.3-clock*3.);
        float foam=.5+.5*sin(p.x*1.83+sin(p.y*2.1)*1.7)*cos(p.y*.96+.64*sin(p.x*1.5));
        float bubbles=1.-smoothstep(.16,.36,length(fract(p*3.)-.5));
        float froth=smoothstep(.55,.90,foam + .3*exp(-d*.6) + .12*ring);
        vec3 col=mix(vec3(.63,.295,.13),vec3(.96,.75,.47),froth);
        col+=.10*bubbles*hash(floor(p*3.))*froth+.04*ring*exp(-d*.3);
        gl_FragColor=vec4(col,1.);
      }`,
  });
  const surface = new THREE.Mesh(new THREE.CircleGeometry(8.64, 80).rotateX(-Math.PI / 2), crema);
  surface.position.y = 2.67;
  stand.add(surface);
  const bead = new THREE.SphereGeometry(1, 10, 8);
  const foam = new THREE.MeshBasicMaterial({ color: "#e6ac72" });
  const splash = new THREE.InstancedMesh(bead, foam, 15);
  const splashPose = new THREE.Object3D();
  splash.frustumCulled = false;
  stand.add(splash);
  let multiplier = 1;
  return {
    showHud(hud: HudState) {
      multiplier = Math.min(hud.multiplier, 5);
    },
    update(time: number) {
      for (let i = 0; i < 15; i++) {
        const t = (time * (0.76 + (i % 4) * 0.055) + i * 0.618) % 1,
          a = i * 2.4 + 0.12 * Math.sin(time);
        const range = 0.36 + t * (0.56 + 0.22 * (i % 4));
        splashPose.position.set(
          catchPoint.x + range * Math.cos(a),
          2.6 + 4 * t * (1 - t) * (0.44 + 0.17 * (i % 3)),
          catchPoint.z + range * Math.sin(a),
        );
        const radius = (0.062 + 0.042 * (i % 3)) * (0.55 + 0.45 * Math.sin(t * Math.PI));
        splashPose.scale.set(radius, radius * (1.4 - 0.6 * t), radius);
        splashPose.updateMatrix();
        splash.setMatrixAt(i, splashPose.matrix);
      }
      splash.instanceMatrix.needsUpdate = true;
      coffee.uniforms.clock.value = time;
      crema.uniforms.clock.value = time + Math.sin(time) * 0.11 * (multiplier - 1);
    },
  };
}
