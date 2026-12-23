# Lighthouse lab results

Lighthouse 13.6.0 · Playwright Chromium · local static preview (http://localhost:4442/) · 2026-12-23T14:48:51.285Z

Mobile = Lighthouse default (simulated slow 4G, 4x CPU slowdown). Desktop = Lighthouse desktop preset. Lab numbers, not field data.

| Form | Route | Perf | A11y | BP | SEO | LCP ms | TBT ms | CLS | KB | Audits < 0.9 |
|---|---|---|---|---|---|---|---|---|---|---|
| mobile | `/` | 88 | 100 | 100 | 100 | 3761 | 0 | 0 | 523 | largest-contentful-paint, interactive, unused-css-rules, lcp-discovery-insight, network-dependency-tree-insight, render-blocking-insight |
| mobile | `/work/` | 89 | 100 | 100 | 100 | 3586 | 98 | 0 | 3956 | largest-contentful-paint, max-potential-fid, mainthread-work-breakdown, total-byte-weight, unused-css-rules, forced-reflow-insight, image-delivery-insight, lcp-discovery-insight, network-dependency-tree-insight, render-blocking-insight |
| mobile | `/work/bombing-bad/` | 92 | 100 | 100 | 100 | 3281 | 0 | 0 | 1479 | largest-contentful-paint, mainthread-work-breakdown, unused-css-rules, image-delivery-insight, network-dependency-tree-insight, render-blocking-insight |
| desktop | `/` | 99 | 100 | 100 | 100 | 829 | 0 | 0 | 499 | unused-css-rules, lcp-discovery-insight, network-dependency-tree-insight, render-blocking-insight |
| desktop | `/work/` | 99 | 100 | 100 | 100 | 931 | 0 | 0 | 2693 | total-byte-weight, unused-css-rules, forced-reflow-insight, network-dependency-tree-insight, render-blocking-insight |
| desktop | `/work/bombing-bad/` | 99 | 100 | 100 | 100 | 963 | 0 | 0 | 1462 | unused-css-rules, image-delivery-insight, network-dependency-tree-insight, render-blocking-insight |
