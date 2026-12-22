// Browser views of the room: node shots.mjs <base> <outdir> <preset> [name,name...] [mode] [WxH] [mobile]
import { chromium } from '@playwright/test';
import fs from 'node:fs';
const [base, out, preset = 'high', names = 'hero', mode = 'purple', size = '1600x900', mobile] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number); fs.mkdirSync(out, { recursive: true });
const views = JSON.parse(fs.readFileSync('3d-source/real-room/out/views.json', 'utf8'));
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: 'reduce', ...(mobile ? { hasTouch: true, isMobile: true } : {}) });
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(m.type(), m.text().slice(0, 700)); }); page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.addInitScript((p) => { localStorage.setItem('hht-room-settings-v1', JSON.stringify({ preset: p, motion: false, adaptive: false })); }, preset);
await page.goto(`${base}/room/`, { waitUntil: 'load' });
await page.click('[data-room-enter]');
await page.waitForFunction(() => ['ready', 'fallback'].includes(document.querySelector('[data-room]').dataset.roomState), null, { timeout: 60000 });
const attrs = await page.evaluate(() => { const r = document.querySelector('[data-room]'); return { ...r.dataset, message: r.querySelector('[data-room-message]').textContent }; });
console.log(JSON.stringify(Object.fromEntries(Object.entries(attrs).filter(([k]) => /State|Material|Tex|Triangles|Env|Passes|Mode|Lightmaps|Surfaces|message|Preset|Pr$/.test(k)))));
if (attrs.roomState !== 'ready') { await browser.close(); process.exit(1); }
await page.addStyleTag({ content: '.room-controls,.room-instructions,.room-message,.site-header,.room-caption,astro-dev-toolbar{display:none!important}' });
for (const m of mode.split(',')) {
  if (m !== 'purple') { await page.evaluate((k) => document.querySelector(`[data-room-mode-button="${k}"]`).click(), m); await page.waitForTimeout(500); }
  for (const n of names.split(',')) {
    const [cam] = n.split('@');
    await page.evaluate((c) => window.__room.view(c), views[cam] ?? `cam_${cam}`); await page.waitForTimeout(700);
    await page.screenshot({ path: `${out}/${n}${m === 'purple' ? '' : '-' + m}.png` });
  }
}
console.log('draws', await page.evaluate(() => document.querySelector('[data-room]').dataset.roomDrawCalls));
await browser.close();
