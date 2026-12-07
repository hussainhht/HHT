#!/usr/bin/env node
/**
 * Viewport-sized QA captures (never full-page) of chosen anchors on a running preview.
 * Usage: node .project-memory/QA/W-GU/shoot.mjs <outDir> <route> <name=css-selector> ...
 * An empty selector (`fold=`) captures the top of the page. PORT env defaults to 4377.
 */
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

const [, , outArg, route, ...targets] = process.argv;
if (!outArg || !route || targets.length === 0) {
  console.error('usage: shoot.mjs <outDir> <route> <name=selector> ...');
  process.exit(1);
}
const out = resolve(outArg);
const base = `http://localhost:${process.env.PORT ?? 4377}/`;
const widths = (process.env.WIDTHS ?? '1440,390').split(',').map(Number);

await mkdir(out, { recursive: true });
const browser = await chromium.launch();
const errors = [];
try {
  for (const width of widths) {
    const mobile = width < 700;
    const ctx = await browser.newContext({
      viewport: { width, height: mobile ? 844 : 900 },
      deviceScaleFactor: 1,
      isMobile: mobile,
      hasTouch: mobile,
      reducedMotion: 'reduce',
    });
    const page = await ctx.newPage();
    page.on('console', (m) => m.type() === 'error' && errors.push(`${width}: ${m.text()}`));
    page.on('pageerror', (e) => errors.push(`${width}: ${e.message}`));
    await page.goto(base + route, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    for (const target of targets) {
      const at = target.indexOf('=');
      const name = target.slice(0, at);
      const selector = target.slice(at + 1);
      if (selector) {
        await page.locator(selector).first().waitFor({ state: 'attached' });
        await page.evaluate((s) => {
          const el = document.querySelector(s);
          if (!el) return;
          const y = el.getBoundingClientRect().top + window.scrollY - 84;
          window.scrollTo({ top: y, behavior: 'instant' });
        }, selector);
        await page.waitForTimeout(500);
      }
      await page.screenshot({ path: resolve(out, `${name}-${width}-fold.png`) });
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    console.log(`${width}px horizontal overflow: ${overflow}`);
    await ctx.close();
  }
} finally {
  await browser.close();
}
console.log(errors.length ? `Console errors:\n${errors.join('\n')}` : 'No console errors.');
