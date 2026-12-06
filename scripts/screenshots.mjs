#!/usr/bin/env node
/**
 * QA screenshots of a running preview (npm run preview) at 390×844 and 1440×900.
 * Usage: node scripts/screenshots.mjs <outDir> [baseUrl] [route ...]
 * Full-page shots use reduced motion so every reveal is in its final state.
 */
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

const [, , outArg = '.project-memory/QA/screens', baseArg = 'http://localhost:4321/', ...routeArgs] = process.argv;
const out = resolve(outArg);
const base = baseArg.endsWith('/') ? baseArg : `${baseArg}/`;
const routes = routeArgs.length ? routeArgs : ['', 'work/', 'styleguide/'];
const viewports = [
  { name: '390', width: 390, height: 844, mobile: true },
  { name: '1440', width: 1440, height: 900, mobile: false },
];

const slug = (r) => (r.replace(/\/$/, '').replace(/\//g, '_') || 'home');

await mkdir(out, { recursive: true });
const browser = await chromium.launch();
const errors = [];
try {
  for (const vp of viewports) {
    const ctx = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: 1,
      isMobile: vp.mobile,
      hasTouch: vp.mobile,
      reducedMotion: 'reduce',
    });
    for (const r of routes) {
      const page = await ctx.newPage();
      page.on('console', (m) => m.type() === 'error' && errors.push(`${vp.name} /${r}: ${m.text()}`));
      page.on('pageerror', (e) => errors.push(`${vp.name} /${r}: ${e.message}`));
      await page.goto(base + r, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: resolve(out, `${slug(r)}-${vp.name}-fold.png`) });
      await page.screenshot({ path: resolve(out, `${slug(r)}-${vp.name}-full.png`), fullPage: true });
      if (vp.mobile && r === '') {
        await page.click('[data-menu-open]');
        await page.waitForTimeout(200);
        await page.screenshot({ path: resolve(out, `menu-${vp.name}-open.png`) });
      }
      await page.close();
    }
    await ctx.close();
  }
} finally {
  await browser.close();
}
console.log(errors.length ? `Console errors:\n${errors.join('\n')}` : 'No console errors.');
console.log(`Screenshots → ${out}`);
