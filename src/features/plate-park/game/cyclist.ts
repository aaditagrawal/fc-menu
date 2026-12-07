import * as T from "three";
import { RiderParts } from "./riderParts";
import { GRIP_X, GRIP_Y, GRIP_Z } from "./bmx";

const SKIN = "#b87552",
  SHADOW = "#995c45",
  HAIR = "#332728",
  NAVY = "#273647";
const JERSEY = "#f0e8d4",
  BLUE = "#566c72",
  TEAL = "#79978a";
const SOLE = "#eee3ca",
  RUBBER = "#454552",
  HELMET = "#f4b343",
  GLOVE = "#38465a";
const TAU = Math.PI * 2;

function upperBody(parent: T.Object3D, fabric: T.Material) {
  const jersey = new RiderParts(fabric);
  jersey.profile(
    [
      [0, 0.155, 0.112, 0.014],
      [0.06, 0.174, 0.126, 0.014],
      [0.16, 0.151, 0.119, 0.01],
      [0.32, 0.183, 0.129],
      [0.48, 0.224, 0.141, -0.005],
      [0.55, 0.205, 0.117],
      [0.585, 0.091, 0.076],
    ],
    JERSEY,
  );
  jersey.profile(
    [
      [0.006, 0.158, 0.116, 0.014],
      [0.04, 0.173, 0.126, 0.014],
      [0.059, 0.175, 0.13, 0.014],
    ],
    "#c7ccbb",
  );
  jersey.profile(
    [
      [0.508, 0.223, 0.139, -0.005],
      [0.553, 0.205, 0.123],
      [0.585, 0.097, 0.077],
    ],
    BLUE,
  );
  jersey.profile(
    [
      [0.567, 0.112, 0.087],
      [0.589, 0.101, 0.079],
      [0.596, 0.088, 0.07],
    ],
    TEAL,
  );
  jersey.profile(
    [
      [0.572, 0.078, 0.068],
      [0.668, 0.072, 0.063, -0.013],
      [0.705, 0.081, 0.066, -0.023],
    ],
    SKIN,
  );
  for (const s of [-1, 1]) {
    jersey.curve(
      [
        [s * 0.195, 0.525, 0.065],
        [s * 0.188, 0.495, 0.087],
        [s * 0.157, 0.448, 0.104],
        [s * 0.087, 0.44, 0.123],
      ],
      0.006,
      TEAL,
    );
    jersey.curve(
      [
        [s * 0.164, 0.401, 0.082],
        [s * 0.144, 0.29, 0.071],
        [s * 0.145, 0.16, 0.049],
        [s * 0.159, 0.055, 0.055],
      ],
      0.0034,
      "#a6b5ad",
    );
  }
  // A stitched rear pocket follows the curve of the lower back.
  jersey.curve(
    [
      [-0.123, 0.194, 0.076],
      [-0.077, 0.168, 0.119],
      [0.009, 0.171, 0.133],
      [0.084, 0.176, 0.112],
      [0.119, 0.195, 0.081],
    ],
    0.005,
    "#9ba79c",
  );
  jersey.curve(
    [
      [-0.12, 0.272, 0.09],
      [-0.056, 0.256, 0.13],
      [0.049, 0.251, 0.125],
      [0.114, 0.264, 0.09],
    ],
    0.007,
    "#e0b889",
  );
  jersey.curve(
    [
      [0.001, 0.17, 0.135],
      [0, 0.208, 0.132],
      [0, 0.252, 0.135],
    ],
    0.0034,
    "#a5b1a7",
  );
  return jersey.finish(parent);
}

function portrait(parent: T.Object3D, fabric: T.Material) {
  const face = new RiderParts(fabric);
  face.profile(
    [
      [-0.143, 0.061, 0.066, -0.042],
      [-0.127, 0.093, 0.104, -0.035],
      [-0.084, 0.128, 0.118, -0.022],
      [-0.027, 0.145, 0.138],
      [0.029, 0.151, 0.143, 0.002],
      [0.105, 0.148, 0.143, 0.008],
      [0.167, 0.115, 0.116, 0.008],
      [0.195, 0.045, 0.063, 0.007],
    ],
    SKIN,
  );
  face.ellipsoid([0, -0.007, -0.142], [0.028, 0.063, 0.027], SKIN, -0.3);
  face.ellipsoid([0, -0.048, -0.16], [0.033, 0.024, 0.031], "#bd7b52");
  for (const s of [-1, 1]) {
    face.ellipsoid([s * 0.136, -0.01, 0.018], [0.031, 0.051, 0.032], SKIN);
    face.ellipsoid([s * 0.16, -0.012, 0.018], [0.01, 0.028, 0.017], SHADOW);
    face.ellipsoid([s * 0.064, 0.014, -0.126], [0.032, 0.011, 0.01], "#e1c4a5");
    face.ellipsoid([s * 0.064, 0.016, -0.136], [0.012, 0.01, 0.006], HAIR);
    face.curve(
      [
        [s * 0.035, 0.038, -0.138],
        [s * 0.067, 0.047, -0.132],
        [s * 0.1, 0.043, -0.112],
      ],
      0.008,
      HAIR,
    );
    face.curve(
      [
        [s * 0.029, -0.089, -0.135],
        [s * 0.015, -0.092, -0.144],
        [0, -0.093, -0.145],
      ],
      0.004,
      "#8d5144",
    );
    face.ellipsoid([s * 0.139, 0.034, 0.046], [0.02, 0.069, 0.061], HAIR);
  }
  face.ellipsoid([0, 0.025, 0.097], [0.146, 0.121, 0.084], HAIR);
  const curls = [
    [-0.105, 0.003, 0.105],
    [-0.064, -0.021, 0.128],
    [-0.018, -0.011, 0.145],
    [0.027, -0.02, 0.138],
    [0.071, -0.011, 0.122],
    [0.114, 0.003, 0.101],
  ];
  for (const [x, y, z] of curls) face.ellipsoid([x, y, z], [0.043, 0.043, 0.038], HAIR);
  face.profile(
    [
      [0.053, 0.156, 0.159, 0.007],
      [0.067, 0.168, 0.17, 0.009],
      [0.085, 0.17, 0.174, 0.011],
    ],
    NAVY,
  );
  face.profile(
    [
      [0.071, 0.169, 0.174, 0.011],
      [0.106, 0.177, 0.179, 0.012],
      [0.167, 0.167, 0.17, 0.013],
      [0.213, 0.13, 0.139, 0.014],
      [0.246, 0.067, 0.085, 0.012],
      [0.253, 0.019, 0.028, 0.009],
    ],
    HELMET,
  );
  for (const s of [-1, 1]) {
    face.curve(
      [
        [s * 0.172, 0.116, 0.069],
        [s * 0.155, 0.158, 0.076],
        [s * 0.132, 0.191, 0.082],
      ],
      0.011,
      "#945f45",
    );
    face.curve(
      [
        [s * 0.062, 0.235, -0.043],
        [s * 0.072, 0.242, 0.001],
        [s * 0.069, 0.234, 0.069],
      ],
      0.01,
      NAVY,
    );
    face.curve(
      [
        [s * 0.15, 0.074, -0.062],
        [s * 0.15, -0.042, -0.008],
        [s * 0.09, -0.112, 0.008],
        [s * 0.048, -0.129, -0.008],
      ],
      0.008,
      NAVY,
    );
    face.curve(
      [
        [s * 0.159, 0.071, 0.072],
        [s * 0.151, 0.021, 0.059],
        [s * 0.15, -0.042, -0.008],
      ],
      0.007,
      NAVY,
    );
  }
  face.curve(
    [
      [-0.055, 0.091, 0.177],
      [0, 0.085, 0.184],
      [0.055, 0.091, 0.177],
    ],
    0.01,
    "#faf0d3",
  );
  face.curve(
    [
      [0, 0.09, 0.185],
      [0, 0.16, 0.178],
      [0, 0.222, 0.132],
      [0, 0.25, 0.074],
      [0, 0.256, 0.01],
      [0, 0.244, -0.068],
      [0, 0.21, -0.131],
      [0, 0.141, -0.165],
    ],
    0.01,
    "#f9e4b3",
  );
  return face.finish(parent);
}

function leg(parent: T.Object3D, material: T.Material) {
  const upper = new RiderParts(material),
    lower = new RiderParts(material),
    shoe = new RiderParts(material);
  upper.profile(
    [
      [0, 0.096, 0.107],
      [0.15, 0.118, 0.122],
      [0.4, 0.113, 0.105],
      [0.69, 0.089, 0.089],
      [0.87, 0.078, 0.076],
    ],
    NAVY,
  );
  upper.profile(
    [
      [0.7, 0.088, 0.091],
      [0.756, 0.085, 0.086],
      [0.77, 0.083, 0.084],
    ],
    "#557185",
  );
  upper.profile(
    [
      [0.82, 0.077, 0.073],
      [0.94, 0.07, 0.072],
      [1, 0.067, 0.066],
    ],
    SKIN,
  );
  lower.profile(
    [
      [0, 0.073, 0.071],
      [0.14, 0.074, 0.069],
      [0.31, 0.084, 0.078, -0.009],
      [0.5, 0.075, 0.069, -0.011],
      [0.81, 0.045, 0.049],
      [1, 0.041, 0.041],
    ],
    SKIN,
  );
  lower.profile(
    [
      [-0.035, 0.074, 0.072],
      [0.046, 0.08, 0.076],
      [0.15, 0.074, 0.072],
    ],
    "#485466",
  );
  lower.ellipsoid([0, 0.041, 0.055], [0.071, 0.123, 0.03], NAVY);
  lower.profile(
    [
      [0.645, 0.059, 0.057],
      [0.7, 0.06, 0.058],
      [0.85, 0.051, 0.052],
      [1.035, 0.05, 0.048],
    ],
    SOLE,
  );
  lower.profile(
    [
      [0.69, 0.061, 0.058],
      [0.726, 0.06, 0.058],
    ],
    BLUE,
  );
  lower.profile(
    [
      [0.75, 0.058, 0.056],
      [0.775, 0.057, 0.055],
    ],
    TEAL,
  );
  shoe.profile(
    [
      [-0.07, 0.067, 0.13, -0.046],
      [-0.055, 0.071, 0.138, -0.046],
      [-0.024, 0.072, 0.138, -0.048],
    ],
    SOLE,
  );
  shoe.profile(
    [
      [-0.027, 0.071, 0.134, -0.047],
      [0.002, 0.066, 0.13, -0.048],
      [0.038, 0.059, 0.105, -0.03],
      [0.066, 0.052, 0.049, 0.011],
    ],
    "#b86c48",
  );
  shoe.ellipsoid([0, 0.029, -0.09], [0.045, 0.025, 0.072], RUBBER);
  for (let i = 0; i < 3; i++)
    shoe.rod(
      [-0.029, 0.049 - i * 0.004, -0.055 - i * 0.027],
      [0.029, 0.05 - i * 0.004, -0.065 - i * 0.027],
      0.0045,
      SOLE,
    );
  return { upper: upper.finish(parent), lower: lower.finish(parent), end: shoe.finish(parent) };
}

function arm(parent: T.Object3D, material: T.Material) {
  const upper = new RiderParts(material),
    lower = new RiderParts(material),
    hand = new RiderParts(material);
  upper.profile(
    [
      [-0.05, 0.064, 0.069],
      [0.08, 0.089, 0.088],
      [0.27, 0.085, 0.083],
      [0.49, 0.073, 0.073],
      [0.68, 0.061, 0.063],
    ],
    BLUE,
  );
  upper.profile(
    [
      [0.55, 0.069, 0.069],
      [0.62, 0.065, 0.066],
    ],
    TEAL,
  );
  upper.profile(
    [
      [0.666, 0.059, 0.061],
      [0.79, 0.057, 0.056],
      [1, 0.047, 0.052],
    ],
    SKIN,
  );
  lower.profile(
    [
      [0, 0.05, 0.051],
      [0.2, 0.059, 0.062],
      [0.42, 0.055, 0.051],
      [0.79, 0.038, 0.039],
      [1, 0.035, 0.038],
    ],
    SKIN,
  );
  lower.profile(
    [
      [0.84, 0.039, 0.04],
      [0.96, 0.04, 0.04],
      [1, 0.037, 0.042],
    ],
    GLOVE,
  );
  hand.ellipsoid([0, 0.008, 0], [0.05, 0.039, 0.063], GLOVE);
  hand.ellipsoid([0, 0.032, -0.006], [0.037, 0.01, 0.038], TEAL);
  for (let j = 0; j < 4; j++)
    hand.ellipsoid([-0.031 + j * 0.021, -0.014, -0.031], [0.012, 0.03, 0.03], GLOVE, 0.3);
  return { upper: upper.finish(parent), lower: lower.finish(parent), end: hand.finish(parent) };
}

type Limb = ReturnType<typeof arm>;
const axis = new T.Vector3(),
  along = new T.Vector3(),
  pole = new T.Vector3();
const cross = new T.Vector3(),
  side = new T.Vector3(),
  joint = new T.Vector3();
const basis = new T.Matrix4();
const right = new T.Vector3(1, 0, 0);

function align(bone: T.Mesh, from: T.Vector3, to: T.Vector3) {
  along.subVectors(to, from);
  bone.scale.y = along.length();
  along.normalize();
  cross.crossVectors(right, along).normalize();
  side.crossVectors(along, cross);
  basis.makeBasis(side, along, cross);
  bone.quaternion.setFromRotationMatrix(basis);
  bone.position.copy(from);
}

// The knee/elbow and both limb lengths solve against the actual contact point each frame.
function bend(
  limb: Limb,
  origin: T.Vector3,
  end: T.Vector3,
  a: number,
  b: number,
  poleX: number,
  poleZ: number,
) {
  axis.subVectors(end, origin);
  const d = Math.max(0.0001, axis.length());
  axis.divideScalar(d);
  pole.set(poleX, 0, poleZ).addScaledVector(axis, -axis.dot(pole)).normalize();
  const run = Math.min(a, Math.max(0, (a * a - b * b + d * d) / (2 * d)));
  joint
    .copy(origin)
    .addScaledVector(axis, run)
    .addScaledVector(pole, Math.sqrt(Math.max(0, a * a - run * run)));
  align(limb.upper, origin, joint);
  align(limb.lower, joint, end);
}

export function buildCyclist(parent: T.Group, material: T.Material) {
  const torso = upperBody(parent, material);
  const head = portrait(parent, material);
  const hips = new RiderParts(material);
  hips.profile(
    [
      [-0.057, 0.132, 0.101],
      [0, 0.162, 0.128],
      [0.065, 0.159, 0.122],
      [0.1, 0.146, 0.116],
    ],
    NAVY,
  );
  const belt = hips.finish(parent);
  const legs = [leg(parent, material), leg(parent, material)];
  const arms = [arm(parent, material), arm(parent, material)];
  const origin = new T.Vector3(),
    target = new T.Vector3(),
    headCentre = new T.Vector3();
  return (
    phase: number,
    pedalTargets: T.Vector3[],
    steer: number,
    spin: number,
    release: number,
    lean: number,
    compress: number,
    airborne: boolean,
    tabletop: number,
  ) => {
    const sway = Math.sin(phase) * 0.018 * (airborne ? 0 : 1);
    const bob = Math.cos(phase * 2) * 0.014;
    torso.position.set(sway - lean * 0.026, 1.32 + bob - compress * 0.13, 0.165 + compress * 0.082);
    torso.rotation.set(
      -0.61 - 0.2 * compress + 0.06 * Number(airborne),
      0,
      -sway * 1.7 + lean * 0.07,
      "ZXY",
    );
    belt.position.copy(torso.position);
    belt.rotation.set(-0.16, Math.sin(phase) * 0.04, -sway * 1.4);
    headCentre.set(0, 0.774, -0.012).applyQuaternion(torso.quaternion).add(torso.position);
    head.position.copy(headCentre);
    head.rotation.set(-0.065 + compress * 0.075, -steer * 0.52, lean * 0.085 + tabletop * 0.16);
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1;
      origin.set(s * 0.112, -0.008, 0).add(belt.position);
      target.copy(pedalTargets[i]);
      target.y += 0.082;
      target.z += 0.043;
      bend(legs[i], origin, target, 0.503, 0.507, s * 0.24, -1);
      legs[i].end.position.copy(target);
      legs[i].end.rotation.x = Math.sin(phase + (i ? 0 : Math.PI)) * 0.1;
      origin
        .set(s * 0.209, 0.514, -0.007)
        .applyQuaternion(torso.quaternion)
        .add(torso.position);
      // Release during the barspin, then catch the same grip after one turn.
      const yaw = steer + spin * TAU;
      const gripAngle = release > 0 ? steer : yaw;
      const gripZ = GRIP_Z + 0.6;
      target.set(
        s * GRIP_X * Math.cos(gripAngle) + gripZ * Math.sin(gripAngle),
        GRIP_Y,
        -0.6 - s * GRIP_X * Math.sin(gripAngle) + gripZ * Math.cos(gripAngle),
      );
      target.x += s * release * 0.105;
      target.y += release * (i ? 0.105 : 0.185);
      target.z += release * (i ? 0.065 : 0.125);
      bend(arms[i], origin, target, 0.355, 0.342, s * 0.72, 0.8);
      arms[i].end.position.copy(target);
      arms[i].end.rotation.y = gripAngle * 0.78;
    }
  };
}
