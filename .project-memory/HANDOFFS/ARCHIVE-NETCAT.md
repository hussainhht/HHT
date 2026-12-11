# Handoff — ARCHIVE-NETCAT (`net-cat` Archive World)

- **Status:** Complete — all type, unit, build (root + `/HHT/` subpath), link, accessibility (`axe-core`), overflow (320px–1920px), interactive, and no-JS fallback checks passed.
- **Branch:** `t3/net-cat-archive-world` (parent commit `100cbfc`)
- **Source verified:** `https://github.com/hussainhht/net-cat` pinned at `f43e0c3` (local clone `$env:TEMP\hht-archive-research\net-cat`).

## Files changed (owned only)
- `src/worlds/net-cat/server.ts` — Deterministic in-memory TypeScript port of `handlers/serverhandler.go`, `handlers/clientHandler.go`, `handlers/models.go`, `handlers/HandleCommand.go`, and `handlers/guiHandler.go` (`:8989`, `maxClients = 10`, username charset `[A-Za-z0-9_-]`, 15-char cap, `Anonymous_N` suffixing, room creation & `DisplayRoomHistory` replay, `/help`, `/who`, `/list`, `/rename`, `/exit`, `/quit`, unknown command handling, and Admin TUI navigation + `Ctrl+D` kick).
- `src/worlds/net-cat/server.test.ts` — 6 Vitest unit tests covering seeded history replay, room isolation, username validation/truncation/duplicate rejection, slash commands, `Anonymous_N` suffixing + 10-client admission cap, and Admin TUI room/user wrap-around + kick.
- `src/worlds/net-cat/view.ts` — Shared pure HTML renderers used at both SSR build time and client hydration so the static no-JS snapshot matches interactive state identically.
- `src/worlds/net-cat/demo.ts` — Client wiring for the two simulated client terminals, quick-command chips, reconnect flow, `+ Spawn Anonymous` cap tester, Admin TUI arrow/Ctrl+D keyboard & click controls, and `DemoFrame` `demo:reset`.
- `src/worlds/net-cat/world.css` — Scoped `[data-world='net-cat']` styles using HHT dark obsidian/graphite tokens, AA-safe terminal accents, responsive stacked mobile command table, and zero overflow down to 320px.
- `src/worlds/net-cat/World.astro` — Archive world wrapped in `<ArchiveProjectLayout project={project}>` with single `<h1>`, NC-00 hero + spec card, NC-01 browser simulation (`DemoFrame` + no-JS fallback), NC-02 `ArchitectureDiagram` + concurrency/locking cards, NC-03 handshake ledger + implemented command table, and NC-04 verified team attribution + metrics.
- `src/content/projects/net-cat.mdx` — Updated verified metadata: `stack: ["Go", "TCP", "gocui"]`, `contribution.team` crediting `@l3acler` (19 commits; mirror `l3acler/Netcat`) and `@basayed` (12 commits), and `world` demo metadata (`hasDemo: true`, `demoKind: simulation`).
- `.project-memory/QA/ARCHIVE-NETCAT/{desktop-1440.png,mobile-390.png,mobile-320.png}` — Visual QA captures.

## Key decisions & source findings
1. **Verified code vs README nuance:** `README.md` lists `/help`, `/who`/`/list`, and `/exit`, while `handlers/HandleCommand.go:34-35, 84-108` also wires `/rename <newName>` (and `/quit` alias) and advertises `/rename` inside `cmdHelp`. Both the simulation and protocol table faithfully document the real implemented code.
2. **Honest concurrency notes:** Noted actual verified mutex structure (`ClientsMutex`, `RoomsMutex`) and real rough edges from the repo: `BroadcastMessage` unlocks `RoomsMutex` before iterating `room.Members` (`models.go:86` slice copy commented out), and `RegisterClient` vs `kickSelectedUser` acquire `ClientsMutex` and `RoomsMutex` in opposite order.
3. **Simulation boundaries:** Explicitly labeled `Browser simulation` (`DemoFrame kind="simulation"` + EvidenceChip + status strip + caption). Opens zero sockets or remote connections, uses synthetic handles (`peer_a`, `peer_b`, `Anonymous`), and avoids any offensive netcat framing or fabricated usage.

## Tests run & results
- `npm run check` (`astro check`): 264 files, **0 errors, 0 warnings, 0 hints**.
- `npm run test` (`vitest run`): **30 test files passed**, **460 passed** (2 skipped), including 6/6 in `src/worlds/net-cat/server.test.ts`.
- `npm run build:subpath` + `npm run check:links:subpath`: built under `BASE_PATH=/HHT`, **0 broken links**.
- `npm run build` + `npm run check:links`: **22 pages** (including `/work/net-cat/index.html`), **1761 internal URLs checked, 0 broken, 0 pending**.
- `E2E_PORT=4372 E2E_PREBUILT=1 npx playwright test tests/e2e/smoke.spec.ts tests/e2e/a11y.spec.ts tests/e2e/layout.spec.ts -g "net-cat"`: **5 passed, 0 failed** (desktop + mobile smoke, desktop + mobile axe-core a11y with 0 serious/critical violations, desktop layout overflow 360–1920px).
- Interactive headless Chromium QA on port `4372`: verified live cross-pane broadcast, `/help`, `+ Spawn Anonymous` up to `10 / 10` + 11th rejection (`Server is full`), Admin TUI kick (`9 / 10` + log line), `DemoFrame` reset (`2 / 10`), `/work/` archive link to `/work/net-cat/`, single `<h1>`, public email only (`h.anwdry@gmail.com`), zero console errors, no-JS fallback + seeded static transcript, and zero horizontal overflow at `320px` (`305 <= 320`) and `390px` (`375 <= 390`).

## Screenshots / evidence
- `.project-memory/QA/ARCHIVE-NETCAT/desktop-1440.png`
- `.project-memory/QA/ARCHIVE-NETCAT/mobile-390.png`
- `.project-memory/QA/ARCHIVE-NETCAT/mobile-320.png`

## Limitations & risks
- The interactive demo is a browser-side TypeScript port rather than a live Go TCP server (static hosting constraint; raw TCP and `gocui` TTY cannot run over static GitHub Pages).
- The shallow local clone at `f43e0c3` contains only the tip commit; per-contributor commit counts (`44 / 77` for `hussainhht`, `19` for `@l3acler`, `12` for `@basayed`) are sourced from `.project-memory/PROJECT_INVENTORY.json` rather than re-counted from full git history.
- Playwright e2e was scoped to `/work/net-cat/` tests rather than the entire 22-route suite to keep run time focused on owned scope.
