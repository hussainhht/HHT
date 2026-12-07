#!/usr/bin/env node
/** Viewport captures of interactive states. PORT env defaults to 4377. */
import { chromium } from '@playwright/test';
import { resolve } from 'node:path';

const out = resolve(process.argv[2] ?? '.project-memory/QA/W-GU');
const browser = await chromium.launch();
const errors = [];
const to = (page, selector, offset) =>
  page.evaluate(
    ([s, o]) => {
      const el = document.querySelector(s);
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - o, behavior: 'instant' });
    },
    [selector, offset],
  );
for (const width of [1440, 390]) {
  const page = await browser.newPage({ viewport: { width, height: width < 700 ? 844 : 900 }, reducedMotion: 'reduce' });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`http://localhost:${process.env.PORT ?? 4377}/work/guidely/`, { waitUntil: 'networkidle' });
  await to(page, '.gx', 0);
  await page.waitForSelector('.gx[data-ready="true"]');
  await page.getByRole('radio', { name: /Webhook signing/ }).click();
  await page.locator('.gx-answer .gx-cite').first().click();
  await to(page, '.gx-answer', 180);
  await page.waitForTimeout(400);
  await page.screenshot({ path: resolve(out, `guidely-cited-${width}-fold.png`) });
  await page.getByRole('radio', { name: /Tokyo cafeteria/ }).click();
  await to(page, '.gx-rail', width < 700 ? 180 : 140);
  await page.waitForTimeout(400);
  await page.screenshot({ path: resolve(out, `guidely-refusal-${width}-fold.png`) });
  await page.close();
}
await browser.close();
console.log(errors.length ? errors.join('\n') : 'No console errors.');
