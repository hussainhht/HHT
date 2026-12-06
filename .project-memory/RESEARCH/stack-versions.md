# Stack Versions & Compatibility (Verified 2026-12-07)

**Local Runtime (VERIFIED via `node -v`, `npm -v`):** Node `v22.19.0` · npm `10.9.3` (Windows 11).

| Package | Latest | Node Engine | Peer Dependencies |
| :--- | :--- | :--- | :--- |
| `astro` | `7.4.14` | `>=22.23.4` | `@astrojs/markdown-remark ^7.3.0` |
| `@astrojs/react` | `7.1.9` | `>=22.23.4` | `react`/`react-dom`/`@types/react` `^17\|\|^18\|\|^19`, `oxc-transform-react >=0.145 <0.157` |
| `@astrojs/sitemap` | `3.7.7` | — | — |
| `@astrojs/check` | `0.9.12` | — | `typescript ^5.0.0 \|\| ^6.0.0` |
| `react` | `19.3.1` | `>=0.10.0` | — |
| `react-dom` | `19.3.1` | — | `react ^19.3.1` |
| `@types/react` | `19.3.3` | — | — |
| `typescript` | `7.0.2` | `>=16.20.0` | — |
| `three` | `0.187.0` | — | — |
| `@types/three` | `0.187.0` | — | — |
| `gsap` | `3.15.1` | — | — |
| `lenis` | `1.3.30` | — | Optional: `react >=17`, `vue >=3`, `@nuxt/kit >=3` |
| `vitest` | `5.1.2` | `^22.12\|\|^24\|\|>=26` | `vite ^6.4\|\|^7\|\|^8`, `@types/node ^22\|\|>=24` |
| `@playwright/test` | `1.65.2` | `>=20` | — |
| `@axe-core/playwright` | `4.14.1` | `>=22.12.0` | `playwright-core >=1.0.0` |
| `sharp` | `0.35.6` | `>=20.9.0` | — |

*Status: VERIFIED via `npm view <pkg> version peerDependencies engines --json` (and `registry.npmjs.org/sharp/latest`).*

## Node & Peer Compatibility Warnings
- **BLOCKER — Node `22.19.0` vs Astro 7 (`>=22.23.4`):** `astro@7.4.14` and `@astrojs/react@7.1.9` require `node >=22.23.4`. Action: either **upgrade local Node to `>=22.23.4`** (or Node 24 LTS) before scaffold, OR **pin `astro@6.4.8`** (VERIFIED `engines.node: ">=22.12.0"`).
- **Peer mismatch — TypeScript 7 vs `@astrojs/check`:** `@astrojs/check@0.9.12` declares `typescript ^5.0.0 || ^6.0.0`. Pin `typescript@^5.9` or `^6.x` until `@astrojs/check` adds TS 7 peer support.
- All other packages (`vitest`, `@playwright/test`, `@axe-core/playwright`, `sharp`, `react`, `three`, `gsap`, `lenis`) are compatible with Node `22.19.0`.

## Astro 7 Breaking Changes (VERIFIED via astro.build)
- **Node floor:** Raised to `>=22.23.4`.
- **Rust compiler (`oxc` + Lightning CSS):** Strict HTML parsing — no longer auto-corrects unclosed or malformed tags in `.astro` templates.
- **Vite 8 + Rolldown:** Build core upgraded to Vite 8/Rolldown; avoid legacy Vite version pins/overrides.
- **Removals / Graduations:** `@astrojs/db` removed; route caching graduated to stable APIs (not needed for static output).

## GSAP Licensing (VERIFIED via gsap.com / webflow.com)
- **100% free for personal & commercial use** since GSAP v3.13+ (post-Webflow acquisition).
- Includes **ScrollTrigger** and all formerly paid Club plugins (**SplitText**, **ScrollSmoother**, **MorphSVG**, **DrawSVG**, **InertiaPlugin**).
- **License type:** Proprietary Standard "No Charge" GSAP License (not MIT). Restrictions: no competing no-code visual animation builders; keep license notices intact. Fully permitted for a static portfolio.
