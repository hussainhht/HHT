# ROOM-E2E-ENTRANCE — Adapt room/home E2E to the static entrance design

- **Status:** Integrated on `feature/crimson-room`. The scoped checks below describe the initial test branch.
- **Files changed:** `tests/e2e/room.spec.ts`, `tests/e2e/room-walk.spec.ts`, `tests/e2e/pages/core.spec.ts`; this handoff. No production files, configs, dependencies, or assets touched.
- **Design assertions added:**
  - Home exposes one image link named **Explore the 3D Room**. The old Orrery UI must be absent. On `/room/`, **Enter 3D Experience** is a button.
  - The static entrance poster covers the viewport without horizontal or vertical overflow before entry. The homepage link and the classic portfolio link open at the top, and back and forward still work.
  - No Three/model/runtime request occurs on the home page or the static entrance before entry; no canvas exists.
  - JS-disabled `/room/` keeps the poster and **Back to Classic Portfolio**. The inactive 3D control and duplicated portfolio sections are absent from the accessible page.
  - WebGL-unavailable and no-JS classic links both reach the classic home.
- **Preserved unchanged:** model-failure retry, reduced-motion object/monitor flow, keyboard/touch controls, bookshelf **Education** dialog (University of Bahrain), monitor iframe/embed guard, graphics settings matrix, intro skip and lighting/audio, axe audits, and the fullscreen walkthrough (only its entry/classic selectors changed).
- **Decisions:** Used role/name selectors rather than new implementation attributes so the tests bind to the user-facing contract. The full-viewport/scroll check lives in the existing no-3D test so it runs on both stock Playwright projects without adding a new spec or config.
- **Tests run:** `npx playwright test --list tests/e2e/room.spec.ts tests/e2e/room-walk.spec.ts tests/e2e/pages/core.spec.ts` → 52 tests listed, no parse errors. Scoped `tsc --noEmit` on the three specs → exit 0. No browser suite was run (base is pre-implementation; lead owns integrated browser gates). `npm ci --ignore-scripts` was used only to resolve the existing lockfile for listing/typecheck.
- **Evidence:** Test titles and assertions above; no screenshots generated (no browser run).
- **Branch/commit:** `t3/update-room-e2e-tests`; see `git log -1` for the commit.
