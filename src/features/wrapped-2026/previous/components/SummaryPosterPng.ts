import type { Wrapped2026Data } from "../../types";

export function renderWrappedPosterPng(data: Wrapped2026Data): string {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  // Rich warm-black poster background
  ctx.fillStyle = "#14100D";
  ctx.fillRect(0, 0, 1080, 1350);

  // Subtle ambient sunburst circles
  const g1 = ctx.createRadialGradient(880, 210, 20, 880, 210, 480);
  g1.addColorStop(0, "rgba(245, 183, 49, 0.25)");
  g1.addColorStop(1, "rgba(245, 183, 49, 0)");
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, 1080, 1350);

  const g2 = ctx.createRadialGradient(180, 1140, 20, 180, 1140, 460);
  g2.addColorStop(0, "rgba(232, 74, 51, 0.24)");
  g2.addColorStop(1, "rgba(232, 74, 51, 0)");
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, 1080, 1350);

  // Outer border frame
  ctx.strokeStyle = "rgba(245, 183, 49, 0.45)";
  ctx.lineWidth = 3;
  ctx.strokeRect(48, 48, 984, 1254);

  // Top header
  ctx.fillStyle = "#F5B731";
  ctx.font = "700 24px monospace";
  ctx.fillText("FOOD COURT 2  /  THE INDIAN KITCHEN  /  MANIPAL", 96, 128);

  // Big Headline
  ctx.fillStyle = "#FFF8ED";
  ctx.font = "800 108px Georgia, serif";
  ctx.fillText("2026", 92, 260);
  ctx.fillStyle = "#F5B731";
  ctx.font = "italic 700 96px Georgia, serif";
  ctx.fillText("Wrapped.", 392, 260);

  ctx.fillStyle = "rgba(255, 248, 237, 0.72)";
  ctx.font = "400 28px sans-serif";
  ctx.fillText(
    `${data.meta.firstDate} to ${data.meta.lastDate}  (${data.meta.normalWeeks} weeks celebrated)`,
    96,
    316,
  );

  // 8-tile celebratory stat grid (2 columns x 4 rows)
  const cards: ReadonlyArray<[string, string, string]> = [
    [data.meta.totalMeals.toLocaleString(), "MEALS SERVED", "#F5B731"],
    [data.meta.totalDishSlots.toLocaleString(), "DISH SLOTS PLATED", "#FF785A"],
    [data.meta.uniqueExactItems.toLocaleString(), "UNIQUE MENU STRINGS", "#6EE7B0"],
    [`${data.meta.iceCreamDays} NIGHTS`, "ICE CREAM SERVED", "#FF85B3"],
    [`${data.biryaniChronicle.longestDroughtDays} DAYS`, "LONGEST BIRYANI WAIT", "#FFD45E"],
    ["12 SHADES", "OF FLAVORED CHAPATHI", "#FF94B8"],
    ["90% VEG", "SATURDAY NIGHT DINNERS", "#76CCFF"],
    [`+${data.jainUniverse.paneerLiftPct}%`, "JAIN PANEER DIVIDEND", "#9CF5CB"],
  ];

  const startY = 380;
  const colW = 420;
  const rowH = 165;
  const gap = 36;

  cards.forEach(([num, label, color], idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = 96 + col * (colW + gap);
    const y = startY + row * (rowH + 24);

    ctx.fillStyle = "rgba(255, 248, 237, 0.06)";
    ctx.fillRect(x, y, colW, rowH);
    ctx.strokeStyle = "rgba(255, 248, 237, 0.14)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, colW, rowH);

    ctx.fillStyle = color;
    ctx.font = "800 58px Georgia, serif";
    ctx.fillText(num, x + 28, y + 84);

    ctx.fillStyle = "rgba(255, 248, 237, 0.78)";
    ctx.font = "700 20px monospace";
    ctx.fillText(label, x + 28, y + 128);
  });

  // Bottom signature ribbon
  ctx.fillStyle = "#E84A33";
  ctx.fillRect(96, 1148, 888, 68);
  ctx.fillStyle = "#FFF8ED";
  ctx.textAlign = "center";
  ctx.font = "700 23px monospace";
  ctx.fillText("SURVIVED 638 PLAIN CURD & PICKLES  *  4 SPELLINGS OF GUJARATI", 540, 1190);

  ctx.fillStyle = "rgba(255, 248, 237, 0.52)";
  ctx.font = "400 20px monospace";
  ctx.fillText("tikmit.com/wrapped-2026", 540, 1264);

  return canvas.toDataURL("image/png");
}
