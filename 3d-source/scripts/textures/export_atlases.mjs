#!/usr/bin/env node
/**
 * Baked atlases + screen captures → web texture variants (docs/3d-room/asset-contract.md).
 *   node 3d-source/scripts/textures/export_atlases.mjs
 * Reads public/models/room/manifest.json (written by bake_export.py) for the sizes per group/layer,
 * resizes 3d-source/textures/baked/{group}-{layer}.png (Lanczos) and writes
 * public/textures/room/{group}-{layer}-{size}.webp, plus screen-monitor-{1024,2048}.webp and
 * screen-laptop-1024.webp from 3d-source/textures/screens/. Records bytes back into the manifest.
 */
import sharp from 'sharp';
import { mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve, basename } from 'node:path';

const manifestPath = resolve('public/models/room/manifest.json');
const outDir = resolve('public/textures/room');
const bakedDir = resolve('3d-source/textures/baked');
const screensDir = resolve('3d-source/textures/screens');
await mkdir(outDir, { recursive: true });
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
const bytes = {};

async function variant(src, size, out, quality, height, opts = {}) {
  await sharp(src)
    .resize(size, height ?? size, { kernel: 'lanczos3', fit: 'fill' })
    .webp({ quality, effort: 6, smartSubsample: false, ...opts })
    .toFile(out);
  const b = (await stat(out)).size;
  bytes[basename(out)] = b;
  console.log(`${basename(out).padEnd(32)} ${(b / 1024).toFixed(0).padStart(6)} KB`);
}

for (const [group, info] of Object.entries(manifest.bake?.groups ?? {})) {
  for (const [layer, sizes] of [['full', info.sizes], ['base', info.baseSizes ?? info.sizes]]) {
    const src = resolve(bakedDir, `${group}-${layer}.png`);
    if (!existsSync(src)) { console.warn('missing', src); continue; }
    for (const size of sizes) {
      await variant(src, size, resolve(outDir, `${group}-${layer}-${size}.webp`), layer === 'full' ? 98 : 95);
    }
  }
}
const screens = [
  ['monitor-home.png', 'screen-monitor', [1024, 2048], 16 / 9],
  ['laptop-github.png', 'screen-laptop', [1024], 1.6],
];
for (const [file, name, sizes, aspect] of screens) {
  const src = resolve(screensDir, file);
  if (!existsSync(src)) { console.warn('missing', src); continue; }
  for (const w of sizes) await variant(src, w, resolve(outDir, `${name}-${w}.webp`), 86, Math.round(w / aspect));
}
const extSrc = resolve(bakedDir, 'exterior-city.png');
if (existsSync(extSrc)) {
  await variant(extSrc, 1024, resolve(outDir, 'exterior-city-1024.webp'), 86, 512);
}
const posterSrc = resolve('docs/3d-room/renders/final-cam_hero.png');
if (existsSync(posterSrc)) {
  const prevDir = resolve('public/previews/room');
  await mkdir(prevDir, { recursive: true });
  for (const w of [1280, 1920]) {
    await variant(posterSrc, w, resolve(prevDir, `poster-${w}.webp`), 88, Math.round(w * 9 / 16));
  }
}
manifest.bake = { ...manifest.bake, bytes };
await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
const total = Object.values(bytes).reduce((a, b) => a + b, 0);
console.log(`total ${(total / 1e6).toFixed(2)} MB across ${Object.keys(bytes).length} files`);
