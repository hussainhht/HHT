# Lighthouse lab results

Lighthouse 13.6.0 · Playwright Chromium · local static preview (http://localhost:4377/) · 2026-12-22T22:34:07.350Z

Mobile = Lighthouse default (simulated slow 4G, 4x CPU slowdown). Desktop = Lighthouse desktop preset. Lab numbers, not field data.

| Form | Route | Perf | A11y | BP | SEO | LCP ms | TBT ms | CLS | KB | Audits < 0.9 |
|---|---|---|---|---|---|---|---|---|---|---|
| mobile | `/work/` | 90 | 100 | 100 | 100 | 3474 | 90 | 0 | 2845 | largest-contentful-paint, max-potential-fid, mainthread-work-breakdown, total-byte-weight, unused-css-rules, forced-reflow-insight, network-dependency-tree-insight, render-blocking-insight |
| desktop | `/work/` | 99 | 100 | 100 | 100 | 876 | 0 | 0 | 2283 | unused-css-rules, forced-reflow-insight, network-dependency-tree-insight, render-blocking-insight |
