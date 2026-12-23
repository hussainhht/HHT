# Lighthouse lab results

Lighthouse 13.6.0 · Playwright Chromium · local static preview (http://localhost:4391/) · 2026-12-23T03:06:38.677Z

Mobile = Lighthouse default (simulated slow 4G, 4x CPU slowdown). Desktop = Lighthouse desktop preset. Lab numbers, not field data.

| Form | Route | Perf | A11y | BP | SEO | LCP ms | TBT ms | CLS | KB | Audits < 0.9 |
|---|---|---|---|---|---|---|---|---|---|---|
| mobile | `/about/` | 93 | 100 | 100 | 100 | 3078 | 22 | 0 | 482 | largest-contentful-paint, unused-css-rules, image-delivery-insight, network-dependency-tree-insight, render-blocking-insight |
| desktop | `/about/` | 99 | 100 | 100 | 100 | 840 | 0 | 0 | 503 | unused-css-rules, image-delivery-insight, lcp-discovery-insight, network-dependency-tree-insight, render-blocking-insight |
