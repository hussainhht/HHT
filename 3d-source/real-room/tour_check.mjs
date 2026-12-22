// Drives the real interface once and saves what a visitor sees: node tour_check.mjs <base> <outdir> [desktop|mobile]
import { chromium, devices } from '@playwright/test';
import fs from 'node:fs';
const [base, out, kind = 'desktop'] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
const context = await browser.newContext(kind === 'mobile' ? { ...devices['Pixel 7'], reducedMotion: 'reduce' } : { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
const page = await context.newPage(); const shot = (n) => page.screenshot({ path: `${out}/${kind}-${n}.png` });
page.on('pageerror', (e) => console.log('PAGEERROR', e.message)); page.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text().slice(0, 300)); });
await page.goto(`${base}/room/`); await page.addStyleTag({ content: 'astro-dev-toolbar{display:none!important}' }); await shot('0-entrance');
await page.getByRole('button', { name: 'Enter 3D Experience' }).click(); await page.waitForSelector('[data-room-state="ready"]', { timeout: 60000 }); await page.waitForTimeout(500); await shot('1-ready');
const open = async (id) => { await page.getByRole('button', { name: 'Objects', exact: true }).click(); await page.locator(`[data-object="${id}"]`).click(); await page.waitForTimeout(900); };
await page.getByRole('button', { name: 'Objects', exact: true }).click(); await shot('2-objects'); await page.keyboard.press('Escape');
for (const id of ['laptop', 'monitor']) { await open(id); await page.waitForTimeout(1500); await shot(`3-${id}`); await page.getByRole('button', { name: 'Back to room' }).first().click(); await page.waitForTimeout(300); }
for (const id of ['bookshelf', 'ps5', 'tablet', 'remote']) { await open(id); await shot(`4-${id}`); await page.keyboard.press('Escape'); }
for (const id of ['desk', 'chair', 'lamp', 'artwork', 'collectibles']) { await open(id); await shot(`5-${id}`); await page.locator('[data-room-caption-close]').click(); }
await page.getByRole('button', { name: 'Guided tour' }).click(); await page.waitForTimeout(500); await shot('6-tour'); await page.keyboard.press('Escape');
await page.getByRole('button', { name: 'Walk around' }).click(); await page.waitForTimeout(900); await shot('7-walk');
await browser.close();
