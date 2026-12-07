import { SHORE_BANDS, shoreRadius, terraceRadius } from "./shoreline";
import * as THREE from "three";
import { SUN_DIRECTION } from "../look/stage";
import { seeded } from "../look/paint";
import { TABLE } from "./tray";
import { heightAt, plateAt } from "./surface";

// The level riding surface ends at the first contour. Each outer contour
// follows the same perimeter so the beach closes cleanly on all four sides.
export function bermGeometry() {
  const positions: number[] = [];
  const indices: number[] = [];
  const colors: number[] = [];
  const n = 240;
  for (const [along, drop, paint] of SHORE_BANDS) {
    const color = new THREE.Color(paint);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2,
        dx = Math.cos(a),
        dz = Math.sin(a);
      const radius = THREE.MathUtils.lerp(terraceRadius(a), shoreRadius(a), along);
      positions.push(radius * dx, TABLE.y - 0.025 + drop, radius * dz);
      colors.push(color.r, color.g, color.b);
    }
  }
  for (let j = 0; j < SHORE_BANDS.length - 1; j++) {
    for (let i = 0; i < n; i++) {
      const a = j * n + i,
        b = j * n + ((i + 1) % n);
      indices.push(a, b, a + n, b, b + n, a + n);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function cockle() {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const ribs = 26;
  const pearl = new THREE.Color("#fff2d9"),
    umber = new THREE.Color("#c98976");
  for (let row = 0; row <= 7; row++) {
    const r = row / 7;
    for (let j = 0; j <= ribs; j++) {
      const a = (j / ribs - 0.5) * Math.PI * 1.16;
      const flute = j % 2;
      const span = r * (1 + 0.036 * flute);
      positions.push(
        Math.sin(a) * span * 0.67,
        0.22 * (1 - r * r) + 0.065 * flute * r,
        Math.cos(a) * span * 0.94 - 0.25,
      );
      const shade = pearl
        .clone()
        .lerp(umber, (1 - r) * 0.52 + flute * 0.14 + (row === 5 ? 0.12 : 0));
      colors.push(shade.r, shade.g, shade.b);
      if (row && j) {
        const end = row * (ribs + 1) + j;
        indices.push(end - 1, end - ribs - 2, end, end, end - ribs - 2, end - ribs - 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

export function scatterShells(root: THREE.Group) {
  const random = seeded(2357);
  const clumps = [
    [-15, 46],
    [2, 40],
    [-24, 35],
    [32, 43],
    [39, -35],
    [-36, 26],
    [80, 28],
    [109, -57],
  ];
  for (let i = 0; i < 74; i++) clumps.push([(random() - 0.5) * 244, (random() - 0.5) * 218]);
  const points: [number, number][] = [];
  for (const [cx, cz] of clumps) {
    const count = 3 + Math.floor(random() * 7);
    for (let j = 0; j < count; j++) {
      const x = cx + (random() - 0.5) * 5.5,
        z = cz + (random() - 0.5) * 3.3;
      if (!plateAt(x, z) && heightAt(x, z) < TABLE.y + 0.05) points.push([x, z]);
    }
  }
  const shells = new THREE.InstancedMesh(
    cockle(),
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    points.length,
  );
  const shadow = new THREE.InstancedMesh(
    new THREE.CircleGeometry(1, 10).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: "#be8c71" }),
    points.length,
  );
  const stamp = new THREE.Object3D();
  points.forEach(([x, z], i) => {
    const size = 0.15 + 0.52 * random() ** 2;
    const yaw = random() * Math.PI * 2;
    stamp.rotation.set(0, yaw, 0);
    stamp.position.set(x - 0.045 * size, TABLE.y + 0.017, z + 0.05 * size);
    stamp.scale.set(size * 0.67, 1, size * 0.65);
    stamp.updateMatrix();
    shadow.setMatrixAt(i, stamp.matrix);
    stamp.position.set(x, TABLE.y + 0.028, z);
    stamp.scale.setScalar(size);
    stamp.updateMatrix();
    shells.setMatrixAt(i, stamp.matrix);
  });
  root.add(shadow, shells);
}

/** Still water left in shallow hollows as the tide recedes. */
export function tidePools(root: THREE.Group) {
  const clock = { value: 0 };
  const water = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { clock, sun: { value: SUN_DIRECTION } },
    vertexShader: `varying vec2 uvPool; varying vec3 at;
      void main(){uvPool=uv*2.-1.;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);at=w.xyz;
      gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: /* glsl */ `
      uniform float clock; uniform vec3 sun; varying vec2 uvPool; varying vec3 at;
      void main(){
        vec2 p=uvPool;
        p.y+=.24*sin(p.x*3.5+.18*at.x*.08)+.1*sin(p.x*7.);
        float rim=length(p*vec2(1.12,1.60)) + .048*sin(at.x*1.8+at.z*.56) + .04*sin(at.z*2.1);
        float damp=1.-smoothstep(.91,.99,rim);
        if(damp<.01) discard;
        float fill=1.-smoothstep(.78,.83,rim);
        vec3 eye=normalize(at-cameraPosition);
        float flick=sin(at.z*2.7+sin(at.x*.51+clock*.2)*.9-clock*.8);
        float breeze=sin(at.x*.55-at.z*.8+clock*.5);
        float streak=flick*.016+breeze*.009;
        vec3 r=reflect(eye,normalize(vec3(streak*.4,1.,streak)));
        float sky=smoothstep(.05,.62,r.y);
        vec3 reflected=mix(vec3(1.,.72,.59),vec3(.66,.65,.81),sky);
        vec2 alongSun=normalize(sun.xz);
        float across=abs(dot(r.xz,vec2(-alongSun.y,alongSun.x))+.02*sin(at.z*.3));
        float glint=exp(-across*23.)*max(0.,dot(r.xz,alongSun));
        reflected+=vec3(.19,.19,.13)*glint*smoothstep(-.4,.8,flick);
        float glass=(.45+.5*pow(1.-max(0.,-eye.y),2.))*(1.-smoothstep(.59,.89,rim)*.54);
        vec3 pool=mix(vec3(.48,.58,.60),reflected,glass);
        float ripple=abs(fract(at.z*1.7+.33*sin(at.x*1.6)+.13*sin(at.x*3.2)-clock*.22)-.5);
        float bright=(1.-smoothstep(.012,.042+min(.14,fwidth(at.z)),ripple))*smoothstep(.4,.92,breeze);
        pool+=vec3(.19,.15,.13)*bright*fill;
        pool+=vec3(.14,.12,.095)*(1.-smoothstep(.013,.044,abs(rim-.78)));
        gl_FragColor=vec4(mix(vec3(.66,.49,.43),pool,fill),damp*mix(.32,.93,fill));
      }`,
  });
  const sites = [
    [6, 42, 21, 7.2, -0.19],
    [22, 40, 7, 1.9, 0.12],
    [-34, 45, 13, 3.7, 0.35],
    [-73, 35, 19, 3.1, -0.21],
    [63, 41, 31, 6, -0.22],
    [111, -40, 29, 3.5, 1.3],
    [-13, 82, 42, 8, 0.33],
    [-46, 90, 16, 4, 0.14],
    [42, -99, 24, 4.5, -0.36],
  ];
  const pools = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
    water,
    sites.length,
  );
  const stamp = new THREE.Object3D();
  sites.forEach(([x, z, length, width, angle], i) => {
    stamp.position.set(x, TABLE.y + 0.021, z);
    stamp.scale.set(length * 0.5, 1, width * 0.5);
    stamp.rotation.y = angle;
    stamp.updateMatrix();
    pools.setMatrixAt(i, stamp.matrix);
  });
  root.add(pools);
  return (time: number) => {
    clock.value = time;
  };
}
