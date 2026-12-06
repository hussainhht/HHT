# HHT.js

## 1. Identity

- VERIFIED — [hussainhht/HHT.js](https://github.com/hussainhht/HHT.js), public, `main` at `fa2bcf3` (37 commits). GitHub created/pushed `2026-10-28` UTC; commit history spans `2026-09-20` to `2026-10-28`. Unarchived; no repo licence detected.
- VERIFIED — No GitHub Pages deployment (`has_pages: false`, homepage unset); includes runnable `index.html` (TodoMVC) and `docs.html` served via Vite (`npm run dev`).

## 2. Purpose

VERIFIED — Zero-dependency educational/production-style UI framework written from scratch for the Reboot01 `mini-framework` assignment (`docs/project.md:2-26`): provides virtual DOM (`createElement`), reconciliation (`render`/`mount`/`unmount`), reactive pub-sub `state`, stable event binding (`on*` + global `on`), and a hash router (`createRouter`), proven with a complete TodoMVC app and documentation portal. Sources: `README.md`, `docs/project.md`, `framework/*.js`.

## 3. Architecture

VERIFIED — Five ES modules under `framework/` (`index.js` re-exports only 7 named functions). Views are pure functions returning vnode objects `{tag, attrs, children}`; `state()` stores notify explicitly subscribed renderers (`state.subscribe(renderApp)`); `render()` diffs the new vnode tree against the `WeakMap`-tracked previous tree and flushes `ref` callbacks post-patch.

`architectureGraph`
```json
{"nodes":[{"id":"api","label":"Public barrel (7 named exports)","layer":"protocol"},{"id":"vdom","label":"createElement & normalizeChildren","layer":"domain"},{"id":"diff","label":"render / patchNode / keyed diff","layer":"domain"},{"id":"events","label":"WeakMap listener pool & on()","layer":"runtime"},{"id":"store","label":"state() pub-sub container","layer":"state"},{"id":"router","label":"Hash createRouter() + 404","layer":"routing"},{"id":"apps","label":"TodoMVC & docs.html","layer":"presentation"}],"edges":[{"from":"api","to":"vdom","label":"createElement"},{"from":"api","to":"diff","label":"render, mount, unmount"},{"from":"api","to":"events","label":"on & on* attrs"},{"from":"api","to":"store","label":"state"},{"from":"api","to":"router","label":"createRouter"},{"from":"store","to":"diff","label":"explicit subscribe(renderApp)"},{"from":"router","to":"store","label":"hashchange updates route state"},{"from":"diff","to":"events","label":"setEventHandler"},{"from":"apps","to":"api","label":"imports framework/index.js"}]}
```

## 4. Tech stack

- VERIFIED — `framework/` has **0 runtime dependencies** (`package.json` only lists runtime `todomvc-app-css ^2.4.3` for the TodoMVC example app and devDep `vite ^7.0.0`). Native ES modules (`"type": "module"`), Node `>=20.19`/`22.12` built-in test runner (`node --test`).
- VERIFIED — Framework footprint: `598` lines / `19,381` bytes uncompressed across 5 files (`dom.js` 13,544 B, `events.js` 2,451 B, `router.js` 1,983 B, `store.js` 1,144 B, `index.js` 259 B).

## 5. Verified features

- Virtual DOM + normalization (nested array flattening, boolean/null omission, unique `key` validation) — `framework/dom.js:22-42,162-173`.
- Reconciler (`render`, `mount`, `unmount`), keyed child reordering (`Element.moveBefore` with `insertBefore` fallback), boolean property syncing (`checked`, `disabled`, `selected`, `muted`), string/object styles + CSS custom properties (`--*`), batched post-commit `ref` cleanups/assignments — `framework/dom.js:75-160,234-404`.
- Stable event attachment (`handlersByElement` WeakMap mutates `record.handler` in-place without re-registering native listeners) + global `on(target, event, handler, options)` returning unsubscribe — `framework/events.js:9-71`.
- Pub-sub `state(init)` (`get`, `set(val | updater)`, immutable subscriber snapshots) — `framework/store.js:1-39`.
- Hash router (`register`, `navigate`, `start`, `getCurrentRoute`, `getCurrentView`, built-in 404) — `framework/router.js:11-79`.
- Full TodoMVC (add, edit on dblclick, toggle, toggle-all, delete, clear completed, hash filters, `localStorage` persistence, light/dark toggle) + interactive `docs.html` portal — `todo/*.js`, `docs.html`.

## 6. Contribution analysis

- VERIFIED — 37/37 commits on `main` (`fa2bcf3`) authored by `hussainali7`, all mapped to `hussainhht` on GitHub (`PROJECT_INVENTORY.json`, `git log`). Zero PRs; solo project.
- VERIFIED — Origin: built for Reboot01 `mini-framework` (`docs/project.md`, initial commit `dc094f8` on `2026-09-20`). Checked cached `make-your-game` (`index.html`, `README.md`) and GitHub repo list: **no evidence** `HHT.js` was imported into `make-your-game` or another cached repo (note `docs/project.md:23` mentions a future "social network project").
- UNVERIFIED — AI involvement: zero `Co-authored-by` trailers or `AGENTS.md`/`CLAUDE.md`; extensive `docs/documentation-audit.md` (`8027bd4`) exists without AI attribution.

## 7. Engineering challenges

- VERIFIED — Eliminating listener churn: re-rendering inline arrow handlers (`onClick: () => ...`) normally detaches/re-attaches DOM listeners every frame; `events.js:12-37` keeps one native wrapper per `(element, attrName)` in a `WeakMap` and swaps `record.handler`.
- VERIFIED — Preserving focus/state on list reorder: `patchKeyedChildren` deletes removed keys first, then uses `parent.moveBefore(node, reference)` when available before falling back to `insertBefore` (`framework/dom.js:268-306`).
- VERIFIED — Safe re-entrant `state.set()` & unmounting: `subscriptions` array is replaced rather than mutated (`store.js:31-35`), and `flushRefs` runs all `ref(null)` cleanups before new `ref(el)` assignments (`dom.js:83-89`).

## 8. Algorithms & logic to port

VERIFIED — **API & reconciliation pattern** (`framework/dom.js:279-306,336-365`, `framework/store.js:13-37`):

```js
import { createElement, render, state, createRouter } from "./framework/index.js";
const count = state(0);
const renderApp = () => render("#app", createElement("button", { onClick: () => count.set(n => n + 1) }, [count.get()]));
count.subscribe(renderApp); renderApp();
```

```text
patchKeyedChildren(el, prev, next):
  map old[key] -> {tree, node}; remove keys absent from nextKeys (releaseRefs first)
  for idx, nextTree in next:
    node = old ? patchNode(el, old.node, old.tree, nextTree) : renderElement(nextTree)
    if el.childNodes[idx] !== node: moveNode(el, node, el.childNodes[idx]) // moveBefore || insertBefore
```

## 9. Visual identity

- VERIFIED — `docs/documentation.css:3-64`: Light (`#f8fafc` bg, `#ffffff` surface, `#14263a` ink, `#0a827b` teal accent) & Dark (`#0a121c` bg, `#0f1b29` surface, `#e8eff6` ink, `#2cc4b3` teal accent), font `Inter, ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`.
- VERIFIED — TodoMVC dark (`todo/theme.css:9-23`): `#16181d` bg, `#22252b` card, `#d9575e` heading, `#e3e3e3` text.

## 10. Assets

VERIFIED — Staged in `C:/Users/hanwd/.t3/hht-research-cache/assets/hht-js/` + `manifest.json` via local Vite + Playwright (`1440×900`): `docs-dark-1440.png`, `docs-light-1440.png`, `todomvc-dark-1440.png`. No repo licence detected.

## 11. Screenshots

VERIFIED — Inspected all 3 Playwright 1440×900 renders (`docs-dark-1440.png`, `docs-light-1440.png`, `todomvc-dark-1440.png`): hero `{ }` orbit diagram, searchable sidebar, and TodoMVC dark mode toggle + strike-through state render cleanly.

## 12. Metrics claims

| Claim | Source | Status | Evidence |
|---|---|---|---|
| Zero framework runtime deps | `README.md:7`, prompt | VERIFIED | `framework/*.js` uses browser DOM/Web APIs only (`package.json` deps = TodoMVC CSS only) |
| 37/37 commits his | Prompt / `PROJECT_INVENTORY.json` | VERIFIED | `git shortlog -sn` = 37 `hussainali7` (`hussainhht`) |
| 153/153 tests passing | `docs/documentation-audit.md:3` | PARTIAL (at `fa2bcf3`) | `node --test`: 157/159 pass, 2 fail (`global-events.test.js:171` mock lacks `passive` support; `rendering.test.js:49` imports missing `todo/demo-app.js`) |

## 13. Portfolio demo opportunities

Embed an interactive "Framework Lab" sandbox running `framework/` live in the browser: users edit a vnode counter/list view and watch highlighted DOM node reuse (keyed vs unkeyed) and WeakMap listener counts update in real time.

## 14. Lessons and open questions

- VERIFIED — Explicit `state.subscribe(renderApp)` keeps the core tiny (598 LOC) and avoids hidden magic, though `docs/documentation-audit.md` shows `README.md` still references removed `todo/demo-app.js`.
- UNVERIFIED — Whether the owner wants `docs.html` + TodoMVC deployed to GitHub Pages or embedded directly in the portfolio bundle.
