// Real pages of this site as the resting pictures on the laptop, monitor and tablet.
//   node 3d-source/real-room/capture_screens.mjs http://localhost:4391
import { chromium } from '@playwright/test';
import sharp from 'sharp';
const base = process.argv[2] ?? 'http://localhost:4321', out = 'public/textures/room/';
const browser = await chromium.launch();
const shoot = async (name, path, aspect) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: Math.round(1280 / aspect) }, deviceScaleFactor: 1.6, reducedMotion: 'reduce' });
  await page.goto(`${base}${path}`, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: '::-webkit-scrollbar{display:none} astro-dev-toolbar{display:none!important}' });
  await page.waitForTimeout(600);
  const png = await page.screenshot();
  await sharp(png).resize(2048).png().toFile(`3d-source/real-room/out/t/screen_${name}.png`); // the Blender scene shows the same pages
  await Promise.all([1024, 2048].map((w) => sharp(png).resize(w).webp({ quality: 86 }).toFile(`${out}screen-${name}-${w}.webp`)));
  await page.close();
};
await Promise.all([shoot('laptop', '/?embed=1', 1.6), shoot('monitor', '/work/?embed=1', .5995 / .3405),
  sharp('3d-source/real-room/out/g/tablet.png').resize(1536).png().toFile('3d-source/real-room/out/t/screen_tablet.png'),
  sharp('3d-source/real-room/out/g/tablet.png').resize(1024).webp({ quality: 86 }).toFile(`${out}screen-tablet-1024.webp`)]);
await browser.close();
