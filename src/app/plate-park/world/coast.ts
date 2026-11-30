import { CANOE } from "./landing";
import { sandHeight } from "./shoreline";
import * as THREE from "three";
import { bermGeometry } from "./beach";
import { headland } from "./headland";
import { TABLE } from "./tray";

// A hollow wooden fishing canoe drawn up on the sand above the waterline.
function shoreCanoe() {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  // Each section follows the keel, the outside of both gunwales and the hollow inside.
  const section = [
    [0, 0],
    [-0.7, 0.18],
    [-1, 0.81],
    [-0.9, 0.82],
    [-0.65, 0.33],
    [0, 0.19],
    [0.65, 0.33],
    [0.9, 0.82],
    [1, 0.81],
    [0.7, 0.18],
  ];
  const timber = new THREE.Color("#805846"),
    inside = new THREE.Color("#ac805c");
  const segments = 36;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments,
      span = Math.sin(t * Math.PI),
      beam = 0.035 + span ** 0.78 * 0.87;
    for (let j = 0; j < section.length; j++) {
      const [side, rise] = section[j];
      positions.push(
        (t - 0.5) * 10.6,
        rise * (0.6 + 0.4 * beam) + 0.61 * (1 - span) ** 2,
        beam * side,
      );
      const tint = j >= 3 && j <= 7 ? inside : timber;
      colors.push(tint.r, tint.g, tint.b);
      if (!i) continue;
      const a = (i - 1) * section.length + j,
        b = (i - 1) * section.length + ((j + 1) % section.length);
      indices.push(a, b, a + section.length, b, b + section.length, a + section.length);
    }
  }
  const hull = new THREE.BufferGeometry();
  hull.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  hull.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  hull.setIndex(indices);
  hull.computeVertexNormals();
  const wood = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const canoe = new THREE.Mesh(hull, wood);
  const seatMaterial = new THREE.MeshLambertMaterial({ color: "#9e7959" });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.1, 1.44), seatMaterial);
  seat.position.set(-0.82, 0.61, 0);
  canoe.add(seat);
  canoe.position.set(CANOE.x, sandHeight(CANOE.x, CANOE.z) - 0.05, CANOE.z);
  canoe.rotation.set(0.1, CANOE.yaw, 0);
  canoe.castShadow = seat.castShadow = true;
  canoe.receiveShadow = seat.receiveShadow = true;
  return {
    canoe,
    dispose() {
      hull.dispose();
      wood.dispose();
      seat.geometry.dispose();
      seatMaterial.dispose();
    },
  };
}

// The sail is cut in horizontal sections so its belly catches the side light.
function offshoreSailboat() {
  const { canoe, dispose: disposeHull } = shoreCanoe();
  canoe.position.set(132, TABLE.y - 3.86, -39);
  canoe.rotation.set(0, -0.62, 0);
  const timber = new THREE.MeshLambertMaterial({ color: "#795949" });
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.1, 5.7, 10), timber);
  mast.position.set(-0.75, 3.08, 0);
  const cloth = new THREE.MeshLambertMaterial({ color: "#d7a16d", side: THREE.DoubleSide });
  const points: number[] = [],
    indices: number[] = [];
  for (let row = 0; row <= 9; row++) {
    const v = row / 9,
      width = 5.9 * (1 - v);
    for (let col = 0; col <= 8; col++) {
      const u = col / 8;
      points.push(
        -0.74 + width * u,
        1.06 + v * 4.78 + 0.44 * u * (1 - v),
        0.085 + 0.81 * Math.sin(Math.PI * u) * (1 - v) * (0.62 + 0.38 * Math.sin(v * Math.PI)),
      );
      if (row && col) {
        const i = row * 9 + col;
        indices.push(i - 10, i - 9, i - 1, i - 1, i - 9, i);
      }
    }
  }
  const panel = new THREE.BufferGeometry();
  panel.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  panel.setIndex(indices);
  panel.computeVertexNormals();
  canoe.add(mast, new THREE.Mesh(panel, cloth));
  return {
    canoe,
    dispose() {
      disposeHull();
      mast.geometry.dispose();
      timber.dispose();
      panel.dispose();
      cloth.dispose();
    },
  };
}

export function buildCoast() {
  const root = new THREE.Group();
  const shore = headland();
  const { canoe, dispose: disposeCanoe } = shoreCanoe();
  const sailboat = offshoreSailboat();
  const berm = new THREE.Mesh(
    bermGeometry(),
    new THREE.MeshLambertMaterial({ vertexColors: true }),
  );
  berm.receiveShadow = true;
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(850, 96).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: { clock: { value: 0 } },
      vertexShader: `varying vec3 at; void main(){vec4 p=modelMatrix*vec4(position,1.);at=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
      fragmentShader: `varying vec3 at; uniform float clock;
        void main(){
          vec2 p=at.xz;
          vec3 sight=at-cameraPosition;
          float distanceToEye=length(sight);
          float west=.5+.5*dot(normalize(sight).xz,normalize(vec2(-.65,-.76)));
          vec3 horizon=mix(vec3(.86,.835,.85),vec3(.96,.825,.82),west);
          float fade=smoothstep(85.,470.,distanceToEye);
          vec3 sea=mix(vec3(.48,.69,.72),horizon,fade);
          float phase=p.y*.14+.58*sin(p.x*.094+p.y*.028)+.31*sin(p.x*.049-p.y*.13)+clock*.084;
          float pixel=fwidth(phase);
          float crest=1.-smoothstep(.025,.075+pixel*.45,abs(fract(phase)-.5));
          float broken=smoothstep(.5,1.15,sin(p.x*.32+p.y*.11)+.5*sin(p.x*.17-p.y*.21));
          sea+=vec3(.061,.066,.056)*crest*broken*(1.-smoothstep(.08,.39,pixel))*(1.-fade);
          gl_FragColor=vec4(sea,1.);
        }`,
    }),
  );
  water.position.y = TABLE.y - 3.56;
  // Like the sand and the sky, the sea is a backdrop: draw it after the land.
  water.renderOrder = 2;
  root.add(shore.root, berm, water, canoe, sailboat.canoe);
  return {
    root,
    update(time: number) {
      water.material.uniforms.clock.value = time;
      sailboat.canoe.rotation.x = 0.036 * Math.sin(time * 0.84);
      sailboat.canoe.position.y = TABLE.y - 3.86 + 0.07 * Math.sin(time * 0.65);
    },
    dispose() {
      disposeCanoe();
      sailboat.dispose();
      shore.dispose();
      berm.geometry.dispose();
      berm.material.dispose();
      water.geometry.dispose();
      water.material.dispose();
    },
  };
}
