#!/usr/bin/env node
/**
 * Deterministic brand raster assets, rendered from HTML with Playwright (Chromium):
 *   public/og/default.png        1200×630 social card
 *   public/apple-touch-icon.png  180×180
 *   public/favicon.ico           32×32 PNG wrapped in an ICO container
 *
 * Fonts are the same self-hosted OFL files the site ships (read from node_modules).
 * Run: npm run og   (requires `npx playwright install chromium` once)
 */
import { chromium } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// Embedded as data: URLs — setContent() pages are about:blank and cannot read file:// fonts.
const font = async (p) => `data:font/woff2;base64,${(await readFile(resolve(root, 'node_modules', p))).toString('base64')}`;
const FONTS = `
@font-face{font-family:'Archivo';font-weight:100 900;font-stretch:62% 125%;src:url(${await font('@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2')}) format('woff2')}
@font-face{font-family:'Instrument Serif';font-style:italic;font-weight:400;src:url(${await font('@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2')}) format('woff2')}
@font-face{font-family:'JetBrains Mono';font-weight:100 800;src:url(${await font('@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2')}) format('woff2')}
`;

/** Monogram geometry (64-unit grid) — keep in sync with src/components/Monogram.astro. */
const MONOGRAM = ({ orbit = false, fg = '#F5F5F5', accent = '#B91C1C' } = {}) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="${orbit ? '-4 0 72 64' : '0 0 64 64'}" width="100%" height="100%">
  ${
    orbit
      ? `<defs><mask id="k" maskUnits="userSpaceOnUse" x="-4" y="0" width="72" height="64"><rect x="-4" y="0" width="72" height="64" fill="#fff"/>
  <g fill="#000"><rect x="7" y="14" width="12" height="46"/><rect x="26" y="10" width="12" height="50"/><rect x="45" y="14" width="12" height="46"/><rect x="17" y="28" width="11" height="9"/><rect x="36" y="39" width="11" height="9"/></g></mask></defs>
  <ellipse cx="32" cy="38" rx="33" ry="7.5" transform="rotate(-9 32 38)" fill="none" stroke="#A1A1AA" stroke-width=".6" mask="url(#k)"/>`
      : ''
  }
  <rect x="4" y="6" width="56" height="6" fill="${accent}"/>
  <g fill="${fg}"><rect x="9" y="16" width="8" height="42"/><rect x="28" y="12" width="8" height="46"/><rect x="47" y="16" width="8" height="42"/><rect x="17" y="30" width="11" height="5"/><rect x="36" y="41" width="11" height="5"/></g>
  ${orbit ? '<circle cx="63.6" cy="32.4" r="1.6" fill="#EF4444"/>' : ''}
</svg>`;

const page = (body, w, h) => `<!doctype html><html><head><meta charset="utf-8"><style>${FONTS}
*{margin:0;box-sizing:border-box}html,body{width:${w}px;height:${h}px;overflow:hidden;background:#0B0B0D;color:#F5F5F5}
</style></head><body>${body}</body></html>`;

const OG = page(
  `<style>
  .og{position:relative;width:1200px;height:630px;padding:52px 64px 56px;display:grid;grid-template-rows:auto 1fr auto;
    background-image:linear-gradient(rgb(245 245 245/.04) 1px,transparent 1px),linear-gradient(90deg,rgb(245 245 245/.04) 1px,transparent 1px);
    background-size:64px 64px;background-position:-1px -1px}
  .og::after{content:'';position:absolute;inset:0;background:radial-gradient(42% 60% at 84% 46%,rgb(185 28 28/.12),transparent 70%);pointer-events:none}
  .meta{display:flex;align-items:center;gap:14px;font:500 14px 'JetBrains Mono';letter-spacing:.1em;text-transform:uppercase;color:#A1A1AA;position:relative;z-index:1}
  .meta b{color:#EF4444;font-weight:500}.meta .rule{flex:1;height:1px;background:rgb(245 245 245/.12)}
  .text{align-self:center;position:relative;z-index:1;max-width:800px}
  .name{font-family:'Archivo';font-weight:800;font-stretch:125%;font-size:88px;line-height:.88;letter-spacing:-.035em;text-transform:uppercase}
  .role{margin-top:30px;font:700 26px 'Archivo';font-stretch:112%;text-transform:uppercase;letter-spacing:-.005em}
  .slogan{margin-top:10px;font:400 34px 'Instrument Serif';font-style:italic;color:#A1A1AA}
  .slogan em{font-style:italic;color:#F5F5F5}
  .mark{position:absolute;right:74px;top:150px;width:270px;height:240px;z-index:1}
  .bottom{position:relative;z-index:1;display:flex;justify-content:space-between;align-items:end}
  .tb{display:grid;grid-template-columns:repeat(4,auto);border:1px solid rgb(245 245 245/.16);width:max-content;background:#0B0B0D}
  .tb div{padding:10px 16px;border-right:1px solid rgb(245 245 245/.16);font:500 12px 'JetBrains Mono';letter-spacing:.1em;text-transform:uppercase}
  .tb div:last-child{border-right:0}.tb i{display:block;font-style:normal;color:#A1A1AA;font-size:10px;margin-bottom:3px}
  .url{font:500 13px 'JetBrains Mono';letter-spacing:.1em;text-transform:uppercase;color:#A1A1AA}
  </style>
  <div class="og">
    <div class="meta"><b>A-00</b><span>/ Index</span><span class="rule"></span><span>HHT — The Crimson Architect</span></div>
    <div class="text"><div class="name">Hussain<br>Ali Hassan</div>
      <div class="role">Full-Stack Developer</div>
      <div class="slogan">Always <em>building</em>. Always <em>evolving</em>.</div></div>
    <div class="bottom"><div class="tb"><div><i>Sheet</i>Cover</div><div><i>Drawn by</i>H. A. Hassan</div><div><i>Location</i>Bahrain</div><div><i>Coordinates</i>26.07°N 50.55°E</div></div>
      <span class="url">github.com/hussainhht</span></div>
    <div class="mark">${MONOGRAM({ orbit: true })}</div>
  </div>`,
  1200,
  630,
);

const ICON = (size, pad) =>
  page(`<div style="width:${size}px;height:${size}px;padding:${pad}px;background:#0B0B0D">${MONOGRAM()}</div>`, size, size);

/** Wraps a PNG in a single-image ICO container (Vista+ PNG-in-ICO). */
function pngToIco(png, size) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);
  const entry = Buffer.alloc(16);
  entry.writeUInt8(size >= 256 ? 0 : size, 0);
  entry.writeUInt8(size >= 256 ? 0 : size, 1);
  entry.writeUInt8(0, 2);
  entry.writeUInt8(0, 3);
  entry.writeUInt16LE(1, 4);
  entry.writeUInt16LE(32, 6);
  entry.writeUInt32LE(png.length, 8);
  entry.writeUInt32LE(6 + 16, 12);
  return Buffer.concat([header, entry, png]);
}

async function shot(browser, html, w, h) {
  const p = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await p.setContent(html, { waitUntil: 'load' });
  await p.evaluate(async () => {
    await document.fonts.ready;
    return document.fonts.size;
  });
  const buf = await p.screenshot({ type: 'png', omitBackground: false });
  await p.close();
  return buf;
}

const browser = await chromium.launch();
try {
  await mkdir(resolve(root, 'public/og'), { recursive: true });
  await writeFile(resolve(root, 'public/og/default.png'), await shot(browser, OG, 1200, 630));
  await writeFile(resolve(root, 'public/apple-touch-icon.png'), await shot(browser, ICON(180, 26), 180, 180));
  // 32px favicon: render the pixel-grid SVG (public/favicon.svg) at 2×.
  const svg = await readFile(resolve(root, 'public/favicon.svg'), 'utf8');
  const fav = await shot(browser, page(`<div style="width:32px;height:32px">${svg.replace('<svg ', '<svg width="32" height="32" ')}</div>`, 32, 32), 32, 32);
  await writeFile(resolve(root, 'public/favicon.ico'), pngToIco(fav, 32));
  console.log('[og] wrote public/og/default.png, public/apple-touch-icon.png, public/favicon.ico');
} finally {
  await browser.close();
}
