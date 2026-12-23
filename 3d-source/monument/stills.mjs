/**
 * Photographs of the walk for visits without the live scene (src/components/monument/Still.astro).
 *   node 3d-source/monument/stills.mjs                      every still, both themes and shapes -> public/monument/still/
 *   node 3d-source/monument/stills.mjs sheet <out.jpg> <WxH> <columns> <frames> t[:day] ...   contact sheet for reviewing cameras
 * Needs a real GPU; the software renderer works but takes minutes.
 */
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { createServer } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const server = await createServer({
  root, configFile: false, publicDir: false, logLevel: 'error', cacheDir: resolve(root, 'node_modules/.vite-stills'),
  resolve: { alias: { '@': resolve(root, 'src') } }, server: { port: 4590, host: '127.0.0.1', watch: null }, optimizeDeps: { include: ['three'], entries: [] },
});
await server.listen();
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });

async function open(width, height) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(m.type(), m.text().slice(0, 300)); });
  await page.goto(`${server.resolvedUrls.local[0]}3d-source/monument/stills.html`);
  await page.waitForFunction(() => document.title !== 'loading', null, { timeout: 40000 });
  if ((await page.title()) !== 'ready') throw new Error(await page.title());
  return async (t, day, dawn, frames) => {
    await page.evaluate(([a, b, c, d]) => window.shoot(a, b, c, d), [t, day, dawn, frames]);
    return page.screenshot({ type: 'png' });
  };
}

try {
  if (process.argv[2] === 'sheet') {
    const [out, size, columns, frames, ...views] = process.argv.slice(3);
    await mkdir(dirname(resolve(out)), { recursive: true });
    const [width, height] = size.split('x').map(Number);
    const shoot = await open(width, height);
    const w = Math.min(width, Math.round(1900 / columns));
    const h = Math.round((height * w) / width);
    const tiles = [];
    for (const [i, view] of views.entries()) {
      const [t, day = 0] = view.split(':').map(Number);
      const input = await sharp(await shoot(t, day, 1, +frames)).resize(w, h).toBuffer();
      tiles.push({ input, left: (i % columns) * (w + 6), top: Math.floor(i / columns) * (h + 6) });
    }
    await sharp({ create: { width: columns * (w + 6), height: Math.ceil(views.length / columns) * (h + 6), channels: 3, background: '#fff' } })
      .composite(tiles).jpeg({ quality: 88 }).toFile(out);
  } else {
    const STOPS = { dawn: 0, hero: 0, about: 1.2, 'spatial-network': 2.2, 'devil-patrick': 3.2, 'grid-dominion': 4.2, guidely: 5.2, procurely: 6.2, 'bombing-bad': 7.2, 'more-builds': 8.2, contact: 10 };
    const dir = resolve(root, 'public/monument/still');
    await mkdir(dir, { recursive: true });
    let bytes = 0;
    await Promise.all([['wide', 1600, 1000], ['tall', 780, 1688]].map(async ([shape, width, height]) => {
      const shoot = await open(width, height);
      for (const [stop, t] of Object.entries(STOPS)) {
        for (const [day, theme] of ['dark', 'light'].entries()) {
          const image = sharp(await shoot(t, day, stop === 'dawn' ? 0 : 1, 60));
          const { size } = await image.webp({ quality: 74, effort: 6 }).toFile(resolve(dir, `${stop}-${theme}-${shape}.webp`));
          bytes += size;
        }
      }
    }));
    console.log(`44 stills, ${Math.round(bytes / 1024)} kB`);
  }
} finally {
  await browser.close();
  await server.close();
}
