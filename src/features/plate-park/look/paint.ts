/* oxlint-disable unicorn/no-array-fill-with-reference-type -- CanvasRenderingContext2D.fill accepts a Path2D. */
import * as THREE from "three";
import { platePrints } from "./plate-prints";
import { plateOutline } from "../world/mesh";
import { type Plate } from "../world/tray";

export function canvasPaint(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const paint = canvas.getContext("2d");
  if (!paint) throw new Error("Plate Park needs a 2D canvas for its artwork.");
  paint.lineCap = "round";
  paint.lineJoin = "round";
  return { canvas, paint };
}

export function seeded(seed: number) {
  let value = seed;
  return () => {
    value = (Math.imul(1664525, value) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

export function paintTexture(
  width: number,
  height: number,
  draw: (paint: CanvasRenderingContext2D) => void,
) {
  const { canvas, paint } = canvasPaint(width, height);
  draw(paint);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 4;
  return texture;
}

const TAU = Math.PI * 2;

function outline(points: THREE.Vector2[]) {
  const path = new Path2D();
  points.forEach((p, i) => {
    if (i) path.lineTo(p.x, p.y);
    else path.moveTo(p.x, p.y);
  });
  path.closePath();
  return path;
}

function rimLine(
  g: CanvasRenderingContext2D,
  plate: Plate,
  inset: number,
  color: string,
  width: number,
) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke(outline(plateOutline(plate, inset, 24)));
}

function fish(g: CanvasRenderingContext2D, x: number, z: number, size: number, angle: number) {
  g.save();
  g.translate(x, z);
  g.rotate(angle);
  g.scale(size, size);
  const body = new Path2D("M-1 0Q-.08-.81 1.18 0Q.22.75-1 0ZM-.92-.01L-1.49-.43Q-1.4.05-1.52.44Z");
  g.fill(body);
  g.strokeStyle = "#f3ecda";
  g.lineWidth = 0.058;
  g.stroke(new Path2D("M.49-.29Q.25.02.51.29M-.48-.19Q-.12-.02-.48.16M-.12-.23Q.22-.02-.12.18"));
  g.beginPath();
  g.arc(0.72, -0.065, 0.065, 0, TAU);
  g.stroke();
  g.restore();
}

// The nicks and the divergent ribs are characteristic of a cut plantain leaf on a thali.
function plantain(g: CanvasRenderingContext2D) {
  g.save();
  g.translate(7.1, 6.65);
  g.rotate(-0.15);
  const blade = new Path2D(
    "M-19.9 1.5Q-19.6-3-15.8-6.15Q-11-8.8-5.4-8.6L-6-6.6L-4.6-8.7Q1-9 4.6-8.8L4.2-7.45L5.2-8.86Q13.7-8.5 18.1-5.35Q19.8-3.6 20.35-.25Q18.1 4.7 14.5 6.3L15.2 4.8L13.55 6.7Q6.6 9.3 1.5 8.4L2.4 6.75L.7 8.44Q-7.8 8.6-15.8 5.5Q-18.4 4.15-19.9 1.5Z",
  );
  g.fillStyle = "#426e53";
  g.save();
  g.translate(0.12, 0.23);
  g.fill(blade);
  g.restore();
  g.clip(blade);
  g.fillStyle = "#72a967";
  g.fillRect(-22, -11, 45, 22);
  g.fillStyle = "#508e5c";
  g.fill(new Path2D("M-21 1.6Q-3-1.15 20-.26L23 12H-23Z"));
  for (let rib = -26; rib < 22; rib += 1.42) {
    const base = -0.38 + 0.003 * (rib - 5) ** 2;
    for (const side of [-1, 1]) {
      g.strokeStyle = side < 0 ? "#acd294" : "#96ba72";
      g.lineWidth = 0.115;
      g.beginPath();
      g.moveTo(rib, base);
      g.quadraticCurveTo(rib + 4, base + side * 3.2, rib + 7.3, base + side * 9);
      g.stroke();
      g.strokeStyle = "rgba(54,100,70,.19)";
      g.lineWidth = 0.42;
      g.stroke();
    }
  }
  g.strokeStyle = "#bdd193";
  g.lineWidth = 0.33;
  g.stroke(new Path2D("M-21 1.6Q-.5-1.14 20.7-.26"));
  g.restore();
}

const glaze = {
  spoons: { ivory: "#f2ebd7", ink: "#225776", hairline: "#74a3ad" },
  "high-stack": { ivory: "#f1e8cd", ink: "#246068", hairline: "#739793" },
  tumblers: { ivory: "#d8e5e2", ink: "#296382", hairline: "#e09a53" },
  tilted: { ivory: "#f8e3c5", ink: "#a33d32", hairline: "#d39460" },
};

function stamped(g: CanvasRenderingContext2D, plate: Plate) {
  g.strokeStyle = "rgba(65,78,82,.55)";
  g.lineWidth = 0.1;
  for (const inset of [0.7, 1.02, 2.7, 3.15])
    rimLine(g, plate, inset, "rgba(70,87,89,.48)", inset === 2.7 ? 0.15 : 0.08);
  if (plate.id === "home") {
    plantain(g);
  } else {
    for (const r of [8.8, 9.3, 10.6]) {
      g.lineWidth = 0.12;
      g.strokeStyle = "rgba(60,82,91,.42)";
      g.beginPath();
      g.arc(1.2, 1, r, 0, TAU);
      g.stroke();
    }
  }
}

function porcelain(g: CanvasRenderingContext2D, plate: Plate, colors: typeof glaze.spoons) {
  g.fillStyle = colors.ivory;
  g.fillRect(-39, -29, 78, 58);
  rimLine(g, plate, 0.17, colors.ink, 0.7);
  rimLine(g, plate, 0.94, colors.hairline, 0.19);
  rimLine(g, plate, 2.45, colors.ink, 0.13);
  rimLine(g, plate, 2.83, colors.hairline, 0.09);
  // Slip trailing around the rim. Even spacing follows the straight stretches as well as the arcs.
  const rim = plateOutline(plate, 1.7, 22);
  let carried = 0;
  g.fillStyle = colors.ink;
  for (let i = 0; i < rim.length; i++) {
    const a = rim[i],
      b = rim[(i + 1) % rim.length];
    const length = a.distanceTo(b);
    for (; carried < length; carried += 1.23) {
      const f = carried / length;
      const x = a.x + (b.x - a.x) * f,
        y = a.y + (b.y - a.y) * f;
      g.beginPath();
      g.ellipse(x, y, 0.31, 0.106, Math.atan2(b.y - a.y, b.x - a.x) + 0.49, 0, TAU);
      g.fill();
    }
    carried -= length;
  }
  if (plate.id === "spoons" || plate.id === "tumblers") {
    fish(g, 7.7, 5.7, 2.65, -0.32);
    fish(g, 13.1, 2.1, 1.6, -0.18);
    fish(g, 3.6, 1.5, 1.15, -0.47);
  } else {
    const x = plate.id === "tilted" ? 0 : 5,
      z = plate.id === "tilted" ? 0 : 4;
    const r = plate.id === "tilted" ? 3.15 : 11.3;
    g.save();
    g.translate(x, z);
    for (let i = 0; i < 12; i++) {
      g.rotate(TAU / 12);
      g.fill(
        new Path2D(
          `M 0 ${-r * 0.6}Q ${r * 0.27} ${-r * 0.95} 0 ${-r * 1.19}Q ${-r * 0.27} ${-r * 0.95} 0 ${-r * 0.6}Z`,
        ),
      );
    }
    g.beginPath();
    g.arc(0, 0, r * 0.48, 0, TAU);
    g.arc(0, 0, r * 0.32, 0, TAU, true);
    g.fill();
    g.restore();
  }
}

export function trayPaint(plate: Plate, compact: boolean) {
  const width = compact ? 1024 : 1536;
  return paintTexture(width, width * 0.75, (g) => {
    g.translate(width / 2, width * 0.375);
    g.scale(width / 76.8, width / 76.8);
    if (plate.id === "home" || plate.id === "flipped") stamped(g, plate);
    else porcelain(g, plate, glaze[plate.id]);
    platePrints(g, plate);
  });
}

export function cupPaint() {
  return paintTexture(512, 128, (g) => {
    for (const [y, h, c] of [
      [12, 1.4, "#717f86"],
      [16, 1.7, "#edf4e6"],
      [79, 3, "#647e88"],
      [85, 1.5, "#f7ebd2"],
      [92, 2, "#6d8e95"],
    ] as const) {
      g.fillStyle = c;
      g.fillRect(0, y, 512, h);
    }
  });
}
