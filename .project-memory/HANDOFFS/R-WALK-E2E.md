# R-WALK-E2E — First-person walk regression spec

**Integration update** · `1b4ec59` turns the child’s two draft cases into one required desktop walkthrough. It uses the authored monitor bearing, native relative mouse movement and a single room load. The walkthrough passed against the `/HHT/` static build. The notes below describe the isolated child branch.

- **Status:** Complete. The spec is wired and type-clean, and it **skips itself** on any build without the walk entry (as at base `1ec3c5f`). It starts asserting the moment `[data-room-walk-button]` exists; set `ROOM_WALK_REQUIRED=1` to turn a missing walk entry into a failure.
- **Files changed:** `tests/e2e/room-walk.spec.ts` (new); this handoff. No production files, configs, models, or assets touched.
- **Decisions:**
  - Native pointer lock only; no simulated lock shim. Verified in headless Chromium: `requestPointerLock()` succeeds and `page.mouse.move` yields real `movementX/Y` deltas.
  - The walk entry is activated from the **keyboard** (pre-position the virtual cursor at viewport centre, focus the button, press Enter) so the first look delta is ours; clicking it injects one large uncontrolled delta. This also pins keyboard operability of the entry.
  - Synthetic Escape does **not** trigger Chromium's own pointer-lock exit in headless, so the controller must handle Escape and call `exitPointerLock()` itself. The spec asserts release; it does not care which path caused it.
  - Aim search is yaw sweeps (±616 px, 28 px steps) at a few pitches, returning to the starting facing when nothing is found; three approach rounds of held `W`. Pitch levels are repeated with both signs because mouse-Y direction is the controller's choice. Constants live at the top of the file.
  - At the spawn point the monitor (~2.9 m) must never be aimable — that is the `~2.1 m` reach negative case. After walking to the desk it must be.
  - Two tests: (1) entry + native lock + full-viewport canvas + WASD/E/Esc instructions + Escape release + no 3D before Enter; (2) reach bound + `E` monitor parity with the orbit UI + Back to room + Exit 3D + classic portfolio link.
- **Tests run:**
  - `npm run check` → **0 errors, 0 warnings, 0 hints** (257 files).
  - `npm run build` → complete.
  - `npx playwright test room-walk --project=desktop` against that build (temporary local config, see environment note) → **2 skipped** (walk entry absent at base), which is the intended pre-integration result.
  - Same with `ROOM_WALK_REQUIRED=1` → **2 failed** with `the walk entry must exist once the controller is integrated`, confirming the guard flips.
  - Search/aim mechanics rehearsed against a standalone mock of the contract (outside the repo): found the monitor in the first approach round at 1.47 m, `E` released capture.
  - Full `npm run test:e2e` / `test:all` not run, per brief (no repo-wide suites).
- **Evidence:** no screenshots (no feature to capture yet); the intentional failure's `test-results/` traces were deleted.
- **Risks / integration contract to confirm:**
  1. `test:e2e`'s `webServer` timed out on this machine: `localhost` resolves to `::1` while `astro preview` binds `127.0.0.1`, so the readiness URL never answers. Validated through a throwaway config on `http://127.0.0.1:<port>/`. Environment issue, not the spec.
  2. Spawn geometry: assumes spawn near the entrance facing across the room with the monitor ≈2.9 m away. If the integrated spawn is within reach of the monitor, test 2's opening assertion needs the spawn or the numbers adjusted.
  3. Aim contract: `[data-room-aim]` must carry the interaction **id** as its attribute value (`monitor`, …), present only when in reach. The spec reads `getAttribute('data-room-aim')`.
  4. After `E`, the spec expects capture released **and** `[data-room-walk="active"]` gone.
  5. Test 2 runs 180 s; it holds W, sweeps, and loads the room twice on a software renderer. Full-suite parallel load may still want a higher timeout.
- **Branch/commit:** `t3/room-walk-e2e`. Commit added with this handoff; see `git log -1`.
