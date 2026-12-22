// Which objects answer to the mouse in the opening view, and does a click work: node pick_check.mjs <base>
import { chromium } from '@playwright/test';
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] }); const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }); page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.addInitScript(() => localStorage.setItem('hht-room-settings-v1', JSON.stringify({ preset: 'low', motion: false, adaptive: false, fps: 0 })));
await page.goto(`${process.argv[2]}/room/`); await page.click('[data-room-enter]'); await page.waitForSelector('[data-room-state="ready"]', { timeout: 60000 }); const b = await page.locator('[data-room-render] canvas').boundingBox(); const found = {};
for (let r = 1; r < 9; r++) for (let c = 1; c < 14; c++) { const p = [b.x + b.width * c / 14, b.y + b.height * r / 10]; await page.mouse.move(...p); await page.evaluate(() => new Promise((d) => requestAnimationFrame(() => requestAnimationFrame(d)))); const t = await page.evaluate(() => { const h = document.querySelector('[data-room-hint]'); return h.hidden ? '' : h.textContent; }); if (t) (found[t] ??= []).push([c, r]); }
for (const [k, v] of Object.entries(found)) console.log(k, v.length, JSON.stringify(v[0]));
const chair = Object.entries(found).find(([k]) => /chair/i.test(k)); if (chair) { const [c, r] = chair[1][0]; await page.mouse.click(b.x + b.width * c / 14, b.y + b.height * r / 10); await page.waitForTimeout(300); console.log('after click:', await page.getAttribute('[data-room]', 'data-room-inspect')); }
await browser.close();
