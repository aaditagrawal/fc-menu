/* oxlint-disable unicorn/no-array-fill-with-reference-type -- CanvasRenderingContext2D.fill accepts a Path2D. */
import { bowlsFor, type Plate } from "../world/tray";
import { wellOutline } from "../world/mesh";

const indigo = "#213956";
const cream = "#fff0cd";
const vermilion = "#eb6147";
const mustard = "#f4ac39";
const peacock = "#217a80";
const TAU = 2 * Math.PI;
type Brush = CanvasRenderingContext2D;

function inkPath(g: Brush, data: string, ink: string, dieCut = false) {
  const path = new Path2D(data);
  if (dieCut) {
    g.strokeStyle = indigo;
    g.lineWidth = 0.19;
    g.stroke(path);
    g.strokeStyle = cream;
    g.lineWidth = 0.13;
    g.stroke(path);
  }
  g.fillStyle = ink;
  g.fill(path);
}

function line(g: Brush, data: string, ink: string, width: number) {
  g.strokeStyle = ink;
  g.lineWidth = width;
  g.stroke(new Path2D(data));
}

function dot(g: Brush, x: number, y: number, radius: number, ink: string) {
  g.fillStyle = ink;
  g.beginPath();
  g.arc(x, y, radius, 0, TAU);
  g.fill();
}

// Screen-printed sardine with a forked tail, dark dorsal stripe and a vermilion gill.
function sardine(g: Brush) {
  inkPath(
    g,
    "M-1.03-.03L-1.48-.43L-1.36-.045L-1.51.35L-1.0.15Q-.64.37.11.40L.35.54L.38.37Q.94.25 1.34-.09L1.40-.19Q.83-.53-.02-.46L-.30-.63L-.56-.38Q-.88-.25-1.03-.03Z",
    peacock,
    true,
  );
  inkPath(g, "M-1.03.04Q.08-.18 1.32-.16Q.45.58-.43.29Z", cream);
  inkPath(g, "M.57-.46Q.39-.15.55.26L.39.30Q.19-.01.42-.45Z", vermilion);
  line(
    g,
    "M-.87-.03Q-.19-.31.24-.30M-.65.10L-.45-.01M-.39.13L-.21.02M-.13.15L.02.04",
    indigo,
    0.046,
  );
  dot(g, 0.91, -0.22, 0.105, cream);
  dot(g, 0.92, -0.22, 0.061, indigo);
}

// Filter kaapi in a flared tumbler resting in its shallow davara.
function kaapi(g: Brush) {
  inkPath(
    g,
    "M-.69-.78Q0-.98.65-.78L.43.44Q.80.49 1.02.57L.85.91Q0 1.26-.98.87L-1.10.62Q-.94.46-.48.45Z",
    indigo,
    true,
  );
  inkPath(g, "M-.63-.68Q-.03-.52.58-.71L.41.31Q-.07.49-.42.35Z", "#86b9b8");
  inkPath(g, "M.06-.59L.39-.65L.23.31L.02.37Z", cream);
  inkPath(g, "M-.59-.73Q-.02-.94.55-.75Q-.01-.58-.59-.73Z", "#ac5133");
  inkPath(g, "M-.99.63Q-.63.47-.46.48Q0 .71.44.45L.88.60Q-.05.97-.99.63Z", cream);
  line(g, "M-.82.83Q.04 1.06.76.81", mustard, 0.072);
  line(g, "M-.12-.96Q-.46-1.18-.13-1.47M.18-1.05Q.38-1.29.20-1.47", cream, 0.108);
}

function chili(g: Brush) {
  inkPath(
    g,
    "M-.90.65Q.11.34.23-.34Q.24-.70.53-.72Q.53-1.02.88-1.10L1-.96Q.71-.86.70-.66Q1.05-.45.85-.03Q.29.97-.9.77Z",
    vermilion,
    true,
  );
  inkPath(
    g,
    "M.24-.45Q.21-.74.54-.73Q.56-1.02.88-1.09L.99-.97Q.71-.85.70-.65Q.88-.61.89-.45L.65-.49L.57-.33L.46-.51Z",
    peacock,
  );
  line(g, "M-.46.61Q.25.47.46-.13", mustard, 0.082);
}

function shell(g: Brush) {
  inkPath(
    g,
    "M-1.06.69Q-1.22.28-1.02.11Q-1.04-.16-.81-.26Q-.73-.61-.46-.59Q-.25-.86 0-.74Q.30-.91.51-.63Q.81-.68.92-.37Q1.13-.26 1.01.05Q1.18.25.93.50L.04.83L-.04 1.01L-.5.99L-.52.83Z",
    mustard,
    true,
  );
  for (const [x, y] of [
    [-0.92, 0.12],
    [-0.76, -0.22],
    [-0.44, -0.5],
    [-0.04, -0.64],
    [0.34, -0.58],
    [0.66, -0.36],
    [0.83, -0.02],
    [0.78, 0.28],
  ]) {
    g.strokeStyle = indigo;
    g.lineWidth = 0.057;
    g.beginPath();
    g.moveTo(-0.34, 0.76);
    g.quadraticCurveTo(x * 0.8 - 0.1, 0.09, x, y);
    g.stroke();
  }
  line(g, "M-.65.76Q-.21.97.18.69", cream, 0.09);
}

function sticker(
  g: Brush,
  x: number,
  y: number,
  size: number,
  angle: number,
  draw: (g: Brush) => void,
) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.scale(size, size);
  draw(g);
  g.restore();
}

const inks = {
  home: [indigo, vermilion, mustard],
  spoons: [indigo, peacock, "#f3b866"],
  "high-stack": [peacock, indigo, mustard],
  tumblers: [indigo, "#319991", "#f6af55"],
  flipped: ["#8c3e33", vermilion, mustard],
  tilted: [indigo, "#ca5041", "#e9a94e"],
} as const;

// Each katori has a short fan of hand-print blocks on the transition; the rest stays bare.
function fan(g: Brush, radius: number, palette: readonly string[], start: number) {
  const outer = radius - 0.06,
    inner = radius * 0.42,
    span = 2.24,
    count = 7;
  g.save();
  g.rotate(start);
  for (let i = 0; i < count; i++) {
    const a = (i * span) / count,
      b = ((i + 1) * span) / count,
      m = (a + b) / 2;
    g.fillStyle = palette[0];
    g.beginPath();
    g.arc(0, 0, outer, a, b + 0.002);
    g.arc(0, 0, inner, b + 0.002, a, true);
    g.closePath();
    g.fill();
    g.fillStyle = i % 2 === 0 ? palette[1] : palette[2];
    g.beginPath();
    g.arc(0, 0, outer - 0.28, a + 0.014, b - 0.014);
    g.lineTo(Math.cos(m) * (inner + 0.2), Math.sin(m) * (inner + 0.2));
    g.closePath();
    g.fill();
    dot(g, Math.cos(m) * (outer - 0.66), Math.sin(m) * (outer - 0.66), 0.16, cream);
  }
  g.strokeStyle = cream;
  g.lineWidth = 0.105;
  g.beginPath();
  g.arc(0, 0, inner + 0.03, 0, span);
  g.stroke();
  g.restore();
}

function contour(plate: Plate, inset: number) {
  const path = new Path2D();
  wellOutline(plate, inset, 24).forEach((p, i) => {
    if (i) path.lineTo(p.x, p.y);
    else path.moveTo(p.x, p.y);
  });
  path.closePath();
  return path;
}

// Two cropped ribbons follow the curved face of the large well. The diamond blocks are
// printed across the contour so the wall stretches their points into a bank of long petals.
function borderPrint(g: Brush, plate: Plate, x: number, y: number, angle: number, width: number) {
  const outer = contour(plate, 0.12),
    inner = contour(plate, 3.45);
  outer.addPath(inner);
  g.save();
  g.clip(outer, "evenodd");
  g.translate(x, y);
  g.rotate(angle);
  g.beginPath();
  g.roundRect(-width / 2, -5, width, 10, 0.3);
  g.clip();
  const [ink, red, ochre] = inks[plate.id];
  g.fillStyle = ink;
  g.fillRect(-width / 2, -5, width, 10);
  for (let i = -Math.ceil(width / 3); i <= Math.ceil(width / 3); i++) {
    const dx = i * 3;
    g.save();
    g.translate(dx, 0);
    inkPath(
      g,
      "M-1.38 0Q-.63-.88 0-3.1Q.62-.86 1.42 0Q.61.77 0 3.1Q-.62.83-1.38 0Z",
      i % 2 ? ochre : red,
    );
    dot(g, 0, 0, 0.22, cream);
    g.restore();
  }
  g.restore();
}

export function platePrints(g: Brush, plate: Plate) {
  const palette = inks[plate.id];
  bowlsFor(plate).forEach((b, i) => {
    g.save();
    g.translate(b.x, b.z);
    fan(g, b.radius, palette, [-2.6, -0.92, 2.72, -2.23][i % 4]);
    g.restore();
  });
  switch (plate.id) {
    case "home":
      borderPrint(g, plate, -5.4, -6.4, -0.07, 15.5);
      borderPrint(g, plate, 23.4, 17.6, -0.35, 14.5);
      sticker(g, -17.35, 14.8, 1.8, -1.16, sardine);
      sticker(g, -19.1, 17.9, 1.2, -0.62, sardine);
      sticker(g, 9.5, -9.45, 1.5, 0.2, chili);
      sticker(g, 21.9, 14.6, 1.6, -0.41, shell);
      break;
    case "spoons":
      borderPrint(g, plate, 1, -9.5, 0.08, 20);
      sticker(g, 18, 12, 2.15, -0.35, sardine);
      break;
    case "high-stack":
      sticker(g, -15, 11, 2.25, -0.33, kaapi);
      sticker(g, 13, -18, 1.55, 0.27, chili);
      break;
    case "tumblers":
      borderPrint(g, plate, 17, -14, 0.13, 19);
      sticker(g, 1, 4.6, 2.1, -0.38, shell);
      break;
    case "flipped":
      sticker(g, 4, 2, 3.65, -0.39, sardine);
      sticker(g, -1.1, -1.4, 1.8, -0.3, sardine);
      break;
    case "tilted":
      borderPrint(g, plate, 6, -18.1, -0.13, 21);
      borderPrint(g, plate, -11, 16.5, 0.26, 16);
      sticker(g, -9, 5, 2.4, -0.2, chili);
      break;
  }
}
