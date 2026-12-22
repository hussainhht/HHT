// Entrance and home page poster: node posters.mjs <base>. The opening view at the best preset, saved as WebP.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import sharp from 'sharp';
const base = process.argv[2]; const view = JSON.parse(fs.readFileSync('public/models/room/manifest.json', 'utf8')).cameras.cam_hero;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] }); const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'reduce' });
await page.addInitScript(() => localStorage.setItem('hht-room-settings-v1', JSON.stringify({ preset: 'ultra', motion: false, adaptive: false })));
await page.goto(`${base}/room/`); await page.click('[data-room-enter]'); await page.waitForSelector('[data-room-state="ready"]', { timeout: 60000 });
await page.addStyleTag({ content: '.room-controls,.room-instructions,.room-message,.site-header,.room-caption,astro-dev-toolbar{display:none!important}' });
await page.evaluate((v) => window.__room.view(v), view); await page.waitForTimeout(1200); const png = await page.screenshot(); await browser.close();
for (const w of [1280, 1920]) { const f = `public/previews/room/poster-${w}.webp`; await sharp(png).resize(w).webp({ quality: 84, effort: 6 }).toFile(f); console.log(f, Math.round(fs.statSync(f).size / 1024), 'KB'); }
