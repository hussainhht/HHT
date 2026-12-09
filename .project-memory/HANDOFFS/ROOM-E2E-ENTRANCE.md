# ROOM-E2E-ENTRANCE — Adapt room/home E2E to the static entrance design

- **Status:** Complete. Tests are updated for the requested pre-implementation design; the base build intentionally fails the new assertions until the product change lands.
- **Files changed:** `tests/e2e/room.spec.ts`, `tests/e2e/room-walk.spec.ts`, `tests/e2e/pages/core.spec.ts`; this handoff. No production files, configs, dependencies, or assets touched.
- **Design assertions added:**
  - Home and `/room/` expose one image link named **Explore the 3D Room**; the old Orrery selectors (`[data-orrery]`, card/toggle/domain, `.orr__node`) must be absent.
  - `/room/` keeps a full-viewport static entrance: the link box covers the viewport and the page has no horizontal or vertical scroll before entry. Covered on desktop (1440×900) and mobile (390×844) by the stock projects.
  - No Three/model/runtime request occurs on the home page or the static entrance before entry; no canvas exists.
  - JS-disabled `/room/` keeps the entrance plus **Back to Classic Portfolio** but drops the duplicated static portfolio fallback (`[data-room-content]`, University of Bahrain, résumé link).
  - WebGL-unavailable and no-JS classic links both reach the classic home.
- **Preserved unchanged:** model-failure retry, reduced-motion object/monitor flow, keyboard/touch controls, bookshelf **Education** dialog (University of Bahrain), monitor iframe/embed guard, graphics settings matrix, intro skip and lighting/audio, axe audits, and the fullscreen walkthrough (only its entry/classic selectors changed).
- **Decisions:** Used role/name selectors rather than new implementation attributes so the tests bind to the user-facing contract. The full-viewport/scroll check lives in the existing no-3D test so it runs on both stock Playwright projects without adding a new spec or config.
- **Tests run:** `npx playwright test --list tests/e2e/room.spec.ts tests/e2e/room-walk.spec.ts tests/e2e/pages/core.spec.ts` → 52 tests listed, no parse errors. Scoped `tsc --noEmit` on the three specs → exit 0. No browser suite was run (base is pre-implementation; lead owns integrated browser gates). `npm ci --ignore-scripts` was used only to resolve the existing lockfile for listing/typecheck.
- **Evidence:** Test titles and assertions above; no screenshots generated (no browser run).
- **Risks:** The full-viewport/no-scroll assertion assumes the entrance link itself covers the viewport and that the classic link is overlaid rather than placed below the fold. If the implementation instead scrolls to reveal the classic link, relax `vertical` in `expectFullViewportEntrance`. The homepage test assumes the image link contains an `<img>` and that the new entry retains the exact accessible name.
- **Branch/commit:** `t3/update-room-e2e-tests`; see `git log -1` for the commit.
