import * as T from "three";
import { RiderParts, type Point } from "./riderParts";

const PAINT = "#2651ce",
  FLASH = "#80d5fc",
  FORK = "#172a69",
  DARK = "#292b36";
const ALLOY = "#b8c5ca",
  WALL = "#bd8b62";
export const AXLE = 0.405,
  WHEELBASE = 1.64,
  CRANK = 0.205,
  BB_Y = 0.48,
  BB_Z = 0.05;
export const GRIP_Y = 1.335,
  GRIP_X = 0.435,
  GRIP_Z = -0.615;
export const PEDAL_X = 0.157;

function wheel(parent: T.Object3D, material: T.Material, z: number) {
  const parts = new RiderParts(material);
  parts.hoop([0, 0, 0], AXLE - 0.057, 0.057, DARK);
  for (const s of [-1, 1]) {
    parts.hoop([s * 0.028, 0, 0], AXLE - 0.062, 0.032, WALL);
    parts.hoop([s * 0.037, 0, 0], AXLE - 0.095, 0.015, "#928677");
    parts.hoop([s * 0.031, 0, 0], AXLE - 0.108, 0.014, ALLOY);
    parts.hoop([s * 0.044, 0, 0], AXLE - 0.064, 0.014, CREAM_WALL, 0.4, 1.05 + s * 0.4);
    parts.rod([s * 0.055, 0, 0], [s * 0.069, 0, 0], 0.079, ALLOY);
    for (let i = 0; i < 14; i++) {
      const a = (2 * Math.PI * (i + s * 0.25)) / 14,
        b = a + s * 0.45 * (i % 2 ? 1 : -1);
      parts.rod(
        [s * 0.052, Math.cos(b) * 0.063, Math.sin(b) * 0.063],
        [s * 0.025, Math.cos(a) * 0.3, Math.sin(a) * 0.3],
        0.0055,
        "#909aa3",
      );
    }
  }
  for (const side of [-1, 1]) {
    parts.block([side * 0.017, 0.18, 0.09], [0.02, 0.105, 0.028], 0.007, FLASH, -0.54);
    parts.block([side * 0.017, -0.18, -0.09], [0.02, 0.105, 0.028], 0.007, CREAM_WALL, -0.54);
  }
  parts.rod([-0.115, 0, 0], [0.115, 0, 0], 0.039, DARK);
  parts.rod([-0.032, -0.289, 0.085], [-0.032, -0.261, 0.079], 0.011, DARK);
  const mesh = parts.finish(parent);
  mesh.position.set(0, AXLE, z);
  return mesh;
}
const CREAM_WALL = "#f5ceb0";

export function buildBmx(parent: T.Group, material: T.Material, lamp: T.Material) {
  const frame = new RiderParts(material);
  const head: Point = [0, 1.04, -0.6],
    headFoot: Point = [0, 0.846, -0.68];
  const crank: Point = [0, BB_Y, BB_Z],
    seat: Point = [0, 0.925, 0.27];
  frame.rod(crank, headFoot, 0.05, PAINT, 0.058);
  frame.rod(seat, head, 0.044, PAINT, 0.05);
  frame.rod(crank, seat, 0.046, PAINT);
  frame.rod(headFoot, head, 0.065, PAINT);
  frame.rod([0, 0.585, -0.175], [0, 0.621, -0.246], 0.052, FLASH);
  frame.rod([0, 0.628, -0.258], [0, 0.638, -0.277], 0.053, FORK);
  frame.rod([0, 0.935, 0.269], [0, 1.008, 0.302], 0.032, ALLOY);
  frame.rod([0, 0.932, 0.27], [0, 0.963, 0.285], 0.052, DARK);
  frame.ellipsoid([0, 1.033, 0.32], [0.124, 0.056, 0.201], DARK, -0.025);
  frame.ellipsoid([0, 1.014, 0.19], [0.087, 0.042, 0.103], "#3f4351");
  frame.rod([-0.106, BB_Y, BB_Z], [0.106, BB_Y, BB_Z], 0.073, FORK);
  for (const s of [-1, 1]) {
    const axle: Point = [s * 0.099, AXLE, WHEELBASE / 2];
    frame.rod(axle, [s * 0.044, seat[1] - 0.042, seat[2]], 0.025, PAINT);
    frame.curve([[s * 0.066, BB_Y, BB_Z], [s * 0.099, 0.435, 0.28], axle], 0.03, PAINT);
    frame.rod([s * 0.089, AXLE, 0.82], [s * 0.126, AXLE, 0.82], 0.07, FORK);
    frame.rod([s * 0.119, AXLE, 0.82], [s * 0.248, AXLE, 0.82], 0.045, DARK);
    frame.rod([s * 0.237, AXLE, 0.82], [s * 0.252, AXLE, 0.82], 0.045, ALLOY);
  }
  // A taut chain returns below the chainring, closing around the rear driver.
  frame.curve(
    [
      [0.105, 0.447, 0.82],
      [0.105, 0.587, 0.08],
      [0.105, 0.578, -0.004],
      [0.105, 0.49, -0.064],
      [0.105, 0.393, -0.011],
      [0.105, 0.364, 0.06],
      [0.105, 0.365, 0.81],
      [0.105, 0.383, 0.849],
      [0.105, 0.424, 0.864],
      [0.105, 0.447, 0.82],
    ],
    0.009,
    DARK,
  );
  frame.hoop([0.101, BB_Y, BB_Z], 0.103, 0.011, ALLOY);
  frame.hoop([0.102, AXLE, 0.82], 0.042, 0.011, ALLOY);
  frame.block([0, 0.968, 0.342], [0.119, 0.064, 0.07], 0.015, DARK);
  const tail = new RiderParts(lamp);
  tail.block([0, 0.973, 0.381], [0.106, 0.037, 0.013], 0.006, "#ff5040");
  tail.finish(parent);
  frame.finish(parent);
  const rearWheel = wheel(parent, material, WHEELBASE / 2);

  // Headset is the steering pivot. The fork, wheel, brake cable and bars turn together.
  const fork = new T.Group();
  fork.position.set(0, 1.04, -0.6);
  parent.add(fork);
  const front = new RiderParts(material);
  front.rod([0, -0.04, -0.03], [0, 0.073, 0.03], 0.046, ALLOY);
  front.rod([0, 0.038, 0.008], [0, 0.082, 0.014], 0.059, DARK);
  front.block([0, 0.085, -0.025], [0.105, 0.072, 0.148], 0.016, FORK);
  front.rod([-0.075, -0.22, -0.085], [0.075, -0.22, -0.085], 0.047, FORK);
  for (const s of [-1, 1]) {
    front.curve(
      [
        [s * 0.04, -0.19, -0.08],
        [s * 0.085, -0.295, -0.111],
        [s * 0.099, -0.522, -0.17],
        [s * 0.103, AXLE - 1.04, -0.22],
      ],
      0.032,
      FORK,
    );
    front.rod([s * 0.096, AXLE - 1.04, -0.22], [s * 0.21, AXLE - 1.04, -0.22], 0.042, DARK);
    front.rod([s * 0.192, AXLE - 1.04, -0.22], [s * 0.217, AXLE - 1.04, -0.22], 0.042, ALLOY);
    front.curve(
      [
        [0, 0.096, -0.068],
        [s * 0.108, 0.099, -0.067],
        [s * 0.205, 0.27, -0.052],
        [s * 0.263, 0.286, -0.05],
        [s * GRIP_X, GRIP_Y - 1.04, GRIP_Z + 0.6],
      ],
      0.019,
      ALLOY,
    );
    front.rod([s * 0.315, 0.29, -0.042], [s * 0.475, 0.298, -0.006], 0.032, DARK);
    front.rod([s * 0.305, 0.289, -0.045], [s * 0.324, 0.291, -0.04], 0.039, FLASH);
    front.rod([s * 0.47, 0.298, -0.007], [s * 0.484, 0.3, -0.005], 0.034, ALLOY);
  }
  front.rod([-0.19, 0.236, -0.055], [0.19, 0.236, -0.055], 0.012, ALLOY);
  front.curve(
    [
      [0.315, 0.28, -0.057],
      [0.304, 0.215, -0.14],
      [0.13, 0.045, -0.221],
      [-0.07, -0.06, -0.14],
      [0.008, -0.178, -0.062],
    ],
    0.009,
    DARK,
  );
  front.rod([0.305, 0.276, -0.051], [0.378, 0.252, -0.099], 0.012, ALLOY);
  front.block([0.078, 0.117, -0.115], [0.095, 0.072, 0.114], 0.016, DARK);
  const lens = new RiderParts(lamp);
  lens.block([0.078, 0.117, -0.173], [0.076, 0.041, 0.014], 0.007, "#fff4bb");
  lens.finish(fork);
  front.finish(fork);
  const frontWheel = wheel(fork, material, -0.22);
  frontWheel.position.y -= 1.04;
  const spindle = new T.Group();
  spindle.position.set(0, BB_Y, BB_Z);
  parent.add(spindle);
  const cranks = new RiderParts(material);
  for (const s of [-1, 1]) {
    cranks.rod([s * 0.094, 0, 0], [s * 0.124, 0, s * CRANK], 0.02, ALLOY, 0.026);
    cranks.rod([s * 0.12, 0, s * CRANK], [s * 0.21, 0, s * CRANK], 0.016, DARK);
    for (let i = 0; i < 3; i++) {
      const a = (i * 2 * Math.PI) / 3 + (s > 0 ? 0 : Math.PI);
      cranks.rod([0.103, 0, 0], [0.103, 0.097 * Math.sin(a), 0.097 * Math.cos(a)], 0.012, FORK);
    }
  }
  cranks.finish(spindle);
  const pedals = [-1, 1].map(() => {
    const pedal = new RiderParts(material);
    pedal.block([0, 0, 0], [0.143, 0.034, 0.158], 0.009, DARK);
    for (const z of [-0.061, 0.061])
      pedal.block([0, 0.016, z], [0.127, 0.012, 0.018], 0.003, ALLOY);
    return pedal.finish(parent);
  });
  return { rearWheel, frontWheel, fork, spindle, pedals };
}
