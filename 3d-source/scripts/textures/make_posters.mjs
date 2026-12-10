// Crimson Room poster artwork: three original prints rendered SVG → PNG with sharp.
//
//   node 3d-source/scripts/textures/make_posters.mjs
//
// Output: 3d-source/textures/posters/{poster_hht,poster_topo,poster_build}.png (1600 × 2400).
// Deterministic: no clock, no Math.random, no system fonts. All lettering is an original geometric
// alphabet defined below as stroked paths, so the result does not depend on installed fonts.
// The monogram rectangles are the owner's brand mark (src/components/Monogram.astro).

import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'textures', 'posters');
const W = 1600;
const H = 2400;

const INK = '#0b0b0d';
const CRIMSON = '#b91c1c';
const RED = '#ef4444';
const TITANIUM = '#a1a1aa';
const PLATINUM = '#f5f5f5';

const n = (v) => Math.round(v * 100) / 100;

// ------------------------------------------------------------------ geometric alphabet
// Cap height is 100 units. Every glyph is a set of centre-line strokes of width s, clipped to its
// own box, so diagonals and mitres end flat on the cap line and the baseline.

/** A diagonal from a to b, extended past both ends so the glyph box trims it flat. */
function diag([ax, ay], [bx, by], k = 0.25) {
  const dx = bx - ax;
  const dy = by - ay;
  return `M${n(ax - dx * k)},${n(ay - dy * k)}L${n(bx + dx * k)},${n(by + dy * k)}`;
}

const WIDTHS = {
  A: 72, B: 62, C: 64, D: 66, E: 54, F: 52, G: 66, H: 64, K: 62, L: 52, M: 80, N: 66, O: 68,
  P: 60, R: 62, S: 60, T: 62, U: 64, V: 70, W: 98, Y: 66, '-': 34, ' ': 30,
};

function glyph(ch, s) {
  const w = ch === 'I' || ch === '.' ? s : WIDTHS[ch];
  if (w === undefined) throw new Error(`no glyph for "${ch}"`);
  const h = s / 2;
  const l = h;
  const r = w - h;
  const t = h;
  const b = 100 - h;
  const R = Math.min(18, (w - s) / 2.4); // corner radius of bowls
  const arc = (x, y, sweep, rad = R) => `A${n(rad)},${n(rad)} 0 0 ${sweep} ${n(x)},${n(y)}`;
  const stem = (x) => `M${x},-2V102`;
  const bowl = (top, bot) => {
    const rad = Math.min(R, (bot - top) / 2);
    return `M${l},${top}H${r - rad}${arc(r, top + rad, 1, rad)}V${bot - rad}${arc(r - rad, bot, 1, rad)}H${l}`;
  };
  let d = '';
  switch (ch) {
    case 'A':
      d = `M${n(l - (w * 0.34 - l) * 0.12)},${n(100 + (100 - t) * 0.12)}L${n(w * 0.34)},${t}H${n(w * 0.66)}L${n(r + (r - w * 0.66) * 0.12)},${n(100 + (100 - t) * 0.12)}M${w * 0.18},67H${w * 0.82}`;
      break;
    case 'B':
      d = `${stem(l)}${bowl(t, 49)}${bowl(49, b)}`;
      break;
    case 'C':
      d = `M${r},31V${t + R}${arc(r - R, t, 0)}H${l + R}${arc(l, t + R, 0)}V${b - R}${arc(l + R, b, 0)}H${r - R}${arc(r, b - R, 0)}V69`;
      break;
    case 'D':
      d = `${stem(l)}${bowl(t, b)}`;
      break;
    case 'E':
      d = `${stem(l)}M${l},${t}H${w}M${l},50H${w - s * 0.4}M${l},${b}H${w}`;
      break;
    case 'F':
      d = `${stem(l)}M${l},${t}H${w}M${l},51H${w - s * 0.3}`;
      break;
    case 'G':
      d = `M${r},29V${t + R}${arc(r - R, t, 0)}H${l + R}${arc(l, t + R, 0)}V${b - R}${arc(l + R, b, 0)}H${r - R}${arc(r, b - R, 0)}V55H${w * 0.5}`;
      break;
    case 'H':
      d = `${stem(l)}${stem(r)}M${l},50H${r}`;
      break;
    case 'I':
      d = stem(l);
      break;
    case 'K':
      d = `${stem(l)}${diag([l, 62], [r - 1, 0], 0.2)}M${w * 0.4},45L${n(r + (r - w * 0.4) * 0.25)},${100 + 55 * 0.25}`;
      break;
    case 'L':
      d = `M${l},-2V${b}H${w}`;
      break;
    case 'M':
      d = `M${l},104V${t}L${w / 2},62L${r},${t}V104`;
      break;
    case 'N':
      d = `${stem(l)}${stem(r)}${diag([l, 4], [r, 96], 0.2)}`;
      break;
    case 'O':
      d = `M${l + R},${t}H${r - R}${arc(r, t + R, 1)}V${b - R}${arc(r - R, b, 1)}H${l + R}${arc(l, b - R, 1)}V${t + R}${arc(l + R, t, 1)}Z`;
      break;
    case 'P':
      d = `${stem(l)}${bowl(t, 56)}`;
      break;
    case 'R':
      d = `${stem(l)}${bowl(t, 54)}M${w * 0.46},54L${n(r + (r - w * 0.46) * 0.2)},${54 + 46 * 1.2}`;
      break;
    case 'S': {
      const m = 50;
      d = `M${r},29V${t + R}${arc(r - R, t, 0)}H${l + R}${arc(l, t + R, 0)}V${m - R}${arc(l + R, m, 0)}H${r - R}${arc(r, m + R, 1)}V${b - R}${arc(r - R, b, 1)}H${l + R}${arc(l, b - R, 1)}V71`;
      break;
    }
    case 'T':
      d = `M0,${t}H${w}M${w / 2},${t}V102`;
      break;
    case 'U':
      d = `M${l},-2V${b - R}${arc(l + R, b, 0)}H${r - R}${arc(r, b - R, 0)}V-2`;
      break;
    case 'V':
      d = `${diag([l, 0], [w / 2, 102], 0.12)}${diag([r, 0], [w / 2, 102], 0.12)}`;
      break;
    case 'W':
      d = `M${l},-6L${w * 0.28},${b + 4}L${w / 2},22L${w * 0.72},${b + 4}L${r},-6`;
      break;
    case 'Y':
      d = `M${l},-4L${w / 2},52L${r},-4M${w / 2},50V102`;
      break;
    case '-':
      d = `M0,56H${w}`;
      break;
    case '.':
      d = `M${l},${100 - s}V100`;
      break;
    default:
      break;
  }
  return { w, d };
}

/**
 * Lettering as nested clipped SVGs. `y` is the top of the cap line, `cap` the cap height in px,
 * `weight` the stroke in glyph units, `track` the letter spacing in glyph units.
 */
function lettering(text, { x, y, cap, weight = 16, track = 14, fill = PLATINUM, anchor = 'start' }) {
  const k = cap / 100;
  const glyphs = [...text].map((c) => glyph(c, weight));
  const total = glyphs.reduce((sum, g) => sum + g.w, 0) + track * (glyphs.length - 1);
  let gx = anchor === 'middle' ? x - (total * k) / 2 : anchor === 'end' ? x - total * k : x;
  let out = '';
  for (const g of glyphs) {
    if (g.d) {
      out += `<svg x="${n(gx)}" y="${n(y)}" width="${n(g.w * k)}" height="${n(cap)}" viewBox="0 0 ${g.w} 100" overflow="hidden">`
        + `<path d="${g.d}" fill="none" stroke="${fill}" stroke-width="${weight}" stroke-linejoin="miter" stroke-miterlimit="8"/></svg>`;
    }
    gx += (g.w + track) * k;
  }
  return { svg: out, width: total * k };
}

const type = (text, opts) => lettering(text, opts).svg;

// ------------------------------------------------------------------ monogram (Monogram.astro, 64×64)
const LINTEL = [4, 6, 56, 6];
const FACADE = [[9, 16, 8, 42], [28, 12, 8, 46], [47, 16, 8, 42], [17, 30, 11, 5], [36, 41, 11, 5]];

/** Mark centred on cx with its visual top (y = 6 units) at `top`; `height` spans units 6..58. */
function monogram(cx, top, height, facade = PLATINUM, lintel = CRIMSON) {
  const k = height / 52;
  const rect = ([x, y, w, h], fill) =>
    `<rect x="${n(cx + (x - 32) * k)}" y="${n(top + (y - 6) * k)}" width="${n(w * k)}" height="${n(h * k)}" fill="${fill}"/>`;
  return rect(LINTEL, lintel) + FACADE.map((r) => rect(r, facade)).join('');
}

const doc = (body, background = INK) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`
  + `<rect width="${W}" height="${H}" fill="${background}"/>${body}</svg>`;

// ------------------------------------------------------------------ a) HHT / THE CRIMSON ARCHITECT
function posterHHT() {
  const cx = W / 2;
  const mTop = 360;
  const mH = 780;
  const k = mH / 52;
  const left = cx - 28 * k;
  const right = cx + 28 * k;
  const bottom = mTop + mH;

  // drafting construction lines: the "architect" layer behind the mark
  let guides = '';
  const line = (x1, y1, x2, y2, o = 0.5) =>
    `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${TITANIUM}" stroke-opacity="${o}" stroke-width="2.5"/>`;
  for (const u of [6, 12, 58]) guides += line(150, mTop + (u - 6) * k, W - 150, mTop + (u - 6) * k, 0.22);
  for (const u of [4, 9, 28, 36, 55, 60]) guides += line(cx + (u - 32) * k, 230, cx + (u - 32) * k, bottom + 90, 0.16);
  // dimension line under the mark with end ticks
  const dy = bottom + 90;
  guides += line(left, dy, right, dy, 0.55) + line(left, dy - 22, left, dy + 22, 0.55) + line(right, dy - 22, right, dy + 22, 0.55);

  return doc(
    `<rect x="70" y="70" width="${W - 140}" height="${H - 140}" fill="none" stroke="#33333a" stroke-width="3"/>`
    + guides
    + monogram(cx, mTop, mH)
    + type('HHT', { x: cx, y: 1390, cap: 330, weight: 21, track: 22, anchor: 'middle' })
    + `<rect x="${cx - 110}" y="1812" width="220" height="18" fill="${CRIMSON}"/>`
    + type('THE CRIMSON', { x: cx, y: 1918, cap: 104, weight: 14, track: 30, anchor: 'middle' })
    + type('ARCHITECT', { x: cx, y: 2060, cap: 104, weight: 14, track: 46, anchor: 'middle', fill: RED })
    + type('ALWAYS BUILDING. ALWAYS EVOLVING.', { x: cx, y: 2238, cap: 30, weight: 12, track: 22, anchor: 'middle', fill: TITANIUM }),
  );
}

// ------------------------------------------------------------------ b) topographic contours
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Seeded 2D gradient noise. */
function makeNoise(seed) {
  const rand = mulberry32(seed);
  const N = 256;
  const perm = Array.from({ length: N }, (_, i) => i);
  for (let i = N - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }
  const grads = Array.from({ length: N }, () => {
    const a = rand() * Math.PI * 2;
    return [Math.cos(a), Math.sin(a)];
  });
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const dot = (ix, iy, x, y) => {
    const g = grads[perm[(perm[ix & 255] + iy) & 255]];
    return g[0] * (x - ix) + g[1] * (y - iy);
  };
  return (x, y) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const u = fade(x - x0);
    const v = fade(y - y0);
    const a = dot(x0, y0, x, y) * (1 - u) + dot(x0 + 1, y0, x, y) * u;
    const b = dot(x0, y0 + 1, x, y) * (1 - u) + dot(x0 + 1, y0 + 1, x, y) * u;
    return a * (1 - v) + b * v;
  };
}

/** Marching squares for one level, chained into polylines. */
function contour(field, cols, rows, level) {
  const points = new Map(); // edge key → [x, y]
  const links = new Map(); // edge key → connected edge keys
  const edgePoint = (x0, y0, x1, y1) => {
    const key = `${x0},${y0},${x1},${y1}`;
    if (!points.has(key)) {
      const a = field[y0 * cols + x0];
      const b = field[y1 * cols + x1];
      const t = (level - a) / (b - a);
      points.set(key, [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]);
      links.set(key, []);
    }
    return key;
  };
  const connect = (a, b) => {
    links.get(a).push(b);
    links.get(b).push(a);
  };
  for (let y = 0; y < rows - 1; y++) {
    for (let x = 0; x < cols - 1; x++) {
      const v = [
        field[y * cols + x], field[y * cols + x + 1],
        field[(y + 1) * cols + x + 1], field[(y + 1) * cols + x],
      ].map((f) => f > level);
      const crossed = [];
      if (v[0] !== v[1]) crossed.push(edgePoint(x, y, x + 1, y));
      if (v[1] !== v[2]) crossed.push(edgePoint(x + 1, y, x + 1, y + 1));
      if (v[3] !== v[2]) crossed.push(edgePoint(x, y + 1, x + 1, y + 1));
      if (v[0] !== v[3]) crossed.push(edgePoint(x, y, x, y + 1));
      if (crossed.length === 2) connect(crossed[0], crossed[1]);
      else if (crossed.length === 4) {
        connect(crossed[0], crossed[1]);
        connect(crossed[2], crossed[3]);
      }
    }
  }
  const seen = new Set();
  const lines = [];
  const walk = (start) => {
    const line = [];
    let key = start;
    while (key && !seen.has(key)) {
      seen.add(key);
      line.push(points.get(key));
      key = links.get(key).find((next) => !seen.has(next));
    }
    // close loops
    if (line.length > 2 && links.get(start).length === 2) {
      const last = line[line.length - 1];
      if (Math.hypot(last[0] - line[0][0], last[1] - line[0][1]) < 1.6) line.push(line[0]);
    }
    if (line.length > 3) lines.push(line);
  };
  for (const [key, l] of links) if (l.length === 1 && !seen.has(key)) walk(key); // open lines first
  for (const key of links.keys()) if (!seen.has(key)) walk(key);
  return lines;
}

/** Catmull-Rom smoothing over every n-th sample. */
function smoothPath(line, scale, ox, oy, step = 3) {
  const closed = line.length > 3 && line[0] === line[line.length - 1];
  const pts = [];
  for (let i = 0; i < line.length - 1; i += step) pts.push(line[i]);
  if (!closed) pts.push(line[line.length - 1]);
  if (pts.length < 3) return '';
  const P = (i) => {
    const j = closed ? (i + pts.length) % pts.length : Math.max(0, Math.min(pts.length - 1, i));
    return [ox + pts[j][0] * scale, oy + pts[j][1] * scale];
  };
  const count = closed ? pts.length : pts.length - 1;
  let d = `M${n(P(0)[0])},${n(P(0)[1])}`;
  for (let i = 0; i < count; i++) {
    const [p0, p1, p2, p3] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
    d += `C${n(p1[0] + (p2[0] - p0[0]) / 6)},${n(p1[1] + (p2[1] - p0[1]) / 6)} `
      + `${n(p2[0] - (p3[0] - p1[0]) / 6)},${n(p2[1] - (p3[1] - p1[1]) / 6)} ${n(p2[0])},${n(p2[1])}`;
  }
  return closed ? `${d}Z` : d;
}

function posterTopo() {
  const SEED = 1907;
  const noise = makeNoise(SEED);
  const area = { x: 110, y: 110, w: W - 220, h: H - 320 };
  const cell = 4;
  const cols = Math.floor(area.w / cell) + 1;
  const rows = Math.floor(area.h / cell) + 1;
  const field = new Float64Array(cols * rows);
  let min = Infinity;
  let max = -Infinity;
  const fbm = (x, y) => noise(x, y) + noise(x * 2.03 + 11.7, y * 2.03 + 3.1) * 0.42 + noise(x * 4.1 + 5.2, y * 4.1 + 17.9) * 0.1;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const u = (x * cell) / 560;
      const v = (y * cell) / 560;
      const wx = noise(u * 0.8 + 31.4, v * 0.8 + 2.7);
      const wy = noise(u * 0.8 + 7.3, v * 0.8 + 41.2);
      const f = fbm(u + wx * 0.9, v + wy * 0.9);
      field[y * cols + x] = f;
      if (f < min) min = f;
      if (f > max) max = f;
    }
  }
  const LEVELS = 24;
  let paths = '';
  for (let i = 1; i <= LEVELS; i++) {
    const level = min + ((max - min) * i) / (LEVELS + 1) + 1e-6;
    const index = i % 5 === 0;
    const d = contour(field, cols, rows, level).map((l) => smoothPath(l, cell, area.x, area.y)).join('');
    if (!d) continue;
    paths += `<path d="${d}" fill="none" stroke="${index ? RED : CRIMSON}" stroke-width="${index ? 9 : 4.2}" stroke-linecap="round"/>`;
  }
  const fy = H - 150;
  return doc(
    paths
    + `<rect x="${area.x}" y="${area.y}" width="${area.w}" height="${area.h}" fill="none" stroke="${CRIMSON}" stroke-width="3"/>`
    + type('TERRAIN', { x: area.x, y: fy, cap: 52, weight: 13, track: 34, fill: TITANIUM })
    + monogram(area.x + area.w - 40, fy - 12, 74),
  );
}

// ------------------------------------------------------------------ c) BUILD / LEARN / SHIP / REPEAT
function posterBuild() {
  const x = 165;
  const cap = 232;
  const opts = { x, cap, weight: 23, track: 17 };
  const words = ['BUILD', 'LEARN', 'SHIP', 'REPEAT'];
  const y0 = 560;
  const step = 330;
  let body = '';
  let lastWidth = 0;
  words.forEach((word, i) => {
    const l = lettering(word, { ...opts, y: y0 + i * step });
    body += l.svg;
    lastWidth = l.width;
  });
  const dashX = x + lastWidth + 52;
  const dashY = y0 + (words.length - 1) * step + cap - 46;
  body += `<rect x="${n(dashX)}" y="${dashY}" width="${n(W - x - dashX)}" height="46" fill="${CRIMSON}"/>`;
  body += `<rect x="${x}" y="250" width="${W - x * 2}" height="5" fill="#3a3a41"/>`;
  body += type('THE LOOP', { x, y: 305, cap: 52, weight: 13, track: 34, fill: TITANIUM });
  body += `<rect x="${x}" y="${H - 335}" width="${W - x * 2}" height="5" fill="#3a3a41"/>`;
  body += monogram(x + 76, H - 262, 138);
  body += type('HHT', { x: W - x, y: H - 214, cap: 90, weight: 18, track: 24, anchor: 'end' });
  return doc(body);
}

// ------------------------------------------------------------------ render
await mkdir(OUT, { recursive: true });
for (const [name, svg] of [
  ['poster_hht', posterHHT()],
  ['poster_topo', posterTopo()],
  ['poster_build', posterBuild()],
]) {
  const file = join(OUT, `${name}.png`);
  const info = await sharp(Buffer.from(svg)).removeAlpha().png({ compressionLevel: 9 }).toFile(file);
  console.log(`${name}.png ${info.width}x${info.height} ${(info.size / 1024).toFixed(0)} KiB`);
}
