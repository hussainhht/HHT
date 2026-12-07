#!/usr/bin/env node
/** Viewport captures of RREF lab states. PORT env defaults to 4377. */
import { chromium } from '@playwright/test';
import { resolve } from 'node:path';

const out = resolve(process.argv[2] ?? '.project-memory/QA/W-GU');
const browser = await chromium.launch();
const errors = [];
const to = (page, selector, offset = 84) =>
  page.evaluate(
    ([s, o]) => {
      const el = document.querySelector(s);
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - o, behavior: 'instant' });
    },
    [selector, offset],
  );
for (const width of [1440, 390]) {
  const page = await browser.newPage({ viewport: { width, height: width < 700 ? 844 : 900 } });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`http://localhost:${process.env.PORT ?? 4377}/work/linearlab/`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const shot = async (name, selector) => {
    await to(page, selector);
    await page.waitForTimeout(350);
    await page.screenshot({ path: resolve(out, `linearlab-${name}-${width}-fold.png`) });
  };
  await page.getByRole('radio', { name: 'Fractional pivots' }).check();
  for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Next', exact: false }).first().click();
  await shot('stepping', '.ll-player');
  await page.getByRole('radio', { name: 'Two lines' }).check();
  await page.locator('[data-action="next"]').click();
  await shot('plot', width < 700 ? '.ll-plot' : '.ll-out');
  await page.getByRole('radio', { name: 'Infinite' }).check();
  await shot('infinite', '.ll-conclusion');
  await page.locator('.ll-cell').first().fill('3/0');
  await shot('invalid', '.ll-work');
  await page.close();
}
await browser.close();
console.log(errors.length ? errors.join('\n') : 'No console errors.');
