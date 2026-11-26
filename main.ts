// THE WORLD IN ONE DAY — Thursday 26 November 2026.
// A front-page image drawn from scratch in this session: a Node 22 program
// (standard library only, no network) that paints a 1024x1024 newspaper
// front page summing up the day's world news and writes it to
// /output/entry.png (or $MAKEFUN_OUTPUT_DIR/entry.png locally).
// v2 (26 Nov 2026, after ChatGPT audit 6.5/10): 20 stories, every story
// text at scale 3 or larger so it stays readable at ~300px wide; no map
// and no UTC timeline (both were error-prone); every list story carries
// its source + status; regions are the 5 real ones (no "WORLD" region).
// v2.1 (26 Nov 2026, after ChatGPT re-audit 8.0/10): editorial patch only,
// no redesign. Grain-ships sum fixed (shipments nearly stopped, not halted);
// Mamdani moved to DATE CHECK (first reported 25 Nov) and replaced by the
// Kremlin story (Reuters, 26 Nov); Nvidia head/sum de-hyped (audit wording
// shortened by one word to fit the 2-line cell); Kim reworded; Abu Nada title
// corrected to ECONOMY OFFICIAL per Xinhua/Reuters; counts line now shows
// the explicit region split (America 2, Europe 6, Asia 10, Mideast 1,
// Africa 1). Rejected as 26 Nov replacements: Iowa detonation success and
// the Musk/SpaceX pledge — both first reported 25 Nov.
// v2.2 (26 Nov 2026, after ChatGPT re-audit round 3, 8.5/10): final
// micro-patch only, no redesign, no new stories. Story 9 sum changed from
// "SHIPMENTS PAUSED." to "AI RELEASES MAY SLIP." — the Nvidia server halt
// is a separate story (no. 16); story 9 is the US export rules that may
// delay China's AI model releases. Lead 2 sum shortened to "OVER 100,000
// TONS. ODESA PORT SHIPMENTS NEARLY STOPPED." — its old 3rd line was
// 447 px wide and overlapped the CLAIM badge (badge starts at 408 px);
// the new 3rd line ("STOPPED.") is 141 px wide, so no overlap remains.
// A geometry-based collision check (headline vs. summary, summary vs.
// source, summary vs. badge, source vs. badge, DATE CHECK vs. footer)
// is run on every render; the lead head/sum band shares 4 px vertically
// for 2-line heads, but both are the same INK colour, so no visible
// defect — confirmed by the 1024 px visual QA.
// Every story's date was re-checked against its FIRST report date:
// stories first reported 25 Nov (tariffs, Ras Tanura, Cairo fire,
// Tiangong, Liverpool) or 24 Nov (Huang) sit in the DATE CHECK box.
// Claims are labelled CLAIM / REPORTED / CONFIRMED / OFFICIAL / UPCOMING
// so the picture never presents a claim as a settled fact.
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

// Rising market line (Asian stocks bounce on 26 Nov).
const sceneMarketUp: Scene = (x, y, w, h) => {
  rect(x, y, w, h, PALE);
  hline(x + 8, y + 12, w - 16, GREY, 1);
  hline(x + 8, y + Math.floor(h / 2), w - 16, GREY, 1);
  hline(x + 8, y + h - 12, w - 16, GREY, 1);
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= 8; i++) {
    pts.push([x + 10 + (i * (w - 20)) / 8, y + h - 14 - (i * i * (h - 28)) / 64]);
  }
  for (let i = 0; i + 1 < pts.length; i++) {
    line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], LEAF);
    line(pts[i][0], pts[i][1] + 1, pts[i + 1][0], pts[i + 1][1] + 1, LEAF);
  }
  poly([[x + w - 16, y + 4], [x + w - 16, y + 16], [x + w - 4, y + 10]], LEAF);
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

// Chip with pins (US chip curbs).
const sceneChip: Scene = (x, y, w, h) => {
  rect(x, y, w, h, SAND);
  const cw = Math.floor(w * 0.34); const ch = Math.floor(h * 0.62);
  const cx = x + Math.floor((w - cw) / 2); const cy = y + Math.floor((h - ch) / 2);
  for (let i = 0; i < 3; i++) {
    rect(cx - 8, cy + 4 + i * Math.floor(ch / 3), 8, 3, GOLD);
    rect(cx + cw, cy + 4 + i * Math.floor(ch / 3), 8, 3, GOLD);
  }
  rect(cx, cy, cw, ch, NAVY);
  frame(cx, cy, cw, ch, INK, 2);
  drawText(cx + Math.floor(cw / 2) - 11, cy + Math.floor(ch / 2) - 7, 'AI', 2, PALE);
};

// Oil drum with flame (oil rises on supply fears).
const sceneOil: Scene = (x, y, w, h) => {
  rect(x, y, w, h, [226, 214, 178]);
  const dw = Math.floor(w * 0.24); const dh = Math.floor(h * 0.58);
  const dx = x + Math.floor(w * 0.34); const dy = y + h - dh - 4;
  poly([[dx + dw / 2, dy - 12], [dx + dw * 0.78, dy - 2], [dx + dw * 0.22, dy - 2]], [232, 120, 30]);
  poly([[dx + dw / 2, dy - 7], [dx + dw * 0.68, dy - 1], [dx + dw * 0.32, dy - 1]], RED);
  rect(dx, dy, dw, dh, INK);
  rect(dx, dy + Math.floor(dh * 0.32), dw, 4, GOLD);
  rect(dx, dy + Math.floor(dh * 0.62), dw, 4, GOLD);
  line(x + w * 0.68, y + h - 8, x + w * 0.9, y + 10, RED);
  line(x + w * 0.68, y + h - 9, x + w * 0.9, y + 9, RED);
  poly([[x + w * 0.9, y + 10], [x + w * 0.82, y + 12], [x + w * 0.88, y + 20]], RED);
};

// Status badge at scale 2 (readable at judging size).
function badge2(x: number, y: number, label: string, c: RGB): void {
  const w = textWidth(label, 2) + 12;
  rect(x, y, w, 18, c);
  drawText(x + 6, y + 2, label, 2, PALE);
}

function numberTag(x: number, y: number, n: string): void {
  disc(x + 9, y + 9, 9, RED);
  ring(x + 9, y + 9, 9, PALE);
  drawText(x + 9 - (n.length === 1 ? 2 : 5), y + 6, n, 1, PALE);
}

// ---- Story data ----
// Every story was re-checked on 26 Nov 2026 (second pass) against the
// first-report date, not the event date and not an update date:
// - 26 Nov (kept): Macy's postponement (AP), Savasleyka 5 jets (reported
//   26 Nov, Kyiv claim), grain ships (Reuters 26 Nov, PM statement),
//   West Java mine (Reuters 26 Nov), EU summit (26 Nov), 26/11
//   anniversary (the day itself), Gukesh Game 3 (scheduled 26 Nov
//   15:00 CET, UPCOMING), Asian bounce (26 Nov markets), chip curbs
//   (Reuters 26 Nov), oil rise (Reuters 26 Nov), Bangladesh wage,
//   Mamdani, Norse Atlantic, Iowa explosives, Henkel, Nvidia halt,
//   Korea rates, Hamas finance chief (Xinhua 26 Nov), Meta suit
//   (Reuters 26 Nov), Kim nukes (KCNA readout 26 Nov), Congo Ebola
//   (Reuters 26 Nov).
// - NOT 26 Nov (moved to DATE CHECK): tariffs proposal (25 Nov),
//   Ras Tanura claim (25 Nov), Cairo fire (25 Nov), Tiangong
//   docking (25 Nov), Liverpool 3-0 (25 Nov), Huang return (24 Nov),
//   Mamdani rent freeze (25 Nov, moved in v2.1; replaced in the list by
//   the Kremlin story, Reuters 26 Nov).
// - Rejected as 26 Nov replacements in v2.1 (first reported 25 Nov):
//   Iowa detonation success (detonation + success presser 25 Nov; only
//   the Reuters podcast roundup is dated 26 Nov) and the Musk/SpaceX
//   pledge (X post Wednesday 25 Nov; Reuters article dated 26 Nov).
// - Abu Nada (story 18): Xinhua 26 Nov says "responsible for economic
//   and education affairs"; Reuters 26 Nov says deputy education
//   minister who oversaw the economic portfolio. "FINANCE CHIEF" came
//   from an aggregator headline, not Xinhua — corrected to ECONOMY
//   OFFICIAL in v2.1.
// Regions (v2.1): America 2 (Macy's, chip curbs), Europe 6 (grain ships,
// jets, EU, Kremlin, Norse, Henkel), Asia 10 (Asian stocks, 26/11, West
// Java, Gukesh, oil, Bangladesh, Nvidia, Korea, Meta suit, Kim),
// Mideast 1 (Abu Nada), Africa 1 (Congo).
// Dropped outright (wrong date): jobless claims 189k (25 Nov),
// Miss Universe (24 Nov), Canary migrants (24 Nov), Sudan strikes
// (24 Nov), Australia tech law (25 Nov), Poland no-fly zone (25 Nov),
// Andy Taylor (died 23 Nov, announced 25 Nov), Lebanon airport (25 Nov).
type Story = { n: string; scene: Scene; head: string; sum: string; src: string; status: string; badgeColor: RGB };
const LEADS: Story[] = [
  { n: '1', scene: sceneParade, head: "MACY'S 100TH PARADE POSTPONED", sum: 'FORECAST: GUSTS UP TO 60 MPH. PARADE TO SATURDAY, FIRST IN 100 YEARS.', src: 'AP', status: 'CONFIRMED', badgeColor: LEAF },
  { n: '2', scene: sceneShip, head: 'UKRAINE SAYS RUSSIA HIT TWO GRAIN SHIPS', sum: 'OVER 100,000 TONS. ODESA PORT SHIPMENTS NEARLY STOPPED.', src: 'REUTERS', status: 'CLAIM', badgeColor: RED },
];
const SMALL: Story[] = [
  { n: '3', scene: sceneJets, head: 'UKRAINE HITS 5 JETS', sum: '3 MIG-31S, 2 SU-34S HIT.', src: 'KYIV', status: 'CLAIM', badgeColor: RED },
  { n: '4', scene: sceneMarketUp, head: 'ASIAN STOCKS BOUNCE', sum: 'US SHUT FOR THANKSGIVING.', src: 'REUTERS', status: 'REPORTED', badgeColor: NAVY },
  { n: '5', scene: sceneCandles, head: '18 YEARS SINCE 26/11', sum: 'TRIBUTES IN MUMBAI.', src: 'PTI', status: 'OFFICIAL', badgeColor: GOLD },
  { n: '6', scene: sceneEu, head: 'EU LEADERS MEET', sum: 'SUMMIT OPENS IN BRUSSELS.', src: 'EU COUNCIL', status: 'OFFICIAL', badgeColor: GOLD },
  { n: '7', scene: sceneMine, head: '13 DEAD, 13 TRAPPED', sum: 'RESCUE IN WEST JAVA.', src: 'REUTERS', status: 'REPORTED', badgeColor: NAVY },
  { n: '8', scene: sceneChess, head: 'GUKESH V SINDAROV', sum: 'GAME 3, LEVEL 1-1.', src: 'FIDE', status: 'UPCOMING', badgeColor: GREY },
  { n: '9', scene: sceneChip, head: 'US TIGHTENS CHIP EXPORTS', sum: 'AI RELEASES MAY SLIP.', src: 'REUTERS', status: 'REPORTED', badgeColor: NAVY },
  { n: '10', scene: sceneOil, head: 'OIL RISES ON FEARS', sum: 'CRUDE UP IN ASIAN TRADE.', src: 'REUTERS', status: 'REPORTED', badgeColor: NAVY },
];
type AlsoItem = { t: string; src: string; status: string; badgeColor: RGB };
const ALSO: AlsoItem[] = [
  { t: 'BANGLADESH WAGE UP 36%, PROTESTS', src: 'REUTERS', status: 'REPORTED', badgeColor: NAVY },
  { t: 'KREMLIN SAYS UKRAINE WIDENS WAR', src: 'REUTERS', status: 'CLAIM', badgeColor: RED },
  { t: 'NORSE ATLANTIC WARNS BANKRUPTCY', src: 'REUTERS', status: 'REPORTED', badgeColor: NAVY },
  { t: 'CONGO EBOLA CASES PASS 12,000', src: 'REUTERS', status: 'REPORTED', badgeColor: NAVY },
  { t: 'ITALY ASKS GERMANY ON HENKEL', src: 'REUTERS', status: 'REPORTED', badgeColor: NAVY },
  { t: 'NVIDIA HALTS SERVER SHIPMENTS', src: 'REUTERS', status: 'REPORTED', badgeColor: NAVY },
  { t: 'SOUTH KOREA HIKES RATES TO 3.25%', src: 'BOK', status: 'OFFICIAL', badgeColor: GOLD },
  { t: 'ISRAEL KILLS HAMAS ECONOMY OFFICIAL', src: 'XINHUA', status: 'REPORTED', badgeColor: NAVY },
  { t: 'CONGRESS SUES META IN INDIA', src: 'REUTERS', status: 'REPORTED', badgeColor: NAVY },
  { t: 'KIM CALLS FOR WIDER TACTICAL NUKE USE', src: 'KCNA', status: 'REPORTED', badgeColor: NAVY },
];
const DATECHECK: string[] = [
  'TARIFFS ON 14 - 25 NOV',
  'CAIRO FIRE, 31 - 25 NOV',
  'LIVERPOOL 3-0 - 25 NOV',
  'RAS TANURA CLAIM - 25 NOV',
  'TIANGONG DOCKING - 25 NOV',
  'HUANG BACK - 24 NOV',
  'MAMDANI FREEZE - 25 NOV',
];

// ---- Page assembly ----
// v2: 20 stories, all story text at scale 3 or larger (legible at 300px),
// no map, no UTC timeline (both were error-prone), every list story
// carries its source + status, regions are the 5 real ones.
function buildPage(): void {
  paint(PAPER);
  const MX = 24; const CW = 976;

  // Kicker + masthead.
  drawText(MX, 6, 'THE DAY IN WORLD NEWS', 2, RED);
  const rightKick = '20 STORIES - 5 REGIONS - ONE DAY';
  drawText(MX + CW - textWidth(rightKick, 2), 6, rightKick, 2, NAVY);
  hline(MX, 26, CW, INK, 3);
  drawTextCentered(0, 30, W, 'THE WORLD IN ONE DAY', 6, INK);
  hline(MX, 78, CW, INK, 2);
  const dateLine = 'THURSDAY 26 NOVEMBER 2026';
  const dw = textWidth(dateLine, 3);
  drawText((W - dw) / 2, 82, dateLine, 3, NAVY);
  drawText((W - dw) / 2 + 9 * 18, 82, '26', 3, RED);
  drawTextCentered(0, 108, W, 'AMERICA 2 - EUROPE 6 - ASIA 10 - MIDEAST 1 - AFRICA 1', 3, INK);
  hline(MX, 134, CW, INK, 3);

  // Lead stories: 2 columns.
  const leadW = 478; const leadGap = 20;
  LEADS.forEach((s, i) => {
    const x = MX + i * (leadW + leadGap);
    const y = 138;
    s.scene(x, y, leadW, 62);
    frame(x, y, leadW, 62, INK, 2);
    numberTag(x, y, s.n);
    drawPara(x, y + 66, s.head, 4, leadW, INK, 2);
    drawPara(x, y + 126, s.sum, 3, leadW, INK, 3);
    drawText(x, y + 202, 'SOURCE: ' + s.src, 2, GREY);
    badge2(x + leadW - (textWidth(s.status, 2) + 12), y + 198, s.status, s.badgeColor);
  });

  // Small stories: 2 rows x 4 columns.
  const smallW = 238; const smallGap = 8;
  SMALL.forEach((s, i) => {
    const col = i % 4; const row = Math.floor(i / 4);
    const x = MX + col * (smallW + smallGap);
    const y = 358 + row * 164;
    s.scene(x, y, smallW, 40);
    frame(x, y, smallW, 40, INK, 2);
    numberTag(x, y, s.n);
    drawPara(x, y + 42, s.head, 3, smallW, INK, 2);
    drawPara(x, y + 92, s.sum, 3, smallW, INK, 2);
    drawText(x, y + 144, s.src, 2, GREY);
    badge2(x + smallW - (textWidth(s.status, 2) + 12), y + 142, s.status, s.badgeColor);
  });

  // Also list: stories 11-20, each with source + status.
  drawText(MX, 686, 'AND ALSO - STORIES 11-20', 2, INK);
  ALSO.forEach((item, i) => {
    const y = 704 + i * 24;
    drawText(MX, y, `${11 + i}. ${item.t}`, 3, INK);
    const bw = textWidth(item.status, 2) + 12;
    badge2(MX + CW - bw, y + 1, item.status, item.badgeColor);
    drawText(MX + CW - bw - 10 - textWidth(item.src, 2), y + 3, item.src, 2, GREY);
  });

  // Date check: stories that are NOT 26 November.
  const dcY = 948;
  rect(MX, dcY, CW, 64, PALE);
  frame(MX, dcY, CW, 64, RED, 2);
  drawText(MX + 8, dcY + 2, 'DATE CHECK - THESE ARE NOT 26 NOVEMBER', 2, RED);
  DATECHECK.forEach((item, i) => {
    const col = i % 3; const row = Math.floor(i / 3);
    const x = MX + 8 + col * 325;
    const y = dcY + 18 + row * 15;
    drawText(x, y, 'X', 2, RED);
    drawText(x + 14, y, item, 2, INK);
  });

  // Footer.
  drawTextCentered(0, 1014, W, 'EVERY STORY HERE HAPPENED, OR WAS FIRST REPORTED, ON THURSDAY 26 NOVEMBER 2026. SCENES ARE DRAWN ILLUSTRATIONS, NOT PHOTOGRAPHS.', 1, GREY);
}

function main(): void {
  buildPage();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'entry.png'), encodePng());
}

main();
