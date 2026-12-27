# Lighthouse lab results

Lighthouse 13.6.0 · Playwright Chromium · local static preview (http://localhost:4480/) · 2026-12-27T22:36:20.441Z

Mobile = Lighthouse default (simulated slow 4G, 4x CPU slowdown). Desktop = Lighthouse desktop preset. Lab numbers, not field data.

| Form | Route | Perf | A11y | BP | SEO | LCP ms | TBT ms | CLS | KB | Audits < 0.9 |
|---|---|---|---|---|---|---|---|---|---|---|
| mobile | `/` | 88 | 100 | 100 | 100 | 3766 | 32 | 0 | 528 | largest-contentful-paint, interactive, unused-css-rules, lcp-discovery-insight, network-dependency-tree-insight, render-blocking-insight |
| mobile | `/work/` | 89 | 100 | 100 | 100 | 3563 | 84 | 0 | 4154 | first-contentful-paint, largest-contentful-paint, max-potential-fid, mainthread-work-breakdown, total-byte-weight, unused-css-rules, forced-reflow-insight, image-delivery-insight, network-dependency-tree-insight, render-blocking-insight |
| mobile | `/work/purecut/` | 91 | 100 | 100 | 100 | 3234 | 0 | 0.001 | 682 | first-contentful-paint, largest-contentful-paint, unused-css-rules, image-delivery-insight, network-dependency-tree-insight, render-blocking-insight |
| desktop | `/` | 99 | 100 | 100 | 100 | 832 | 0 | 0 | 503 | unused-css-rules, lcp-discovery-insight, network-dependency-tree-insight, render-blocking-insight |
| desktop | `/work/` | 99 | 100 | 100 | 100 | 943 | 0 | 0 | 2777 | total-byte-weight, unused-css-rules, forced-reflow-insight, network-dependency-tree-insight, render-blocking-insight |
| desktop | `/work/purecut/` | 100 | 100 | 100 | 100 | 798 | 0 | 0 | 682 | unused-css-rules, image-delivery-insight, network-dependency-tree-insight, render-blocking-insight |
