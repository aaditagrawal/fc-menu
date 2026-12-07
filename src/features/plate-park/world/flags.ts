import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { PALMS } from "./features";
import { TABLE } from "./tray";

export function beachBanners() {
  const root = new THREE.Group();
  const clock = { value: 0 };
  const panels: THREE.BufferGeometry[] = [];
  const poles: THREE.BufferGeometry[] = [];
  const cloth = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { clock },
    vertexShader: `
      uniform float clock;
      attribute vec3 color;
      varying vec3 dye;
      varying vec2 clothUv;
      varying float fold;
      void main(){
        vec3 p=position;
        float ripple=p.x*.88-p.y*.73-clock*2.8;
        fold=cos(ripple)*uv.x;
        p.z += (.23*sin(ripple)+.14*sin(ripple*1.7))*uv.x;
        p.y += .14*sin(ripple)*uv.x;
        clothUv=uv;
        dye=color;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 dye;
      varying float fold;
      varying vec2 clothUv;
      void main(){
        vec2 uv=clothUv;
        vec3 natural=vec3(.98,.84,.62);
        vec3 col=dye;
        // The crosswise guard stripes and repeated fish are block-printed on cotton.
        vec2 tile=vec2(uv.x,fract(uv.y*3.));
        if(mod(floor(uv.y*3.),2.)>.5) tile.x=1.-tile.x;
        vec2 fish=(tile-vec2(.49,.5))/vec2(.28,.21);
        float body=1.-smoothstep(.93,1.02,length(fish));
        float tail=step(.20,tile.x)*step(tile.x,.34)*step(abs(tile.y-.5),(.35-tile.x)*1.2);
        col=mix(col,natural,max(body,tail));
        col=mix(col,dye,1.-smoothstep(.017,.03,length(tile-vec2(.65,.535))));
        float border=min(uv.y,1.-uv.y);
        if(border<.045 || (border>.062 && border<.073)) col=natural;
        float hem=min(uv.x,1.-uv.x);
        if(hem<.036) col*=.69;
        gl_FragColor=vec4(col*vec3(1.,.91,.84)*(.94+.10*fold),1.);
      }`,
  });
  const palette = [
    [0.63, 0.23, 0.22],
    [0.88, 0.49, 0.18],
    [0.17, 0.53, 0.48],
    [0.28, 0.35, 0.57],
  ];
  const points = [0, 2, 3, 9, 10, 12].map((index, i) => {
    const palm = PALMS[index];
    const x = palm.x + palm.radius * 0.64,
      z = palm.z + palm.radius * 0.28;
    const h = 9 + (i % 3);
    poles.push(new THREE.CylinderGeometry(0.09, 0.12, h, 8).translate(x, TABLE.y + h / 2, z));
    const width = 2.9,
      height = 6.3;
    const panel = new THREE.PlaneGeometry(width, height, 10, 12);
    panel
      .translate(width / 2, -height / 2, 0)
      .rotateY(-0.2 - (i % 3) * 0.24)
      .translate(x, TABLE.y + h, z);
    const tints = new Float32Array(panel.attributes.position.count * 3);
    for (let v = 0; v < tints.length; v += 3) tints.set(palette[i % 4], v);
    panel.setAttribute("color", new THREE.BufferAttribute(tints, 3));
    panels.push(panel);
    return new THREE.Vector3(x, TABLE.y + h - 0.12, z);
  });
  const mast = new THREE.MeshBasicMaterial({ color: "#24273b" });
  const mastGeometry = mergeGeometries(poles),
    panelGeometry = mergeGeometries(panels);
  root.add(new THREE.Mesh(mastGeometry, mast), new THREE.Mesh(panelGeometry, cloth));
  for (const geo of [...panels, ...poles]) geo.dispose();

  // Bunting marks the long seaward lane. The cord sags from pole to pole.
  const knots: THREE.Vector3[] = [];
  const positions: number[] = [],
    colors: number[] = [];
  for (const [a, b] of [
    [points[2], points[3]],
    [points[3], points[4]],
    [points[4], points[5]],
  ]) {
    const steps = Math.ceil(a.distanceTo(b) / 1.45);
    const at = (t: number) => {
      const p = a.clone().lerp(b, t);
      p.y -= 1.8 * Math.sin(t * Math.PI);
      return p;
    };
    for (let i = 0; i < steps; i++) {
      const left = at(i / steps),
        right = at((i + 0.7) / steps);
      knots.push(left, at((i + 1) / steps));
      const tip = left.clone().lerp(right, 0.52);
      tip.y -= 0.75;
      tip.z += 0.25;
      for (const p of [left, right, tip]) {
        positions.push(...p.toArray());
        colors.push(...palette[i % 4]);
      }
    }
  }
  const cord = new THREE.BufferGeometry().setFromPoints(knots);
  const string = new THREE.LineBasicMaterial({ color: "#3d4050" });
  const triangles = new THREE.BufferGeometry();
  triangles.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  triangles.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  const pennants = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  root.add(new THREE.LineSegments(cord, string), new THREE.Mesh(triangles, pennants));
  return {
    root,
    update(time: number) {
      clock.value = time;
    },
    dispose() {
      for (const part of [
        mastGeometry,
        panelGeometry,
        cloth,
        mast,
        cord,
        string,
        triangles,
        pennants,
      ])
        part.dispose();
    },
  };
}
