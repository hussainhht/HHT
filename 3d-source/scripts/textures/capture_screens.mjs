#!/usr/bin/env node
/**
 * Capture the in-room screen textures from OUR OWN built site (no third-party content):
 *   monitor → home page at 1920×1080, laptop → /work/ at 1440×900.
 * Requires a running preview: npx astro preview --port 4391
 *   node 3d-source/scripts/textures/capture_screens.mjs http://localhost:4391/
 * Writes 3d-source/textures/screens/{monitor-home,laptop-github}.png (Blender inputs).
 * WebP size variants for the web runtime are produced by export_atlases.mjs.
 */
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

const base = (process.argv[2] ?? 'http://localhost:4391/').replace(/\/?$/, '/');
const out = resolve('3d-source/textures/screens');
await mkdir(out, { recursive: true });
const shots = [
  { route: '?embed=1', file: 'monitor-home.png', width: 1920, height: 1080, wait: 2500 },
  { route: 'work/?embed=1', file: 'laptop-github.png', width: 1440, height: 900, wait: 1200 },
];
const browser = await chromium.launch();
try {
  for (const s of shots) {
    const page = await browser.newPage({ viewport: { width: s.width, height: s.height }, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
    await page.goto(base + s.route, { waitUntil: 'networkidle' });
    await page.waitForTimeout(s.wait);
    await page.screenshot({ path: resolve(out, s.file) });
    console.log('wrote', s.file);
    await page.close();
  }
} finally {
  await browser.close();
}
