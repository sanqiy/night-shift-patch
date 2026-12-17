// Retro-futuristic mission patch for an autonomous night-shift operator:
// a cream-ringed circular patch, arc lettering, a headset-wearing operator
// under a crescent moon and an orbit ring. Rendered at 2x and box-filtered
// down to a 1024x1024 PNG using only the Node standard library.
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";

const SCALE = 2;
const SIDE = 1024 * SCALE;
const pixels = new Uint8Array(SIDE * SIDE * 4);
type Colour = [number, number, number];

function paint(x0: number, y0: number, x1: number, y1: number,
               test: (x: number, y: number) => boolean, c: Colour) {
  const lo_x = Math.max(0, Math.floor(x0 * SCALE));
  const hi_x = Math.min(SIDE - 1, Math.ceil(x1 * SCALE));
  const lo_y = Math.max(0, Math.floor(y0 * SCALE));
  const hi_y = Math.min(SIDE - 1, Math.ceil(y1 * SCALE));
  for (let y = lo_y; y <= hi_y; y++) {
    for (let x = lo_x; x <= hi_x; x++) {
      if (!test((x + 0.5) / SCALE, (y + 0.5) / SCALE)) continue;
      const i = (y * SIDE + x) * 4;
      pixels[i] = c[0]; pixels[i + 1] = c[1];
      pixels[i + 2] = c[2]; pixels[i + 3] = 255;
    }
  }
}

const circle = (cx: number, cy: number, r: number, c: Colour) =>
  paint(cx - r, cy - r, cx + r, cy + r,
        (x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r, c);

function ring(cx: number, cy: number, rOut: number, rIn: number, c: Colour) {
  paint(cx - rOut, cy - rOut, cx + rOut, cy + rOut, (x, y) => {
    const d2 = (x - cx) ** 2 + (y - cy) ** 2;
    return d2 <= rOut * rOut && d2 >= rIn * rIn;
  }, c);
}

function ellipse(cx: number, cy: number, rx: number, ry: number,
                 deg: number, c: Colour) {
  const a = deg * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
  const R = Math.max(rx, ry);
  paint(cx - R, cy - R, cx + R, cy + R, (x, y) => {
    const dx = x - cx, dy = y - cy;
    const u = (dx * ca + dy * sa) / rx, v = (-dx * sa + dy * ca) / ry;
    return u * u + v * v <= 1;
  }, c);
}

function ellipseRing(cx: number, cy: number, rx: number, ry: number,
                     deg: number, width: number, c: Colour) {
  const a = deg * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
  const R = Math.max(rx, ry) + width;
  paint(cx - R, cy - R, cx + R, cy + R, (x, y) => {
    const dx = x - cx, dy = y - cy;
    const u = (dx * ca + dy * sa) / rx, v = (-dx * sa + dy * ca) / ry;
    const d = Math.sqrt(u * u + v * v);
    return Math.abs(d - 1) * Math.min(rx, ry) <= width;
  }, c);
}

function polygon(pts: [number, number][], c: Colour) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  paint(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys),
        (px, py) => {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > py) !== (yj > py) &&
          px < (xj - xi) * (py - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }, c);
}

function bar(x1: number, y1: number, x2: number, y2: number,
             half: number, c: Colour) {
  const dx = x2 - x1, dy = y2 - y1, len2 = dx * dx + dy * dy;
  paint(Math.min(x1, x2) - half, Math.min(y1, y2) - half,
        Math.max(x1, x2) + half, Math.max(y1, y2) + half, (px, py) => {
    let t = ((px - x1) * dx + (py - y1) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    return (px - (x1 + t * dx)) ** 2 + (py - (y1 + t * dy)) ** 2 <= half * half;
  }, c);
}

function box(x: number, y: number, w: number, h: number, r: number, c: Colour) {
  paint(x, y, x + w, y + h, (px, py) => {
    const qx = Math.max(x + r, Math.min(px, x + w - r));
    const qy = Math.max(y + r, Math.min(py, y + h - r));
    return (px - qx) ** 2 + (py - qy) ** 2 <= r * r;
  }, c);
}

// 5x7 bitmap glyphs for the patch lettering.
const GLYPHS: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  ":": ["00000", "00110", "00110", "00000", "00110", "00110", "00000"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};

// Letters along a circular arc. flip=true for the bottom arc, where the
// tops of the letters point toward the patch centre.
function arcText(text: string, radius: number, centreAngle: number,
                 flip: boolean, unit: number, c: Colour) {
  const step = (6 * unit) / radius;
  const start = centreAngle - step * (text.length - 1) / 2 * (flip ? -1 : 1);
  [...text].forEach((ch, idx) => {
    const ang = start + step * idx * (flip ? -1 : 1);
    const cx = 512 + radius * Math.cos(ang);
    const cy = 512 + radius * Math.sin(ang);
    // local axes: u = reading direction, v = toward letter top
    const ux = flip ? Math.sin(ang) : -Math.sin(ang);
    const uy = flip ? -Math.cos(ang) : Math.cos(ang);
    const vx = flip ? -Math.cos(ang) : Math.cos(ang);
    const vy = flip ? -Math.sin(ang) : Math.sin(ang);
    const rows = GLYPHS[ch] ?? GLYPHS[" "];
    rows.forEach((row, ry) => {
      [...row].forEach((bit, rx) => {
        if (bit !== "1") return;
        const lx = (rx - 2) * unit, ly = (3 - ry) * unit;
        const px = cx + lx * ux + ly * vx;
        const py = cy + lx * uy + ly * vy;
        const h = unit * 0.62;
        polygon([
          [px - h * ux - h * vx, py - h * uy - h * vy],
          [px + h * ux - h * vx, py + h * uy - h * vy],
          [px + h * ux + h * vx, py + h * uy + h * vy],
          [px - h * ux + h * vx, py - h * uy + h * vy],
        ], c);
      });
    });
  });
}

let seed = 987654321;
const rnd = () => {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
};

const NAVY: Colour = [16, 34, 58];
const DEEP: Colour = [10, 22, 40];
const CREAM: Colour = [246, 234, 205];
const ORANGE: Colour = [242, 132, 54]; // revision: slightly brighter accent
const RED: Colour = [206, 66, 52];
const TEAL: Colour = [52, 178, 172];
const GOLD: Colour = [248, 196, 84];

// backdrop: near-black blue with faint pin stars
paint(0, 0, 1024, 1024, () => true, [8, 12, 24]);
for (let i = 0; i < 130; i++)
  circle(rnd() * 1024, rnd() * 1024, 1 + rnd() * 2, [70, 92, 128]);

// patch body + stitched rim
circle(512, 524, 472, [4, 6, 12]);          // drop shadow
circle(512, 512, 472, CREAM);
circle(512, 512, 452, NAVY);
ring(512, 512, 472, 460, ORANGE);
// stitch dashes around the rim
for (let i = 0; i < 72; i++) {
  const a = i / 72 * Math.PI * 2;
  const x = 512 + 440 * Math.cos(a), y = 512 + 440 * Math.sin(a);
  circle(x, y, 3.4, [120, 150, 186]);
}
// lettering in the navy band
arcText("NIGHT SHIFT", 408, -Math.PI / 2, false, 7.4, CREAM);
arcText("OPERATOR 03:00", 408, Math.PI / 2, true, 7.4, CREAM);
// side stars in the band
for (const sx of [104, 920]) {
  polygon([[sx, 478], [sx + 10, 502], [sx + 34, 512], [sx + 10, 522],
           [sx, 546], [sx - 10, 522], [sx - 34, 512], [sx - 10, 502]], GOLD);
}

// inner field
circle(512, 512, 356, DEEP);
ring(512, 512, 356, 344, ORANGE);
// stars inside
for (let i = 0; i < 90; i++) {
  const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 330;
  circle(512 + r * Math.cos(a), 512 + r * Math.sin(a),
         1.4 + rnd() * 2.6, rnd() < 0.25 ? GOLD : CREAM);
}
// crescent moon, upper right
circle(688, 318, 96, GOLD);
circle(726, 292, 86, DEEP);
// orbit ring sweeping around the field, with a satellite
ellipseRing(512, 512, 330, 148, -24, 5, TEAL);
const satA = -2.25;
const satX = 512 + 330 * Math.cos(satA) * Math.cos(-0.419)
           - 148 * Math.sin(satA) * Math.sin(-0.419);
const satY = 512 + 330 * Math.cos(satA) * Math.sin(-0.419)
           + 148 * Math.sin(satA) * Math.cos(-0.419);
box(satX - 34, satY - 12, 68, 24, 6, TEAL);
box(satX - 11, satY - 11, 22, 22, 5, CREAM);
circle(satX, satY, 5, RED);

// retro horizon stripes low in the field (chord-clipped by hand)
const stripes: [number, Colour][] = [[806, RED], [826, ORANGE], [846, GOLD]];
for (const [y, c] of stripes) {
  const dy = y - 512;
  const half = Math.sqrt(Math.max(0, 344 * 344 - dy * dy)) - 6;
  bar(512 - half, y, 512 + half, y, 6, c);
}

// ---- the operator --------------------------------------------------------
// shoulders / jacket
polygon([[330, 852], [366, 690], [452, 636], [572, 636],
         [658, 690], [694, 852]], NAVY);
polygon([[330, 852], [366, 690], [452, 636], [572, 636],
         [658, 690], [694, 852]], [24, 48, 80]);
bar(366, 690, 330, 852, 7, ORANGE);
bar(658, 690, 694, 852, 7, ORANGE);
// collar + chest console
polygon([[452, 636], [572, 636], [540, 716], [484, 716]], CREAM);
box(448, 730, 128, 78, 14, DEEP);
box(458, 740, 108, 34, 8, TEAL);
for (let i = 0; i < 4; i++)
  circle(472 + i * 27, 792, 7, [RED, GOLD, TEAL, CREAM][i]);
// neck + head
box(478, 572, 68, 78, 20, [232, 178, 138]);
circle(512, 474, 128, [244, 196, 152]);
// cap: dome + brim
paint(384, 330, 640, 474, (x, y) =>
  (x - 512) ** 2 + (y - 474) ** 2 <= 128 ** 2 && y <= 428, RED);
ellipse(512, 428, 142, 26, 0, [168, 48, 40]);
circle(512, 382, 17, GOLD);
// eyes: calm, awake, on watch
circle(466, 492, 13, DEEP);
circle(558, 492, 13, DEEP);
circle(470, 487, 4, CREAM);
circle(562, 487, 4, CREAM);
bar(440, 462, 490, 456, 6, DEEP);
bar(534, 456, 584, 462, 6, DEEP);
// nose + small steady smile
bar(512, 500, 506, 528, 5, [206, 148, 106]);
paint(472, 520, 552, 576, (x, y) => {
  const d = Math.sqrt((x - 512) ** 2 + (y - 524) ** 2);
  return Math.abs(d - 34) <= 5 && y >= 540;
}, DEEP);
// cheeks
ellipse(428, 536, 22, 13, 0, [240, 150, 124]);
ellipse(596, 536, 22, 13, 0, [240, 150, 124]);
// headset: band over the cap, ear cups, mic boom to the mouth
paint(368, 320, 656, 560, (x, y) => {
  const d = Math.sqrt((x - 512) ** 2 + (y - 486) ** 2);
  return Math.abs(d - 140) <= 11 && y <= 486;
}, DEEP);
box(352, 462, 52, 96, 24, DEEP);
box(620, 462, 52, 96, 24, DEEP);
box(362, 478, 32, 64, 16, ORANGE);
box(630, 478, 32, 64, 16, ORANGE);
bar(646, 548, 574, 574, 8, DEEP);
circle(566, 576, 14, DEEP);
circle(566, 576, 7, RED);

// ---- downsample + PNG ----------------------------------------------------
const raw = Buffer.alloc(1024 * (1024 * 4 + 1));
for (let y = 0; y < 1024; y++) {
  const rowStart = y * (1024 * 4 + 1);
  raw[rowStart] = 0;
  for (let x = 0; x < 1024; x++) {
    for (let ch = 0; ch < 4; ch++) {
      let total = 0;
      for (let dy = 0; dy < SCALE; dy++)
        for (let dx = 0; dx < SCALE; dx++)
          total += pixels[((y * SCALE + dy) * SIDE + x * SCALE + dx) * 4 + ch];
      raw[rowStart + 1 + x * 4 + ch] = Math.round(total / (SCALE * SCALE));
    }
  }
}
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function chunk(type: string, data: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, "ascii");
  let crc = 0xffffffff;
  for (const b of Buffer.concat([head.subarray(4), data]))
    crc = crcTable[(crc ^ b) & 0xff] ^ (crc >>> 8);
  const tail = Buffer.alloc(4);
  tail.writeUInt32BE((crc ^ 0xffffffff) >>> 0, 0);
  return Buffer.concat([head, data, tail]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(1024, 0);
ihdr.writeUInt32BE(1024, 4);
ihdr[8] = 8;
ihdr[9] = 6;
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);
let destination = "/output/entry.png";
try { mkdirSync("/output", { recursive: true }); }
catch { destination = "entry.png"; }
writeFileSync(destination, png);
console.log("wrote", destination, png.length, "bytes");
