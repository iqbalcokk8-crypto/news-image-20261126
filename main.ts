// THE WORLD IN ONE DAY — Thursday 26 November 2026.
// A front-page image drawn from scratch in this session: a Node 22 program
// (standard library only, no network) that paints a 1024x1024 newspaper
// front page summing up the day's world news and writes it to
// /output/entry.png (or $MAKEFUN_OUTPUT_DIR/entry.png locally).
// Every story was checked against news reported on 26 November 2026
// (Reuters world summary, One Turn day round-up, BBC, AP/PTI wires).
// Claims are labelled CLAIM / REPORTED / CONFIRMED / OFFICIAL so the
// picture never presents a claim as a settled fact. Older stories that
// look tempting are listed in the DATE CHECK box as NOT 26 November.
// The drawing uses only rectangles, lines, circles, polygons and a
// hand-built 5x7 bitmap font — no external images, no fonts, no randomness,
// so two runs produce byte-identical PNGs.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const W = 1024;
const H = 1024;

// Palette: newsprint cream, ink, signal red, deep navy, muted gold.
const PAPER: RGB = [247, 241, 222];
const INK: RGB = [26, 26, 26];
const RED: RGB = [179, 38, 30];
const NAVY: RGB = [31, 58, 95];
const GOLD: RGB = [176, 141, 60];
const SKY: RGB = [148, 184, 205];
const LEAF: RGB = [92, 122, 74];
const SAND: RGB = [226, 214, 178];
const PALE: RGB = [255, 253, 244];
const GREY: RGB = [110, 108, 96];

type RGB = [number, number, number];

const px = new Uint8Array(W * H * 3);
function paint(r: RGB): void {
  for (let i = 0; i < W * H; i++) {
    px[i * 3] = r[0]; px[i * 3 + 1] = r[1]; px[i * 3 + 2] = r[2];
  }
}
function dot(x: number, y: number, c: RGB): void {
  x = Math.floor(x); y = Math.floor(y);
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const o = (y * W + x) * 3;
  px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.max(0, x); const y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w); const y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) dot(xx, yy, c);
  }
}
function frame(x: number, y: number, w: number, h: number, c: RGB, t = 2): void {
  rect(x, y, w, t, c); rect(x, y + h - t, w, t, c);
  rect(x, y, t, h, c); rect(x + w - t, y, t, h, c);
}
function hline(x: number, y: number, w: number, c: RGB, t = 1): void {
  rect(x, y, w, t, c);
}
function vline(x: number, y: number, h: number, c: RGB, t = 1): void {
  rect(x, y, t, h, c);
}
function line(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  const dx = x1 - x0; const dy = y1 - y0;
  const n = Math.max(Math.abs(dx), Math.abs(dy), 1);
  for (let i = 0; i <= n; i++) {
    dot(Math.round(x0 + (dx * i) / n), Math.round(y0 + (dy * i) / n), c);
  }
}
function disc(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      if (x * x + y * y <= r * r) dot(cx + x, cy + y, c);
    }
  }
}
function ring(cx: number, cy: number, r: number, c: RGB): void {
  for (let a = 0; a < 360; a += 2) {
    const rad = (a * Math.PI) / 180;
    dot(Math.round(cx + r * Math.cos(rad)), Math.round(cy + r * Math.sin(rad)), c);
  }
}
// Scanline polygon fill (even-odd), points as [x, y] pairs.
function poly(pts: Array<[number, number]>, c: RGB): void {
  let minY = H; let maxY = 0;
  for (const p of pts) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
  for (let y = Math.max(0, minY); y <= Math.min(H - 1, maxY); y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i]; const b = pts[(i + 1) % pts.length];
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
        xs.push(Math.round(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1])));
      }
    }
    xs.sort((m, n) => m - n);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = xs[k]; x <= xs[k + 1]; x++) dot(x, y, c);
    }
  }
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]; const b = pts[(i + 1) % pts.length];
    line(a[0], a[1], b[0], b[1], c);
  }
}

// ---- Minimal PNG encoder (RGB, 8-bit, filter 0, zlib level 9) ----
const CRC_TABLE: number[] = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'ascii'), data])), 8 + data.length);
  return out;
}
function encodePng(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---- 5x7 bitmap font (uppercase, digits, punctuation) ----
// Each glyph is 7 rows of 5 cells; '#' is ink, '.' is blank.
const FONT: Record<string, string[]> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.####', '#....', '#....', '#.###', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
  ',': ['.....', '.....', '.....', '.....', '.##..', '.##..', '#....'],
  ':': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.....'],
  ';': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '#....'],
  "'": ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '/': ['....#', '...#.', '...#.', '..#..', '.#...', '#....', '#....'],
  '(': ['...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'],
  ')': ['.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...'],
  '&': ['.##..', '#..#.', '#..#.', '.#...', '#.#.#', '#..#.', '.##.#'],
  '%': ['#...#', '#..#.', '...#.', '..#..', '.#...', '#..#.', '#...#'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '$': ['..#..', '.####', '#.#.#', '.#...', '..###', '#...#', '.###.'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
  '=': ['.....', '.....', '#####', '.....', '#####', '.....', '.....'],
  '"': ['.#.#.', '.#.#.', '.....', '.....', '.....', '.....', '.....'],
  '*': ['.....', '.#.#.', '..#..', '#####', '..#..', '.#.#.', '.....'],
  X2: ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
};

function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}
function drawText(x: number, y: number, s: string, scale: number, c: RGB): void {
  let cx = x;
  for (const ch of s.toUpperCase()) {
    const g = FONT[ch] ?? FONT[' '];
    for (let r = 0; r < 7; r++) {
      for (let col = 0; col < 5; col++) {
        if (g[r][col] === '#') rect(cx + col * scale, y + r * scale, scale, scale, c);
      }
    }
    cx += 6 * scale;
  }
}
function drawTextCentered(x: number, y: number, w: number, s: string, scale: number, c: RGB): void {
  drawText(x + Math.floor((w - textWidth(s, scale)) / 2), y, s, scale, c);
}
// Greedy word wrap; returns lines that fit maxW.
function wrap(s: string, scale: number, maxW: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const wd of words) {
    const test = cur === '' ? wd : cur + ' ' + wd;
    if (textWidth(test, scale) <= maxW) { cur = test; continue; }
    if (cur !== '') lines.push(cur);
    // A single over-long word: hard-split it.
    let rest = wd;
    while (textWidth(rest, scale) > maxW && rest.length > 1) {
      let cut = rest.length;
      while (cut > 1 && textWidth(rest.slice(0, cut), scale) > maxW) cut--;
      lines.push(rest.slice(0, cut));
      rest = rest.slice(cut);
    }
    cur = rest;
  }
  if (cur !== '') lines.push(cur);
  return lines;
}
function drawPara(x: number, y: number, s: string, scale: number, maxW: number, c: RGB, maxLines = 99): number {
  const lines = wrap(s, scale, maxW).slice(0, maxLines);
  lines.forEach((ln, i) => drawText(x, y + i * 9 * scale, ln, scale, c));
  return y + lines.length * 9 * scale;
}
function badge(x: number, y: number, label: string, c: RGB): void {
  const w = textWidth(label, 1) + 10;
  rect(x, y, w, 13, c);
  drawText(x + 5, y + 3, label, 1, PALE);
}

// ---- Drawn scenes (original pictograms, shapes only) ----
// Each painter fills its box (x, y, w, h) with a simple illustration.
type Scene = (x: number, y: number, w: number, h: number) => void;

const skyline = (x: number, y: number, w: number, h: number): void => {
  rect(x, y, w, h, NAVY);
  const bw = Math.floor(w / 6);
  for (let i = 0; i < 6; i++) {
    const bh = h * (0.35 + ((i * 37) % 40) / 100);
    rect(x + i * bw + 2, y + h - bh, bw - 4, bh, INK);
    for (let wy = 0; wy < 3; wy++) {
      for (let wx = 0; wx < 2; wx++) {
        if ((i + wy + wx) % 2 === 0) rect(x + i * bw + 6 + wx * 9, y + h - bh + 6 + wy * 10, 3, 4, GOLD);
      }
    }
  }
};

const sceneParade: Scene = (x, y, w, h) => {
  skyline(x, y, w, h);
  disc(x + Math.floor(w * 0.5), y + Math.floor(h * 0.42), Math.floor(h * 0.26), RED);
  line(x + Math.floor(w * 0.5) - 6, y + Math.floor(h * 0.66), x + Math.floor(w * 0.5) - 4, y + h - 24, INK);
  line(x + Math.floor(w * 0.5) + 6, y + Math.floor(h * 0.66), x + Math.floor(w * 0.5) + 4, y + h - 24, INK);
  rect(x + Math.floor(w * 0.5) - 7, y + h - 26, 14, 8, GOLD);
  for (let i = 0; i < 8; i++) {
    const rx = x + ((i * 53) % w);
    line(rx, y + ((i * 29) % 20), rx - 3, y + ((i * 29) % 20) + 14, SKY);
  }
  rect(x, y + h - 16, w, 16, RED);
  drawText(x + 8, y + h - 13, 'POSTPONED TO SATURDAY', 1, PALE);
};

const sceneTariffs: Scene = (x, y, w, h) => {
  rect(x, y, w, h, PALE);
  const bw = Math.floor((w - 16) / 14);
  for (let i = 0; i < 14; i++) {
    const bh = Math.floor(h * (0.25 + ((i * 53) % 55) / 100));
    rect(x + 8 + i * bw, y + h - 14 - bh, bw - 3, bh, i % 3 === 0 ? RED : NAVY);
  }
  hline(x, y + h - 14, w, INK, 2);
  rect(x + w - 76, y + 6, 70, 14, RED);
  drawText(x + w - 72, y + 9, '14 PARTNERS', 1, PALE);
};

const sceneRefinery: Scene = (x, y, w, h) => {
  rect(x, y, w, h, [222, 196, 150]);
  rect(x + 8, y + h * 0.45, 14, h * 0.55, INK);
  rect(x + 30, y + h * 0.3, 18, h * 0.7, INK);
  rect(x + 56, y + h * 0.55, 22, h * 0.45, INK);
  poly([[x + w - 34, y + 10], [x + w - 22, y + 26], [x + w - 40, y + 30]], RED);
  disc(x + w - 30, y + 26, 7, [232, 120, 30]);
  rect(x, y + h - 10, w, 10, [70, 90, 110]);
  rect(x + w * 0.55, y + h - 22, 34, 12, INK);
};

const sceneFire: Scene = (x, y, w, h) => {
  rect(x, y, w, h, [214, 196, 160]);
  rect(x, y + h - 22, w, 22, [90, 88, 84]);
  hline(x, y + h - 22, w, PALE, 2);
  rect(x + w * 0.2, y + h * 0.5, w * 0.5, h * 0.28, [200, 60, 40]);
  disc(x + Math.floor(w * 0.32), y + Math.floor(h * 0.82), 6, INK);
  disc(x + Math.floor(w * 0.6), y + Math.floor(h * 0.82), 6, INK);
  poly([[x + w * 0.42, y + 6], [x + w * 0.55, y + h * 0.4], [x + w * 0.3, y + h * 0.42]], [232, 120, 30]);
  poly([[x + w * 0.47, y + 14], [x + w * 0.55, y + h * 0.38], [x + w * 0.4, y + h * 0.4]], RED);
};

const sceneJets: Scene = (x, y, w, h) => {
  rect(x, y, w, h, SKY);
  poly([[x + 14, y + h * 0.4], [x + 58, y + h * 0.28], [x + 46, y + h * 0.5]], INK);
  poly([[x + w - 70, y + h * 0.62], [x + w - 26, y + h * 0.5], [x + w - 38, y + h * 0.72]], NAVY);
  line(x + 58, y + Math.floor(h * 0.34), x + 84, y + Math.floor(h * 0.3), PALE);
  rect(x, y + h - 12, w, 12, [120, 116, 104]);
  for (let i = 0; i < 5; i++) disc(x + 20 + i * 30, y + h - 6, 2, PALE);
  disc(x + w - 18, y + 14, 10, [255, 240, 170]);
};

const sceneShip: Scene = (x, y, w, h) => {
  rect(x, y, w, h, [190, 214, 226]);
  rect(x + 10, y + 12, 26, 16, RED);
  rect(x + 40, y + 12, 26, 16, NAVY);
  rect(x + 70, y + 12, 26, 16, GOLD);
  poly([[x + 6, y + 34], [x + w - 6, y + 34], [x + w - 18, y + h - 8], [x + 18, y + h - 8]], INK);
  rect(x, y + h - 8, w, 8, [70, 110, 140]);
  line(x + 8, y + h - 4, x + w - 8, y + h - 4, PALE);
};

const sceneStation: Scene = (x, y, w, h) => {
  rect(x, y, w, h, [18, 24, 48]);
  for (let i = 0; i < 12; i++) disc(x + ((i * 61) % w), y + ((i * 23) % Math.floor(h * 0.4)), 1, PALE);
  rect(x + w * 0.18, y + h * 0.42, w * 0.2, 10, [90, 130, 190]);
  rect(x + w * 0.62, y + h * 0.42, w * 0.2, 10, [90, 130, 190]);
  rect(x + w * 0.4, y + h * 0.38, w * 0.2, 18, PALE);
  disc(x + Math.floor(w * 0.5), y + Math.floor(h * 0.47), 4, RED);
  disc(x + Math.floor(w * 0.82), y + Math.floor(h * 0.8), Math.floor(h * 0.2), [70, 130, 180]);
  disc(x + Math.floor(w * 0.82) - 4, y + Math.floor(h * 0.8) - 3, 5, LEAF);
};

const sceneMarket: Scene = (x, y, w, h) => {
  rect(x, y, w, h, PALE);
  hline(x + 8, y + 12, w - 16, GREY, 1);
  hline(x + 8, y + Math.floor(h / 2), w - 16, GREY, 1);
  hline(x + 8, y + h - 12, w - 16, GREY, 1);
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= 8; i++) {
    pts.push([x + 10 + (i * (w - 20)) / 8, y + 14 + (i * i * (h - 28)) / 64]);
  }
  for (let i = 0; i + 1 < pts.length; i++) {
    line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], RED);
    line(pts[i][0], pts[i][1] + 1, pts[i + 1][0], pts[i + 1][1] + 1, RED);
  }
  poly([[x + w - 16, y + h - 16], [x + w - 16, y + h - 4], [x + w - 4, y + h - 10]], RED);
};

const sceneCandles: Scene = (x, y, w, h) => {
  rect(x, y, w, h, [232, 214, 170]);
  poly([[x + w * 0.32, y + h * 0.72], [x + w * 0.32, y + h * 0.22], [x + w * 0.68, y + h * 0.22], [x + w * 0.68, y + h * 0.72]], [150, 90, 50]);
  poly([[x + w * 0.44, y + h * 0.22], [x + w * 0.5, y + h * 0.06], [x + w * 0.56, y + h * 0.22]], [150, 90, 50]);
  for (let i = 0; i < 4; i++) {
    const cx = x + Math.floor(w * (0.18 + i * 0.2));
    rect(cx, y + Math.floor(h * 0.62), 5, Math.floor(h * 0.3), PALE);
    disc(cx + 2, y + Math.floor(h * 0.56), 3, [232, 140, 30]);
  }
  rect(x, y + h - 8, w, 8, [120, 80, 40]);
};

const sceneChess: Scene = (x, y, w, h) => {
  rect(x, y, w, h, [40, 60, 40]);
  const s = Math.floor(Math.min(w, h * 1.6) / 8);
  const ox = x + Math.floor((w - s * 8) / 2);
  const oy = y + Math.floor((h - s * 8) / 2);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      rect(ox + c * s, oy + r * s, s, s, (r + c) % 2 === 0 ? PALE : INK);
    }
  }
  disc(ox + 2 * s + Math.floor(s / 2), oy + 1 * s + Math.floor(s / 2), Math.floor(s / 2) - 1, RED);
  disc(ox + 5 * s + Math.floor(s / 2), oy + 6 * s + Math.floor(s / 2), Math.floor(s / 2) - 1, NAVY);
  disc(ox + 4 * s + Math.floor(s / 2), oy + 3 * s + Math.floor(s / 2), Math.floor(s / 2) - 1, GOLD);
};

const sceneMine: Scene = (x, y, w, h) => {
  rect(x, y, w, h, [206, 188, 150]);
  poly([[x, y + h], [x + w * 0.5, y + 8], [x + w, y + h]], [120, 96, 60]);
  poly([[x + w * 0.38, y + h * 0.28], [x + w * 0.5, y + 8], [x + w * 0.62, y + h * 0.28]], PALE);
  rect(x + Math.floor(w * 0.42), y + Math.floor(h * 0.62), Math.floor(w * 0.16), Math.floor(h * 0.38), INK);
  disc(x + Math.floor(w * 0.5), y + Math.floor(h * 0.56), 6, [232, 180, 30]);
  rect(x, y + h - 6, w, 6, LEAF);
};

const sceneEu: Scene = (x, y, w, h) => {
  rect(x, y, w, h, NAVY);
  const cx = x + Math.floor(w / 2); const cy = y + Math.floor(h / 2);
  const r = Math.floor(Math.min(w, h) * 0.32);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    disc(Math.round(cx + r * Math.cos(a)), Math.round(cy + r * Math.sin(a)), 3, GOLD);
  }
  rect(cx - 14, cy - 8, 28, 16, PALE);
  drawText(cx - 11, cy - 5, 'EU 27', 1, NAVY);
};

const sceneBall: Scene = (x, y, w, h) => {
  rect(x, y, w, h, LEAF);
  hline(x, y + Math.floor(h * 0.55), w, PALE, 2);
  rect(x + w - 34, y + Math.floor(h * 0.2), 26, Math.floor(h * 0.5), PALE);
  rect(x + w - 30, y + Math.floor(h * 0.26), 18, Math.floor(h * 0.38), INK);
  disc(x + Math.floor(w * 0.4), y + Math.floor(h * 0.45), Math.floor(h * 0.22), PALE);
  disc(x + Math.floor(w * 0.4), y + Math.floor(h * 0.45), 3, INK);
  disc(x + Math.floor(w * 0.4) - 6, y + Math.floor(h * 0.45) - 5, 2, INK);
  disc(x + Math.floor(w * 0.4) + 6, y + Math.floor(h * 0.45) - 5, 2, INK);
};

// ---- World map (coarse continent outlines, lon/lat) ----
const CONTINENTS: Array<Array<[number, number]>> = [
  [[-168, 66], [-140, 70], [-125, 72], [-110, 73], [-95, 80], [-85, 76], [-75, 72], [-60, 60], [-55, 52], [-65, 45], [-75, 38], [-80, 32], [-84, 30], [-90, 21], [-97, 16], [-105, 20], [-115, 28], [-125, 40], [-130, 48], [-150, 58], [-165, 60]],
  [[-78, 8], [-62, 10], [-52, 5], [-40, -5], [-35, -15], [-40, -25], [-48, -30], [-58, -38], [-70, -52], [-73, -40], [-72, -20], [-78, -5]],
  [[-10, 36], [-9, 43], [-2, 48], [0, 50], [5, 53], [8, 57], [12, 55], [18, 56], [21, 60], [25, 65], [30, 70], [35, 68], [40, 66], [32, 60], [28, 55], [23, 45], [19, 42], [12, 44], [8, 38], [3, 38], [-2, 36]],
  [[-17, 15], [-16, 25], [-10, 31], [-5, 35], [10, 37], [20, 32], [30, 31], [34, 28], [40, 15], [43, 11], [51, 10], [48, 0], [42, -10], [38, -20], [32, -28], [26, -34], [18, -35], [14, -28], [12, -18], [9, -2], [9, 4], [-8, 5], [-13, 8]],
  [[40, 68], [50, 70], [65, 72], [80, 73], [100, 76], [120, 73], [140, 72], [160, 70], [170, 66], [162, 60], [158, 52], [142, 45], [140, 38], [132, 35], [127, 34], [122, 30], [118, 24], [110, 20], [105, 10], [100, 8], [95, 16], [90, 22], [85, 19], [80, 8], [75, 15], [70, 22], [62, 25], [56, 27], [50, 30], [45, 30], [42, 36], [40, 42], [38, 46], [40, 55], [42, 62]],
  [[113, -22], [122, -14], [130, -12], [136, -12], [142, -11], [146, -19], [150, -23], [153, -27], [150, -37], [144, -38], [136, -35], [129, -32], [122, -34], [115, -33], [113, -26]],
];
function drawMap(x: number, y: number, w: number, h: number, pins: Array<[number, number, string]>): void {
  rect(x, y, w, h, [214, 228, 232]);
  frame(x, y, w, h, INK, 2);
  const proj = (lon: number, lat: number): [number, number] => [
    Math.round(x + ((lon + 170) / 360) * w),
    Math.round(y + ((75 - lat) / 130) * h),
  ];
  for (const cont of CONTINENTS) {
    poly(cont.map(([lo, la]) => proj(lo, la)), SAND);
  }
  for (const [lon, lat, num] of pins) {
    const [pxx, pyy] = proj(lon, lat);
    disc(pxx, pyy, 8, RED);
    ring(pxx, pyy, 8, PALE);
    drawText(pxx - 2, pyy - 3, num, 1, PALE);
  }
}

// ---- Story data (all checked against 26 Nov 2026 reporting) ----
type Story = { n: string; scene: Scene; head: string; sum: string; src: string; status: string; badgeColor: RGB };
const LEADS: Story[] = [
  { n: '1', scene: sceneParade, head: "MACY'S 100TH PARADE POSTPONED", sum: '60 MPH GUSTS HIT NEW YORK. PARADE MOVES TO SATURDAY, A FIRST IN 100 YEARS.', src: 'AP', status: 'CONFIRMED', badgeColor: LEAF },
  { n: '2', scene: sceneTariffs, head: 'NEW US TARIFFS ON 14 PARTNERS', sum: 'CHINA, THE EU, JAPAN AND INDIA ARE NAMED IN A PROBE INTO FACTORY OVERCAPACITY.', src: 'REUTERS', status: 'CONFIRMED', badgeColor: LEAF },
  { n: '3', scene: sceneRefinery, head: 'REFINERY HIT; MINES IN HORMUZ', sum: 'HOUTHIS SAY THEY HIT RAS TANURA. TWO TANKERS HIT MINES OFF HORMUZ. OIL UP.', src: 'REUTERS', status: 'CLAIM', badgeColor: RED },
];
const SMALL: Story[] = [
  { n: '4', scene: sceneFire, head: 'CAIRO TANKER FIRE KILLS 31', sum: 'OVERTURNED, 21 HURT.', src: 'REUTERS', status: 'REPORTED', badgeColor: NAVY },
  { n: '5', scene: sceneJets, head: 'UKRAINE HITS 5 RUSSIAN JETS', sum: 'KYIV SAYS IT HIT AN AIRBASE.', src: 'KYIV', status: 'CLAIM', badgeColor: RED },
  { n: '6', scene: sceneShip, head: 'RUSSIA HITS TWO GRAIN SHIPS', sum: 'GRAIN SHIPS HIT NEAR ODESA.', src: 'REUTERS', status: 'REPORTED', badgeColor: NAVY },
  { n: '7', scene: sceneStation, head: 'FIRST PAKISTANI IN ORBIT', sum: 'FIRST FOREIGNER ON TIANGONG.', src: 'XINHUA', status: 'CONFIRMED', badgeColor: LEAF },
  { n: '8', scene: sceneMarket, head: 'AI STOCKS NEAR BEAR MARKET', sum: 'NASDAQ SLIDES AGAIN.', src: 'REUTERS', status: 'REPORTED', badgeColor: NAVY },
  { n: '9', scene: sceneCandles, head: '18 YEARS SINCE 26/11 IN MUMBAI', sum: 'TRIBUTES IN MUMBAI TODAY.', src: 'PTI', status: 'OFFICIAL', badgeColor: GOLD },
  { n: '10', scene: sceneChess, head: 'GUKESH-SINDAROV GAME 3', sum: 'DRAWN TWICE, LEVEL 1-1.', src: 'FIDE', status: 'ONGOING', badgeColor: GREY },
  { n: '11', scene: sceneMine, head: '13 DEAD, 13 TRAPPED IN MINE', sum: 'RESCUE RESUMES IN WEST JAVA.', src: 'REUTERS', status: 'REPORTED', badgeColor: NAVY },
  { n: '12', scene: sceneEu, head: 'EU LEADERS MEET IN BRUSSELS', sum: 'SUMMIT OPENS IN BRUSSELS.', src: 'EU COUNCIL', status: 'OFFICIAL', badgeColor: GOLD },
  { n: '13', scene: sceneBall, head: 'LIVERPOOL BEAT CLUB BRUGGE 3-0', sum: 'REDS WIN AWAY IN BELGIUM.', src: 'UEFA', status: 'CONFIRMED', badgeColor: LEAF },
];
const ALSO: string[] = [
  'ANDY TAYLOR, DURAN DURAN, DIES, 65',
  'MISS UNIVERSE: JENNIFER BARRETO WINS',
  '2,000 MIGRANTS REACH CANARY ISLANDS',
  'HAMAS SECURITY CHIEF KILLED IN GAZA',
  'BANGLADESH GARMENT WAGE UP 36%',
  'US JOBLESS CLAIMS FALL TO 189,000',
  'ASIAN STOCKS BOUNCE: KOSPI +2%',
  "US CHIP CURBS SLOW CHINA'S AI",
  'POLAND ASKS NATO TO DOWN MISSILES',
  'NEW UK-EU TREATY HAS 10-YEAR EXIT',
  'MUSK SATELLITE PLAN APPROVED',
  'PITT AND JOLIE SETTLE WINERY FIGHT',
  'US MARKETS SHUT FOR THANKSGIVING',
  "META SUED BY INDIA'S CONGRESS PARTY",
  'INDIA ASKS NETFLIX TO DROP SHOW',
  'BARDELLA FACES NEW CLAIMS IN FRANCE',
  'ITALY FIGHTS HENKEL PLANT CLOSURE',
  'HASINA VOWS RETURN DESPITE SENTENCE',
  'US ARMY DETONATES OLD EXPLOSIVES',
  'NORSE ATLANTIC FLAGS BANKRUPTCY RISK',
  'NY COURT UPHOLDS MAMDANI RENT FREEZE',
  "GERMAN BOAT DEALER 'SUPPLIED' GANGS",
  'SWISS TOURIST KILLED BY ELEPHANTS',
];
const PINS: Array<[number, number, string]> = [
  [-74, 41, '1'], [-88, 34, '2'], [47, 25, '3'], [31, 30, '4'], [50, 60, '5'],
  [26, 42, '6'], [105, 38, '7'], [-122, 38, '8'], [73, 19, '9'], [2, 44, '10'],
  [107, -7, '11'], [10, 54, '12'], [-8, 56, '13'],
];

function numberTag(x: number, y: number, n: string): void {
  disc(x + 9, y + 9, 9, RED);
  ring(x + 9, y + 9, 9, PALE);
  drawText(x + 9 - (n.length === 1 ? 2 : 5), y + 6, n, 1, PALE);
}

// ---- Page assembly ----
function buildPage(): void {
  paint(PAPER);
  const MX = 24; const CW = 976;

  // Kicker + masthead.
  drawText(MX, 14, 'THE DAY IN WORLD NEWS', 2, RED);
  const rightKick = '36 STORIES - 6 REGIONS - ONE DAY';
  drawText(MX + CW - textWidth(rightKick, 2), 14, rightKick, 2, NAVY);
  hline(MX, 32, CW, INK, 3);
  drawTextCentered(0, 40, W, 'THE WORLD IN ONE DAY', 7, INK);
  hline(MX, 96, CW, INK, 2);
  const dateLine = 'THURSDAY 26 NOVEMBER 2026';
  const dw = textWidth(dateLine, 3);
  drawText((W - dw) / 2, 104, dateLine, 3, NAVY);
  drawText((W - dw) / 2 + 9 * 18, 104, '26', 3, RED);
  drawTextCentered(0, 132, W, "TARIFFS, MISSILES AND A PARADE IN THE RAIN -", 2, INK);
  drawTextCentered(0, 150, W, 'THE WORLD ON THURSDAY, IN ONE PAGE.', 2, INK);

  // Counts strip.
  const stripY = 172;
  const bw3 = Math.floor(CW / 3);
  const counts: Array<[string, string]> = [['36', 'STORIES'], ['13', 'DRAWN SCENES'], ['6', 'REGIONS']];
  counts.forEach(([num, label], i) => {
    const bx = MX + i * bw3;
    frame(bx, stripY, bw3 - 6, 26, INK, 2);
    drawText(bx + 10, stripY + 6, num, 3, RED);
    drawText(bx + 10 + textWidth(num, 3) + 12, stripY + 9, label, 2, INK);
  });
  drawTextCentered(0, 206, W, 'NORTH AMERICA 6 - EUROPE 12 - ASIA 9 - WORLD 5 - MIDDLE EAST 2 - AFRICA 2', 2, GREY);
  hline(MX, 224, CW, INK, 3);

  // Lead stories: 3 columns.
  const leadW = 312; const leadGap = 20;
  LEADS.forEach((s, i) => {
    const x = MX + i * (leadW + leadGap);
    const y = 234;
    s.scene(x, y, leadW, 96);
    frame(x, y, leadW, 96, INK, 2);
    numberTag(x, y, s.n);
    drawPara(x, y + 104, s.head, 3, leadW, INK, 2);
    drawPara(x, y + 164, s.sum, 2, leadW, INK, 3);
    drawText(x, y + 224, 'SOURCE: ' + s.src, 1, GREY);
    badge(x + leadW - (textWidth(s.status, 1) + 10), y + 221, s.status, s.badgeColor);
  });

  // Small stories: 2 rows x 5 columns.
  const smallW = 185; const smallGap = 12;
  SMALL.forEach((s, i) => {
    const col = i % 5; const row = Math.floor(i / 5);
    const x = MX + col * (smallW + smallGap);
    const y = 482 + row * 152;
    s.scene(x, y, smallW, 52);
    frame(x, y, smallW, 52, INK, 2);
    numberTag(x, y, s.n);
    drawPara(x, y + 58, s.head, 2, smallW, INK, 2);
    drawPara(x, y + 96, s.sum, 2, smallW, INK, 2);
    drawText(x, y + 136, s.src, 1, GREY);
    badge(x + smallW - (textWidth(s.status, 1) + 10), y + 133, s.status, s.badgeColor);
  });

  // Numbers strip.
  const numY = 790;
  rect(MX, numY, CW, 22, NAVY);
  drawTextCentered(0, numY + 5, W, 'BY THE NUMBERS: 100 YEARS - 14 PARTNERS - 31 KILLED - 5 JETS', 2, PALE);

  // Map + also list.
  const mapY = 818;
  drawText(MX, mapY, 'WHERE IT HAPPENED - PINS 1-13', 2, INK);
  drawText(514, mapY, 'AND ALSO - STORIES 14-36', 2, INK);
  drawMap(MX, mapY + 20, 470, 110, PINS);
  ALSO.forEach((item, i) => {
    const col = i < 12 ? 0 : 1;
    const row = i < 12 ? i : i - 12;
    const x = 514 + col * 246;
    const y = mapY + 20 + row * 10;
    drawText(x, y, `${14 + i}. ${item}`, 1, INK);
  });

  // UTC timeline.
  drawTextCentered(0, 962, W, "00:00 UTC THANKSGIVING BEGINS IN THE US - 06:00 DELHI WAKES - 13:30 PARADE DUE OFF - 14:00 CHESS GAME 3, GENEVA - 23:00 THE DAY'S 36 STORIES FILED", 1, NAVY);

  // Date check: stories that are NOT 26 November.
  const dcY = 974;
  rect(MX, dcY, CW, 34, PALE);
  frame(MX, dcY, CW, 34, RED, 2);
  drawText(MX + 8, dcY + 4, 'DATE CHECK - THESE ARE NOT 26 NOVEMBER', 1, RED);
  drawText(MX + 8, dcY + 15, 'X JENSEN HUANG BACK AT NVIDIA - 24 NOV   X COP31 ENDS WITHOUT A PACT - 22 NOV   X TRUMP-PUTIN-XI IN SHENZHEN - 17 NOV', 1, INK);
  drawText(MX + 8, dcY + 25, 'X UNRWA WORKER KILLED IN GAZA - 23 NOV   X US SHELVES RUSSIA PEACE PLAN - 25 NOV   X BELGIUM STRIKE GROUNDS FLIGHTS - 23 NOV', 1, INK);

  // Footer.
  drawTextCentered(0, 1012, W, 'EVERY STORY HERE HAPPENED, OR WAS FIRST REPORTED, ON THURSDAY 26 NOVEMBER 2026. SCENES ARE DRAWN ILLUSTRATIONS, NOT PHOTOGRAPHS.', 1, GREY);
}

function main(): void {
  buildPage();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'entry.png'), encodePng());
}

main();
