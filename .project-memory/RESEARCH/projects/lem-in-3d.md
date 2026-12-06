# Lem-in 3D (`3d-lim-in-solver`)

## 1. Identity

- VERIFIED — [hussainhht/3d-lim-in-solver](https://github.com/hussainhht/3d-lim-in-solver), public, `main` at `630309b` (86 commits), `origin/livedemo` at `c7bb6c0` (88 commits). GitHub created/pushed `2026-10-28` UTC; team repo history spans `2025-08-13` to `2026-10-28` (mirrored at `l3acler/lem-in`). Unarchived; no repo licence detected.
- VERIFIED — Live demo at [https://hussainhht.github.io/3d-lim-in-solver/](https://hussainhht.github.io/3d-lim-in-solver/) (`livedemo` branch, HTTP 200, title `Lem-in | 3D Ant Colony Solver`).

## 2. Purpose

VERIFIED — Solves the graph ant-colony routing problem (*lem-in*): move all ants from `##start` to `##end` in minimum turns where intermediate rooms hold at most 1 ant and each tunnel carries at most 1 ant per turn. Ships a Go CLI solver, a native Go + `raylib-go` 3D visualizer (`3D/main.go`), and a browser playground (`origin/livedemo`) running the real Go solver via WebAssembly + Web Worker with React Three Fiber playback. Sources: `README.md`, `3D/main.go`, `origin/livedemo:docs/LIVE_DEMO.md`.

## 3. Architecture

VERIFIED — Core solver (`handles/`) exposes `Exportinfo`/`ParseMap`, `Simulate`, and `Verify`. CLI (`main.go`) and native 3D (`3D/main.go`) call `handles` directly. On `origin/livedemo`, `wasm/main.go` exposes `lemInSolve` via `syscall/js`, executed inside an isolated Web Worker (`solver.worker.ts`) and rendered by React Three Fiber (`Colony.tsx`) with an SVG/text fallback.

`architectureGraph`
```json
{"nodes":[{"id":"parser","label":"Map parser & validator","layer":"protocol"},{"id":"solver","label":"BFS + disjoint-set + turn sim","layer":"domain"},{"id":"verifier","label":"Rule verifier & tracks","layer":"domain"},{"id":"cli","label":"Native CLI & raylib-go 3D","layer":"presentation"},{"id":"wasm","label":"Go WASM bridge (lemInSolve)","layer":"protocol"},{"id":"worker","label":"Web Worker + timeout cancel","layer":"runtime"},{"id":"r3f","label":"React + Three.js Colony UI","layer":"presentation"}],"edges":[{"from":"parser","to":"solver","label":"Antsfarm graph"},{"from":"solver","to":"verifier","label":"Result.Paths & Turns"},{"from":"verifier","to":"cli","label":"CLI stdout / 3D replay"},{"from":"solver","to":"wasm","label":"SolveText JSON"},{"from":"wasm","to":"worker","label":"wasm_exec.js + solver.wasm"},{"from":"worker","to":"r3f","label":"BrowserResult payload"}]}
```

## 4. Tech stack

- VERIFIED — Core (`go.mod`): Go `1.24.2`, `github.com/gen2brain/raylib-go/raylib v0.55.1` (purego `raylib.dll` 5.5 + `glfw3.dll` 3.4 on Windows, no cgo).
- VERIFIED — Web demo (`origin/livedemo:web/package.json`): React `19.2.0`, TypeScript `~5.9.3`, Vite `7.2.2`, `three ^0.180.0`, `@react-three/fiber ^9.4.0`, `@react-three/drei ^10.7.7`, `lucide-react ^0.468.0`, Fontsource `@fontsource-variable/dm-sans`, `@fontsource-variable/manrope`, `@fontsource/ibm-plex-mono`.

## 5. Verified features

- Strict lem-in parser (`ants`, `##start`/`##end`, `name x y`, `a-b` links, cycle/duplicate checks) — `handles/exportinfo.go:16-205`.
- Path enumeration, disjoint subset selection, ant distribution, turn simulation — `handles/algorithm.go`, `handles/findbistbath.go`, `handles/moveant.go`.
- Rule verifier (`lemin.Verify`) & per-ant tracks (`Result.Tracks`) — `handles/verify.go:14-100`.
- Native 3D raylib visualizer with orbit camera, play/pause/step, `-check` & `-screenshot` flags — `3D/main.go:350-512`.
- Browser WASM bridge with resource caps (128 KiB, 80 rooms, 160 tunnels, 1,000 ants, 50k queued paths, 256 candidates, 2M backtracks) & abortable Web Worker — `origin/livedemo:handles/browser.go`, `wasm/main.go`, `web/src/workers/solver.worker.ts`.

## 6. Contribution analysis

- VERIFIED — `main` (`630309b`, 86 commits): `hussainali7` 47, `basayed` 20, `Bader Al3foo` 18 + `Bader Alafoo` 1 (19 total). On GitHub API (`main`), `hussainali7` maps to `hussainhht` (6) and `Coder1002` (41 = his, probable alt identity); `origin/livedemo` (`c7bb6c0`, 88 commits) adds 2 commits (`82ddf63`, `c7bb6c0`) by `hussainhht`.
- VERIFIED — Mirror `l3acler/lem-in` (`gh api` contributors): `Coder1002` 41 (his, probable alt identity), `basayed` 20, `l3acler` 19, `hussainhht` 5 (85 commits before README `630309b` + `livedemo`). Zero GitHub PRs on either repo.
- VERIFIED — Areas (`git log --name-only`): `hussainali7` / `hussainhht` owns parser/models/export (`54+24` touches across `handels`/`handles`), native 3D (`3D/` 11), notes/docs (`22`), and 100% of `origin/livedemo` (`web/`, `wasm/`, `docs/LIVE_DEMO.md`); `Bader Al3foo` (`l3acler`) worked on `handels/` (28) & `main.go` (5); `basayed` worked on `handels/` (17), `test/` (15), `result/` (10), `3D/` (4).
- UNVERIFIED — AI involvement: zero `Co-authored-by` trailers and no `AGENTS.md`/`CLAUDE.md` tracked.

## 7. Engineering challenges

- VERIFIED — Disconnected-map safety: native `FindPaths` calls `log.Fatal` when no path exists (`handles/findbistbath.go:15`); `SolveText` pre-runs reachability BFS to return a structured Go error instead of crashing the WASM runtime (`origin/livedemo:handles/browser.go:73-91`).
- VERIFIED — Exponential search protection: enumerating all simple paths + backtracking can blow up on dense graphs; `searchBudget` panics with typed `searchLimit` caught by `recover()`, and the UI terminates the Worker cleanly on timeout/cancel (`origin/livedemo:handles/browser.go:33-59`, `solver.worker.ts`).
- VERIFIED — Module worker + `wasm_exec.js`: Go's classic runtime script cannot use `importScripts` in ES module workers, so `solver.worker.ts` fetches `wasm_exec.js` and imports a temporary `Blob` URL (`web/src/workers/solver.worker.ts:18-28`).

## 8. Algorithms & logic to port

VERIFIED — **Not Edmonds-Karp / Suurballe.** It uses exact simple-path BFS + backtracking over room-disjoint subsets + binary-searched round estimation + greedy turns equalization (`handles/algorithm.go:50-134`, `handles/findbistbath.go:10-223`, `handles/moveant.go:40-78`):

```text
paths = BFS(start, end)                      # queue of partial room slices; no start revisit
overlaps[i][j] = share any intermediate room # excludes start & end
bestSet = backtrack(0..len(paths)-1)         # minimize numberOfRounds(T) via binary search:
                                             #   canDeliver(T) := sum_i max(0, T - (len(P_i)-1) + 1) >= TotalAnts
sort bestPaths by len(Rooms) descending      # UpdatePath moves tail->head; AssignAnts launches 1/path/turn
for remaining > 0: pick path minimizing (len(Rooms) + dist[path]); dist[path]++
while DoneAnts < TotalAnts:
  for each path: move ants forward (EndRoom allows multi-occupancy; intermediate rooms max 1)
  assign 1 waiting ant to each path with dist[path] > 0 (len==1 jumps directly to EndRoom)
```

## 9. Visual identity

- VERIFIED — Live demo (`origin/livedemo:web/src/styles.css:1-13`, `web/src/types.ts:28-35`): Obsidian navy `#080f19`, surface `#0e1824` / `#101c28`, border `#21303e`, text `#c8d4df`, muted `#7e92a5`, signature mint `#6bdfc3`, route palette `["#62dec2", "#e9b666", "#aa98f0", "#74b9f4", "#ef8fab", "#b4d77d"]`. Fonts: `DM Sans Variable`, `Manrope Variable`, `IBM Plex Mono`.
- VERIFIED — Native raylib (`3D/main.go:37-44,374,399-406`): background `rgb(18,18,22)`, start Green, end Red, rooms `rgb(120,200,255)`, 6-color path palette.

## 10. Assets

VERIFIED — Staged in `C:/Users/hanwd/.t3/hht-research-cache/assets/lem-in-3d/` + `manifest.json`: `live-1440.png` (1440×900, 328 KB), `live-390.png` (390×844, 108 KB), `3d-mid.png` (1200×800, 96 KB), `3d-1000-ants.png` (1200×800, 144 KB). No repo licence detected (Fontsource uses OFL).

## 11. Screenshots

VERIFIED — Inspected live Playwright `live-1440.png` (3-panel layout: Map config, Three.js Colony observatory, Telemetry + route cards) and native `3d-mid.png` (raylib HUD + colored tubes + ant spheres).

## 12. Metrics claims

| Claim | Source | Status | Evidence |
|---|---|---|---|
| Go solver compiled to WASM in browser | Prompt / repo | VERIFIED | `origin/livedemo:wasm/main.go`, `web/scripts/build-wasm.mjs` |
| 31 tests passing | `README.md:9` | VERIFIED (32 subtests) | `go test -v ./handles/...` passed 32/32 subtests in 1.81s (`630309b`) |
| 1,000-ant visualization | `README.md:51` | VERIFIED | `test/example07.txt` + `docs/images/3d-1000-ants.png` + `handles/lemin_test.go:43` |
| Team of 3 | Prompt / `PROJECT_INVENTORY.json` | VERIFIED | `hussainali7` (`hussainhht`+`Coder1002`), `basayed`, `Bader Al3foo` (`l3acler`) |

## 13. Portfolio demo opportunities

Reuse `wasm/main.go` + `handles/browser.go` in a Web Worker inside an interactive "Algorithm World" room: let visitors edit `##start`/`##end`/tunnels, watch step-by-step BFS path discovery vs disjoint subset turn-equalization, and compare turn counts live.

## 14. Lessons and open questions

- VERIFIED — Keeping `Result.Turns` as the single source of truth shared by CLI, verifier, native 3D, and WASM avoids visualizer drift.
- UNVERIFIED — Owner confirmation on `Coder1002` identity and publishing/licensing terms for team-authored Go solver files before embedding code directly.
