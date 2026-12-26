import { BW, FLOOR, H } from "./sim";

/** Gambar dapur, rintangan, dan ransel jet "Falya Terbang". Semuanya digambar kode. */

type Ctx = CanvasRenderingContext2D;
/** Gambar yang sudah dirender sekali di kanvas terpisah; w dan h dalam satuan dunia. */
export type Sprite = { image: HTMLCanvasElement; w: number; h: number };

export function rr(
  x: Ctx,
  a: number,
  b: number,
  w: number,
  h: number,
  r: number | number[],
  fill?: string | CanvasGradient,
) {
  x.beginPath();
  x.roundRect(a, b, w, h, r);
  if (fill) {
    x.fillStyle = fill;
    x.fill();
  }
}
function grad(x: Ctx, a: number, b: number, c: number, d: number, ...stops: string[]) {
  const q = x.createLinearGradient(a, b, c, d);
  stops.forEach((s, i) => q.addColorStop(i / (stops.length - 1), s));
  return q;
}
export function oval(x: Ctx, a: number, b: number, rx: number, ry: number, fill: string) {
  x.beginPath();
  x.ellipse(a, b, rx, ry, 0, 0, 7);
  x.fillStyle = fill;
  x.fill();
}

export const STRIP = 780;
function drawWall(x: Ctx) {
  x.fillStyle = grad(x, 0, 0, 0, FLOOR, "#7cc7c6", "#a9dfd8");
  x.fillRect(0, 0, STRIP, H);
  for (let r = 0; r * 52 < FLOOR; r++)
    for (let i = 0; i < 10; i++) {
      // ubin dapur
      rr(x, i * 78 + 2, r * 52 + 2, 74, 48, 6, (i * 7 + r * 3) % 5 ? "#ffffff14" : "#ffffff2b");
      x.fillStyle = "#ffffff30";
      x.fillRect(i * 78 + 8, r * 52 + 4, 62, 2);
    }
  // jendela dengan pemandangan teluk
  x.save();
  rr(x, 60, 130, 270, 260, 16, "#eafaf6");
  rr(x, 74, 144, 242, 226, 8);
  x.clip();
  x.fillStyle = grad(x, 0, 144, 0, 300, "#8fd0f2", "#e3f6fb");
  x.fillRect(74, 144, 242, 226);
  oval(x, 262, 186, 20, 20, "#fff3b8");
  for (const [a, b, s] of [
    [120, 190, 1],
    [215, 222, 0.7],
  ]) {
    oval(x, a, b, 24 * s, 11 * s, "#fff");
    oval(x, a + 18 * s, b - 7 * s, 17 * s, 13 * s, "#fff");
    oval(x, a + 34 * s, b, 19 * s, 10 * s, "#fff");
  }
  oval(x, 120, 318, 90, 42, "#86c7a0");
  oval(x, 290, 322, 80, 34, "#6fb990");
  x.fillStyle = grad(x, 0, 306, 0, 370, "#4fb3cf", "#83d0dc");
  x.fillRect(74, 306, 242, 70);
  x.fillStyle = "#fff";
  x.beginPath();
  x.moveTo(196, 312);
  x.lineTo(196, 276);
  x.lineTo(222, 312);
  x.fill();
  x.fillStyle = "#d9809f";
  x.beginPath();
  x.moveTo(180, 316);
  x.lineTo(230, 316);
  x.lineTo(221, 326);
  x.lineTo(188, 326);
  x.fill();
  x.restore();
  x.fillStyle = "#eafaf6";
  x.fillRect(190, 144, 9, 226);
  x.fillRect(74, 248, 242, 8);
  rr(x, 46, 384, 298, 18, 8, "#f6fffc");
  x.fillStyle = "#3f8f8c22";
  x.fillRect(56, 402, 278, 7);
  x.fillStyle = "#df8dad"; // tirai
  x.beginPath();
  x.moveTo(52, 118);
  x.lineTo(338, 118);
  x.lineTo(338, 158);
  for (let i = 0; i < 7; i++)
    x.quadraticCurveTo(338 - i * 40.9 - 20, 190, 338 - (i + 1) * 40.9, 158);
  x.fill();
  rr(x, 42, 110, 306, 12, 6, "#f6fffc");
  // rak
  const shelf = (y: number) => {
    rr(x, 410, y, 310, 14, 6, "#d9b98f");
    x.fillStyle = "#3f8f8c26";
    x.fillRect(420, y + 14, 290, 7);
    rr(x, 440, y + 14, 12, 26, 4, "#c9a679");
    rr(x, 678, y + 14, 12, 26, 4, "#c9a679");
  };
  shelf(236);
  shelf(404);
  const jar = (a: number, y: number, w: number, h: number, c: string) => {
    rr(x, a, y - h, w, h, 9, "#ffffffa0");
    rr(x, a + 4, y - h * 0.68, w - 8, h * 0.68 - 4, 6, c);
    rr(x, a + 3, y - h - 9, w - 6, 12, 4, "#c98a9f");
  };
  jar(430, 236, 46, 62, "#e8a27d");
  jar(486, 236, 46, 76, "#e6c878");
  jar(542, 236, 46, 54, "#9cc791");
  for (let i = 0; i < 5; i++) {
    oval(x, 652, 229 - i * 9, 44, 8, i % 2 ? "#e9f6f3" : "#fff");
  }
  rr(x, 432, 360, 58, 44, 8, "#d98e72");
  for (let i = 0; i < 9; i++)
    oval(
      x,
      461 + Math.sin(i * 2.3) * 27,
      346 - (i % 3) * 13,
      14,
      10,
      i % 2 ? "#79b98a" : "#8fca97",
    );
  for (const [a, b] of [
    [442, 350],
    [474, 338],
    [458, 324],
  ])
    oval(x, a, b, 4, 10, "#de6a62");
  rr(x, 540, 340, 92, 64, 16, "#eab9c9");
  rr(x, 532, 332, 108, 13, 6, "#dc9ab1");
  oval(x, 586, 328, 9, 7, "#dc9ab1");
  jar(656, 404, 46, 66, "#d9a56c");
}
export const CHK = 48;
function drawFloor(x: Ctx) {
  // taplak kotak-kotak
  x.fillStyle = "#fff4f7";
  x.fillRect(0, 0, CHK * 8, H - FLOOR);
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 4; j++) {
      const n = (i % 2 ? 0 : 1) + (j % 2 ? 0 : 1);
      if (n) {
        x.fillStyle = n > 1 ? "#c21a63" : "#e58aaf";
        x.fillRect(i * CHK, j * 24, CHK, 24);
      }
    }
  x.fillStyle = grad(x, 0, 0, 0, 16, "#5a0e3040", "#5a0e3000");
  x.fillRect(0, 0, CHK * 8, 16);
  x.fillStyle = "#fff";
  x.fillRect(0, 0, CHK * 8, 5);
}
export const BH = 48;
function drawBesek(x: Ctx) {
  // kotak anyaman bambu
  const weave = (y: number, h: number, w: number, o: number) => {
    x.save();
    rr(x, o, y, w, h, 5);
    x.clip();
    x.fillStyle = grad(x, 0, 0, BW, 0, "#e9cf8e", "#f4e2ad", "#c49a4e");
    x.fillRect(0, y, BW, h);
    for (let i = 0; i < 12; i++)
      for (let j = 0; j < 7; j++)
        if ((i + j) % 2) {
          x.fillStyle = "#a8772f66";
          x.fillRect(i * 8, y + j * 7, 8, 7);
        } else {
          x.fillStyle = "#fff5cf55";
          x.fillRect(i * 8 + 1, y + j * 7 + 1, 6, 2);
        }
    x.restore();
    x.strokeStyle = "#80541c";
    x.lineWidth = 2;
    rr(x, o + 1, y + 1, w - 2, h - 2, 5);
    x.stroke();
  };
  weave(16, BH - 16, BW - 8, 4);
  weave(0, 21, BW, 0);
}
function drawBox(x: Ctx, word: HTMLImageElement) {
  // kotak kue Falya
  rr(x, 3, 10, BW - 6, BH - 10, 4, grad(x, 0, 0, BW, 0, "#d42a75", "#c21a63", "#8f0f46"));
  rr(x, 0, 0, BW, 15, 4, grad(x, 0, 0, BW, 0, "#ee5d99", "#d42a75", "#a01350"));
  x.drawImage(word, BW / 2 - 25, 18, 50, (50 * word.naturalHeight) / word.naturalWidth);
  x.strokeStyle = "#7a0b3b";
  x.lineWidth = 2;
  rr(x, 4, 14, BW - 8, BH - 15, 4);
  x.stroke();
  rr(x, 1, 1, BW - 2, 14, 4);
  x.stroke();
}
const PINW = 62;
export const TOPLEN = 560;
function drawPin(x: Ctx) {
  // rolling pin, menggantung dari atas
  const c = PINW / 2;
  rr(
    x,
    c - 11,
    TOPLEN - 52,
    22,
    51,
    11,
    grad(x, c - 11, 0, c + 11, 0, "#e0447f", "#c21a63", "#860d41"),
  );
  x.strokeStyle = "#6f0a35";
  x.lineWidth = 2;
  x.stroke();
  rr(
    x,
    1,
    -20,
    PINW - 2,
    TOPLEN - 24,
    13,
    grad(x, 0, 0, PINW, 0, "#d39a5c", "#f3cb93", "#e0ac6d", "#a86d33"),
  );
  x.strokeStyle = "#7d4c1d";
  x.stroke();
  x.strokeStyle = "#a0682f55";
  x.lineWidth = 1.5;
  for (let i = 0; i < 4; i++) {
    x.beginPath();
    for (let y = 0; y < TOPLEN - 60; y += 20)
      x.lineTo(14 + i * 11 + Math.sin(y * 0.018 + i * 2) * 3, y);
    x.stroke();
  }
  rr(x, 12, 0, 6, TOPLEN - 66, 3, "#ffffff50");
}
const WHW = 88;
function drawWhisk(x: Ctx) {
  // pengocok telur
  const c = WHW / 2,
    top = TOPLEN - 136;
  for (const [w, a] of [
    [7, "#5d6f7a"],
    [4, "#e9f2f5"],
  ] as const)
    for (const r of [42, 27, 11]) {
      x.strokeStyle = a;
      x.lineWidth = w;
      x.beginPath();
      x.moveTo(c - 6, top);
      x.bezierCurveTo(c - r * 1.36, top + 62, c - r * 1.3, TOPLEN - 4, c, TOPLEN - 4);
      x.bezierCurveTo(c + r * 1.3, TOPLEN - 4, c + r * 1.36, top + 62, c + 6, top);
      x.stroke();
    }
  rr(
    x,
    c - 15,
    -20,
    30,
    top + 14,
    9,
    grad(x, c - 15, 0, c + 15, 0, "#e0447f", "#c21a63", "#860d41"),
  );
  x.strokeStyle = "#6f0a35";
  x.lineWidth = 2;
  x.stroke();
  rr(x, c - 16, top - 14, 32, 24, 6, grad(x, c - 16, 0, c + 16, 0, "#cfdbe0", "#fff", "#8b9ca6"));
  x.strokeStyle = "#5d6f7a";
  x.stroke();
  rr(x, c - 9, 0, 5, top - 24, 3, "#ffffff45");
}

/* Ransel jet: botol mayo terbalik. Koordinat piksel gambar Falya, titik asal di tengah botol. */
export function drawBottle(x: Ctx, sq: number, font: string) {
  x.save();
  x.scale(1 - sq * 0.16, 1 + sq * 0.05);
  const w = 128;
  rr(
    x,
    -w / 2,
    -170,
    w,
    290,
    [44, 44, 30, 30],
    grad(x, -w / 2, 0, w / 2, 0, "#e8d397", "#fff9e2", "#fff3cb", "#d3b872"),
  );
  x.strokeStyle = "#a78640";
  x.lineWidth = 6;
  x.stroke();
  rr(x, -w / 2 + 14, -140, 14, 210, 7, "#ffffffc0");
  rr(x, -w / 2 + 3, -78, w - 6, 104, 0, "#c21a63");
  x.save();
  x.rotate(-Math.PI / 2);
  x.fillStyle = "#fff6d8";
  x.font = `800 40px ${font}`;
  x.textAlign = "center";
  x.fillText("MAYO", 26, -16);
  x.restore();
  x.restore();
  rr(x, -48, 112, 96, 40, 10, grad(x, -48, 0, 48, 0, "#ee5d99", "#c21a63", "#860d41"));
  x.strokeStyle = "#6f0a35";
  x.lineWidth = 5;
  x.stroke();
  x.beginPath();
  x.moveTo(-26, 152);
  x.lineTo(26, 152);
  x.lineTo(15, 198);
  x.lineTo(-15, 198);
  x.closePath();
  x.fillStyle = grad(x, -26, 0, 26, 0, "#ee5d99", "#c21a63", "#860d41");
  x.fill();
  x.stroke();
}

function pre(scale: number, w: number, h: number, draw: (x: Ctx) => void): Sprite {
  const image = document.createElement("canvas");
  image.width = Math.ceil(w * scale);
  image.height = Math.ceil(h * scale);
  const x = image.getContext("2d")!;
  x.scale(scale, scale);
  draw(x);
  return { image, w, h };
}

export type Art = ReturnType<typeof buildArt>;
export function buildArt(scale: number, word: HTMLImageElement) {
  return {
    wall: pre(scale, STRIP, H, drawWall),
    floor: pre(scale, CHK * 8, H - FLOOR, drawFloor),
    besek: pre(scale, BW, BH, drawBesek),
    box: pre(scale, BW, BH, (x) => drawBox(x, word)),
    pin: pre(scale, PINW, TOPLEN, drawPin),
    whisk: pre(scale, WHW, TOPLEN, drawWhisk),
  };
}
