#!/usr/bin/env node
/** Lists elements wider than the viewport. Usage: node overflow.mjs <route> [width] */
import { chromium } from '@playwright/test';
const [, , route = '', width = '390'] = process.argv;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: Number(width), height: 844 }, reducedMotion: 'reduce' });
await page.goto(`http://localhost:${process.env.PORT ?? 4377}/${route}`, { waitUntil: 'networkidle' });
await page.evaluate(async () => {
  for (let y = 0; y < document.body.scrollHeight; y += 600) {
    window.scrollTo({ top: y, behavior: 'instant' });
    await new Promise((r) => setTimeout(r, 40));
  }
});
await page.waitForTimeout(800);
console.log(
  await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const scroller = (el) => {
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(p).overflowX)) return true;
      }
      return false;
    };
    const out = [];
    for (const el of document.querySelectorAll('main *')) {
      const r = el.getBoundingClientRect();
      if (r.right > vw + 1 && !scroller(el)) out.push(`${el.tagName}.${el.getAttribute('class') ?? ''} right=${Math.round(r.right)} w=${Math.round(r.width)}`);
    }
    return `scrollWidth=${document.documentElement.scrollWidth} vw=${vw}\n` + out.slice(0, 25).join('\n');
  }),
);
await browser.close();
