// The site's own homepage, as shown on the laptop in the renders.  node 3d-source/about/screen.mjs http://localhost:4391
import { chromium } from '@playwright/test';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.6, reducedMotion: 'reduce' });
await page.goto(`${process.argv[2] ?? 'http://localhost:4391'}/?embed=1`, { waitUntil: 'networkidle' });
await page.addStyleTag({ content: '::-webkit-scrollbar{display:none} astro-dev-toolbar{display:none!important}' });
await page.waitForTimeout(500);
await page.screenshot({ path: '3d-source/about/out/t/screen_laptop.png' });
await browser.close();
