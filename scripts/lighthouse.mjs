#!/usr/bin/env node
/**
 * Lighthouse lab audit of a running static preview (npm run preview / astro preview).
 * Uses Playwright's bundled Chromium (no system Chrome needed) and writes a condensed
 * per-route summary — never the full report — to .project-memory/QA/lighthouse/.
 *
 *   node scripts/lighthouse.mjs [baseUrl] [route ...]
 *   node scripts/lighthouse.mjs http://localhost:4321/ "" work/ work/spatial-network/
 *
 * Both form factors run: mobile (Lighthouse default: Moto G Power emulation, simulated slow 4G,
 * 4x CPU slowdown) and desktop (Lighthouse desktop preset). Scores are lab numbers from a local
 * preview server; production (GitHub Pages CDN, HTTP/2, brotli) is expected to be equal or better.
 */
import { chromium } from '@playwright/test';
import lighthouse from 'lighthouse';
import desktopConfig from 'lighthouse/core/config/desktop-config.js';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const [, , baseArg = 'http://localhost:4321/', ...routeArgs] = process.argv;
const base = baseArg.endsWith('/') ? baseArg : `${baseArg}/`;
const routes = routeArgs.length
  ? routeArgs
  : ['', 'work/', 'about/', 'achievements/', 'contact/', 'playground/', 'work/spatial-network/', 'work/bombing-bad/', 'work/purecut/', 'work/grid-dominion/', 'work/guidely/', 'work/null-pointer-forum/', 'work/devil-patrick/'];
const out = resolve('.project-memory/QA/lighthouse');
const CATEGORIES = ['performance', 'accessibility', 'best-practices', 'seo'];
const port = 9300 + Math.floor(Math.random() * 400);

await mkdir(out, { recursive: true });
const browser = await chromium.launch({ args: [`--remote-debugging-port=${port}`] });
const rows = [];
try {
  for (const formFactor of ['mobile', 'desktop']) {
    for (const route of routes) {
      const url = base + route;
      const flags = { port, output: 'json', logLevel: 'error', onlyCategories: CATEGORIES };
      const result = await lighthouse(url, flags, formFactor === 'desktop' ? desktopConfig : undefined);
      if (!result) throw new Error(`no result for ${url}`);
      const { lhr } = result;
      const audit = (id) => lhr.audits[id]?.numericValue;
      const row = {
        route: `/${route}`,
        formFactor,
        scores: Object.fromEntries(CATEGORIES.map((c) => [c, Math.round((lhr.categories[c]?.score ?? 0) * 100)])),
        lcpMs: Math.round(audit('largest-contentful-paint') ?? 0),
        fcpMs: Math.round(audit('first-contentful-paint') ?? 0),
        tbtMs: Math.round(audit('total-blocking-time') ?? 0),
        cls: Number((audit('cumulative-layout-shift') ?? 0).toFixed(3)),
        speedIndexMs: Math.round(audit('speed-index') ?? 0),
        transferKB: Math.round((audit('total-byte-weight') ?? 0) / 1024),
        failing: Object.values(lhr.audits)
          .filter((a) => a.score !== null && a.score < 0.9 && a.scoreDisplayMode !== 'informative' && a.scoreDisplayMode !== 'manual' && a.scoreDisplayMode !== 'notApplicable')
          .map((a) => a.id)
          .slice(0, 12),
        lighthouseVersion: lhr.lighthouseVersion,
        fetchTime: lhr.fetchTime,
      };
      rows.push(row);
      const s = row.scores;
      console.log(`${formFactor.padEnd(7)} ${row.route.padEnd(30)} P${s.performance} A${s.accessibility} BP${s['best-practices']} SEO${s.seo}  LCP ${row.lcpMs}ms TBT ${row.tbtMs}ms CLS ${row.cls}  ${row.transferKB} KB`);
    }
  }
} finally {
  await browser.close();
}

await writeFile(resolve(out, 'summary.json'), `${JSON.stringify({ base, chromium: chromium.executablePath(), rows }, null, 2)}\n`);
const md = [
  '# Lighthouse lab results',
  '',
  `Lighthouse ${rows[0]?.lighthouseVersion ?? '?'} · Playwright Chromium · local static preview (${base}) · ${new Date().toISOString()}`,
  '',
  'Mobile = Lighthouse default (simulated slow 4G, 4x CPU slowdown). Desktop = Lighthouse desktop preset. Lab numbers, not field data.',
  '',
  '| Form | Route | Perf | A11y | BP | SEO | LCP ms | TBT ms | CLS | KB | Audits < 0.9 |',
  '|---|---|---|---|---|---|---|---|---|---|---|',
  ...rows.map((r) => `| ${r.formFactor} | \`${r.route}\` | ${r.scores.performance} | ${r.scores.accessibility} | ${r.scores['best-practices']} | ${r.scores.seo} | ${r.lcpMs} | ${r.tbtMs} | ${r.cls} | ${r.transferKB} | ${r.failing.join(', ') || '—'} |`),
  '',
].join('\n');
await writeFile(resolve(out, 'summary.md'), md);
console.log(`\n→ ${resolve(out, 'summary.md')}`);
