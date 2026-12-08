#!/usr/bin/env node
/**
 * Four-way visual comparison sheet (BRIEF §22): owner photo · concept · Blender render · browser render.
 *   node 3d-source/scripts/qa/compare.mjs <blender.png> <browser.png> [out.png]
 * The photo and concept are PRIVATE references, so the sheet is written under
 * 3d-source/references/private/comparisons/ (gitignored) unless an explicit out path is given.
 * A public-safe 2-up (Blender · browser) is written next to it with suffix -public.png.
 */
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { resolve, dirname, basename } from 'node:path';

const [blender, browser, outArg] = process.argv.slice(2);
if (!blender || !browser) { console.error('usage: compare.mjs <blender.png> <browser.png> [out.png]'); process.exit(2); }
const priv = resolve('3d-source/references/private');
const out = resolve(outArg ?? `${priv}/comparisons/compare-${new Date().toISOString().slice(0, 10)}.png`);
await mkdir(dirname(out), { recursive: true });
const W = 960, H = 540, PAD = 8, LABEL = 34;
const tiles = [
  ['1 · Owner photo (private)', `${priv}/01-real-workspace.png`],
  ['2 · Concept (private)', `${priv}/02-crimson-room-concept.png`],
  ['3 · Blender Cycles render', resolve(blender)],
  ['4 · Browser render (three.js)', resolve(browser)],
];
const label = (t) => Buffer.from(`<svg width="${W}" height="${LABEL}"><rect width="100%" height="100%" fill="#0b0b0d"/><text x="10" y="23" font-family="Consolas, monospace" font-size="18" fill="#f5f5f5">${t}</text></svg>`);
async function sheet(list, cols, file) {
  const rows = Math.ceil(list.length / cols);
  const comps = [];
  for (const [i, [t, f]] of list.entries()) {
    const x = PAD + (i % cols) * (W + PAD), y = PAD + Math.floor(i / cols) * (H + LABEL + PAD);
    comps.push({ input: label(t), left: x, top: y });
    comps.push({ input: await sharp(f).resize(W, H, { fit: 'contain', background: '#000' }).png().toBuffer(), left: x, top: y + LABEL });
  }
  await sharp({ create: { width: PAD + cols * (W + PAD), height: PAD + rows * (H + LABEL + PAD), channels: 3, background: '#1c1c21' } })
    .composite(comps).png().toFile(file);
  console.log('wrote', file);
}
await sheet(tiles, 2, out);
await sheet(tiles.slice(2), 2, resolve(dirname(blender), `${basename(out, '.png')}-public.png`));
