# Bombing Bad (repo `bomberman-dom`)

The repo was found on 2026-12-23 at https://github.com/hussainhht/bomberman-dom (this replaces the earlier "NOT FOUND" note).

Evidence cut: `main` at `3e5f276`. Paths below are relative to that repo unless they start with `.project-memory/`. **VERIFIED** = read in code or git, or run. **UNVERIFIED** = claimed only, or not provable from the repo. Raw `git blame` overstates some ownership here; read section 3 before quoting a percentage.

## 1. Identity

- VERIFIED — Bombing Bad is a Breaking Bad-themed Bomberman for 2–4 players, built for Reboot01's `bomberman-dom` assignment and drawn only with DOM and CSS on the Rel3c mini-framework, with no canvas or WebGL (`README.md:3-5`, `AGENTS.md`).
- VERIFIED — The full game runs an authoritative Node + WebSocket server on a LAN; the public GitHub Pages build runs the match in the browser against three bots (`src/client/local/mode.ts:1`, `src/client/app.ts:64`).
- VERIFIED — First commit 2026-10-08 (`9ffafb9`, Bader); last 2026-12-23 12:19 +03 (`3e5f276`, Hussain). 111 commits, 97 without merges.
- VERIFIED — Primary repo is Reboot01 Gitea `learn.reboot01.com/git/balafoo/bomberman-dom` (`package.json` `repository`); GitHub is a public mirror created 2026-12-23, not a fork, no licence, no description (`gh repo view`).
- VERIFIED — Live: https://hussainhht.github.io/bomberman-dom/ returns 200; "Publish browser game" workflow succeeded 2026-12-23 09:21Z (`gh run list`, `.github/workflows/pages.yml`). I did not play it in a browser.

## 2. Team

- VERIFIED (README) — Bader Alafoo (project lead) · Qasim Alnashaba (commits as `qalnasha`) · Hussain Ali (`README.md` "Project Origin", "Team & Ownership"). Hussain's git identities: `hussainali7`, `HUSSAIN ALI` (merges only).

| Commits on `main` | Bader | Hussain | Qasim |
|---|---:|---:|---:|
| Non-merge | 50 | 39 | 8 |
| Merge | 5 | 6 | 3 |

VERIFIED — `git log --no-merges --numstat`, excluding lockfile, images, fonts, `assets/`, `public/assets/` and `docs/technical/evidence`. A "touch" is one file in one commit. Lines include rewrites, moves and copies.

| Area | Bader touches (+/−) | Hussain touches (+/−) | Qasim touches (+/−) |
|---|---|---|---|
| src/server | 8 (+847/−15) | 61 (+3320/−577) | 7 (+64/−13) |
| src/game | 4 (+1197/−36) | 10 (+908/−81) | 12 (+996/−151) |
| src/client | 114 (+8194/−428) | 227 (+10343/−5156) | 45 (+1028/−122) |
| src/shared | 2 (+111/−18) | 37 (+1628/−91) | 5 (+38/−8) |
| tests | 50 (+6371/−55) | 188 (+14480/−1732) | 39 (+1540/−220) |
| docs | 157 (+16508/−2727) | 225 (+13712/−1231) | 36 (+1163/−128) |

VERIFIED — `git blame --line-porcelain` on all of `src/` at `3e5f276` (20,849 lines, CSS included): Hussain 11,810 · Bader 7,590 · Qasim 1,449.

Corrections before using those numbers:
- VERIFIED — Copy commits credit Hussain with others' code: `a1b1dc7` copied Qasim's `src/game/{map,seedGen,movement,movementSnapshot}.ts` and Bader's input files; `bfa51af` ("merge main into backend-start", one parent) copied Bader's files. Blame still shows Hussain on `src/game/map.ts` (120/149), `seedGen.ts` (14/14), part of `input/rel3c.ts`, and `shared/protocol/common.ts` (80 lines, a TS conversion of Bader's `common.mjs`). Also recorded in `reports/PROJECT_RECOVERY_AUDIT.md` §5.
- VERIFIED — About 950 of his lines sit in files no runtime entry imports: `server/{connections,matches,movement-match,rule-session,authoritative-delivery}.ts`, `shared/protocol/{authority,connection}.ts`, `client/network/authoritative.ts`, `shared/types.ts` (import walk from both `main.ts` files; `game/{map,seedGen}.ts` are also dead).
- VERIFIED — `server/websocket.ts` (480/487) and `server/rooms.ts` (556/571) are mostly the retired `/ws/lobby` stack; the live `/ws` path takes only `createGameWebSocketServer` from `websocket.ts` (`src/server/application.ts:9,146`). `docs/technical/HUSSAIN_NETWORKING.md:1-15` confirms the preview route was retired on 2026-11-30.

## 3. What Hussain personally built

"Authored" = his git identity, non-merge commits. Where a commit has a Claude trailer it is marked **[AI co-authored]**.

### Server and WebSocket rooms
- VERIFIED — Started the server: project setup, HTTP health check, first room management (`87cf7ab`, `2a71575`, `4e4ee79`, `3303748`), then WebSocket server, server-issued UUIDs, nickname join, rematch name claims, admission (`af97975`, `be5c81b`, `8d02ab7`, `35a2389`, `18808fc`, `3b9da64`). Much of this first stack is now legacy (see above).
- VERIFIED — **The live orchestrator was started by Bader** (`0478334`), not Hussain. `src/server/orchestrator.ts` blame: Hussain 582 of 1,230, Bader 613, Qasim 35. His largest later parts: pause voting (`1b59170`, 285 lines), fixed-step/scheduling rework (`34bb5f9`, 174), 20 s wait, heartbeat wiring and random seeds (`616d3f8`, `1b8d42c`, 78 together) **[AI co-authored]**.
- VERIFIED — Authored the fixed 60 Hz scheduler with bounded catch-up, `src/server/fixed-step.ts` (153/153, `34bb5f9`).
- VERIFIED — Authored the lobby walking stepper (`server/lobby-movement.ts` 124/125) and room codes (`room-codes.ts` 10/10).

### Protocol validation
- VERIFIED — All of `src/shared/` blames 1,528 of 1,566 to him, including `protocol/{game,room,join,lobby-controls,pause,chat,clock}.ts`. The common envelope check used by every message (`protocol/common.ts`) originated with Bader (see copy correction). Some validators (`authority.ts`, `connection.ts`) are dead code.

### Chat
- VERIFIED — Authored chat validation, history and a token-bucket limit (3 burst, 1 per 2 s): `server/chat.ts` 34/34, `shared/chat.ts` 32/32 (`9415660`, `7e8678c`). Put onto the live path via `ee07e32` (unmerged `feat/lopy`) then `8dde15b` (`orchestrator.ts:250,739`).
- VERIFIED — Authored the in-game chat panel, `screens/room-chat.ts` 237/237 (`3d39fca`).

### Heartbeat
- VERIFIED — Module `server/heartbeat.ts` 73/73 is his (`016cf78`). It was only connected to the live server on 2026-12-23 in `1b8d42c` **[AI co-authored]** (`orchestrator.ts:219-229`).

### Lobby (restaurant), entry UI, lobby art
- VERIFIED — Built the walkable Los Pollos lobby and its fit-to-screen layout: `lobby-world.ts` 113/116, `lobby-art.ts` 93/93, `lobby-presentation.ts` 119/119, `shared/lobby-world.ts` 82/87 (`f4f8f9e`, `400d171`, `8dde15b`). `lobby.ts` 121/154. `8dde15b` ("recover/restaurant-lobby") re-lands his own unmerged `ae43289`, not a teammate's work.
- VERIFIED — Entry screen `entry.ts` 140/176, `entry.css` 89/89; a large part of both is from `1b8d42c` **[AI co-authored]**; Bader wrote the first version (`b08113c`).
- VERIFIED — Committed the 54-PNG lobby art pack (`400d171`; `assets/source/environments/lobby-pack/README.md`). UNVERIFIED — who or what drew it; see section 4.

### Map art
- VERIFIED — README gives Hussain "map & lobby art", but the live arena pieces (`public/assets/arena/{super_meth_lab,desert_rv}`) were generated by **Bader** with a web AI image agent (`assets/source/environments/map-pieces-*/SOURCE.md:4`). Hussain's map samples are labelled review samples, not production (`assets/source/hussain/SOURCE_RECORD.md:11`). **Do not credit him with the arena map art.**

### Clock sync, pause, menus, HUD
- VERIFIED — Authored clock sync `client/network/clock.ts` 202/202 (`c0e3807`); pause voting `shared/protocol/pause.ts` 104/104 and `arena/pause-client.ts` 120/120, settings and key remapping `input/settings.ts` 182/182 (`1b59170`); in-game menu `arena-menu.ts` 227/227, results `arena-results.ts` 137/137, stage layout `arena-stage.ts` 110/110 (`3d39fca`, `1b59170`); player collision `game/player-collision.ts` 164/164 (`3d39fca`).

### Game rules — not his area
- VERIFIED — `game/match.ts` blame: Bader 660, Qasim 248, Hussain 115. `game/movement.ts`: Qasim 377, Hussain 89. **Do not credit him with bombs, explosions, power-ups or map generation.**

### Replay and performance
- VERIFIED (git) — Commits under his identity moved replay capture and playback into Web Workers and added sparse scene updates: `9732008`, `34bb5f9`, `c0c707e` (`worker-capture.ts` 207/207, `worker-player.ts` 229/229, `capture-worker.ts`, `playback-worker.ts`, `scene-equality.ts`). The replay system's first version is Bader's (`ac83822`; `capture.ts`, `player.ts`, `view.ts` still mostly Bader).
- **CONFLICT** — `reports/REPLAY_PERFORMANCE_FIX.md` and `PERFORMANCE_PHASE_2.md` name **Bader as owner** of the performance gate with Hussain as reviewer, while the commits are Hussain's. UNVERIFIED who directed the work; ask the owner before using it as a headline contribution.

### Browser-only version, 2026-12-23
- VERIFIED — Authored in one commit, `3e5f276` (23 files, +704/−51, no AI trailer): bots `local/bots.ts`, lobby crew `local/lobby.ts`, Arabic/English bot chat `local/chat.ts`, socket stand-in `local/connection.ts` (all 100% his), GitHub Pages workflow, 3 test files.

### Merges
- VERIFIED — His 6 merge commits (e.g. PR #5 `7894bd2` bringing in Bader's arena, PR #10 `169291e`, `0c0ae5d`) are integration, not authorship.

## 4. AI involvement

- VERIFIED — Four commits carry Claude trailers, all Hussain's: `1b8d42c`, `616d3f8`, `f6bb11e` (Claude Opus 5.6) and merge `0c0ae5d` (Claude Sonnet 5.5). They cover sound, invite links, effects, entry screen, heartbeat wiring, random seeds, 20 s wait, README cleanup; about 850 surviving `src/` lines.
- VERIFIED (record) — Further evidence AI agents worked in his clone: `reports/PROJECT_RECOVERY_AUDIT.md:178,188` notes Codex and T3 Code ran there, including hidden `refs/codex/*`; `docs/technical/HUSSAIN_NETWORKING.md:41` is written as an agent record ("under the user's C1–C11 request"). The repo has an `AGENTS.md`. UNVERIFIED — how much of the untrailered code was AI-written. The absence of a trailer is not evidence of hand-writing.
- VERIFIED — Character art (the whole live roster work): generated with `image_gen.imagegen`, owner Bader (`docs/art/ASSETS.md` table ~480-500; `assets/source/players/*/SOURCE.md`).
- VERIFIED — Arena map pieces: web AI image agent, by Bader (tool "to record"; one upload's filename suggests Gemini, `map-pieces-super_meth_lab-v1/SOURCE.md:47`).
- VERIFIED — Hussain's 2026-10-27 map/restaurant/RV samples: `image_gen.imagegen` (`assets/source/hussain/SOURCE_RECORD.md`); historical, not live.
- VERIFIED — Lobby pack: five raster originals from "built-in image generation", other pieces procedural/vector (`lobby-pack/sources/ART_DIRECTION.md:5`). UNVERIFIED — tool name and who ran it (Hussain committed it).
- VERIFIED — Bomb, flame, warning target, entry background, favicon: SVG made with Claude in Hussain's commit (`docs/art/ASSETS.md:519-537`).
- VERIFIED — Power-up sprites are script-drawn placeholders, owner Qasim (`docs/art/ASSETS.md` power-ups rows). Sound is synthesised in code, no audio files (`client/audio/sound.ts`, `1b8d42c`).
- Suggested chip: **Team · AI-ASSISTED** — "Team-built with AI coding assistance; character and map art AI-generated."

## 5. How it works

### One bomb, key press to another player's screen (LAN build)
1. VERIFIED — `keydown` Space; auto-repeat ignored; calls `bomb()` (`client/input/controller.ts:182-184`, binding `input/settings.ts:28`).
2. VERIFIED — Sends `player:bomb {protocolVersion:1, requestId, matchId, payload:{}}`, once. No position or player id, no local prediction (`input/boundary.ts:76-93`). Client caps messages at 8,192 bytes (`network/connection.ts:26`).
3. VERIFIED — Server: heartbeat gate and receipt time, envelope parse (`orchestrator.ts:260-265,319`); `maxPayload` 8,192 (`websocket.ts:59`).
4. VERIFIED — `handlePlayerBomb` checks match and pause, drops a duplicate `playerId:requestId`, queues (32 pending max per player) (`orchestrator.ts:954-977`).
5. VERIFIED — Fixed step: `onMatchTick` takes inputs received before the step's start and calls pure `stepMatch` (`orchestrator.ts:1046-1051`).
6. VERIFIED — Rules check alive, capacity and cell, then place on the post-movement tile with `explodeAtMs = now + 3000` (`game/match.ts:552-660`). Private `request:result` goes back (`orchestrator.ts:1076-1095`).
7. VERIFIED — Publish when `tick % 3 == 0` (20 Hz) or immediately on an important change or transition (`orchestrator.ts:206,1099`). `game:update {roomId, matchId, seq, tick, matchTimeMs, serverTimeMs, payload:{state, transitions, pause, pauseRevision}}` is a full snapshot, stringified once for the room (`:308-316,1104-1134`).
8. VERIFIED — At 3,000 ms the step builds flame cells and a `detonation` transition; flames live 500 ms (`match.ts:682-797`).
9. VERIFIED — Other client: `session/lifecycle.ts:425` → `AuthoritativeMatchConsumer.applyGameUpdate` rejects stale `seq`, marks gaps (`arena/match-consumer.ts:303-350`) → flames replaced from the snapshot (`:428-433`).
10. VERIFIED — Next animation frame: flames expanded one entity per cell, keyed diff patches the DOM, explosion sound and arena shake (`match-consumer.ts:585-593`, `client/app.ts:500-506`).

- VERIFIED — Prediction/interpolation: only the local player's movement is predicted (150 ms horizon, ≤100 ms correction blend); other players are interpolated 50 ms behind along the server's path points so they don't cut corners; bombs and flames are neither (`arena/movement-sync.ts:48-51,539`).
- VERIFIED — Bombs are never resent: the client has no retry, repeat keydowns are ignored, `docs/technical/MESSAGES.md:258` sets the rule and `README.md` "Key Engineering Choices" gives the reason: a resend could place a second bomb after jitter or reconnect. (Movement, by contrast, is re-sent every 100 ms and expires after 500 ms: `controller.ts:124`, `game/movementSnapshot.ts:23`.)

### Two clocks
- VERIFIED — `serverTimeMs` is the server's monotonic `performance.now()` for lobby waits, countdown, chat limit, pause votes and room expiry. `matchTimeMs` is `round(tick × 1000/60)` and only advances when a step runs (`match.ts:420`). Overload discards wall debt beyond 60 steps without advancing game time (`server/fixed-step.ts:1-40`).
- VERIFIED — The browser estimates server time with a four-timestamp `clock:ping/pong`, keeping the lowest round trip of the last 8 samples; display only (`client/network/clock.ts`).

### Map generation
- VERIFIED — Two random 32-bit seeds per match (`orchestrator.ts:987-993`); a small mulberry32-style PRNG (`match.ts:158-166`); walls on the border and every even/even cell (`:137-140`); crates at 0.7 density, skipping each corner and two cells along both arms (`:130-135,357-368`). Spawn order: top-left, bottom-right, top-right, bottom-left (`:99-106`). Same seed gives the same layout and drops.

### Chain reactions
- VERIFIED — Breadth-first queue over due bombs plus bombs already in flame; rays use a snapshot of bombs and crates taken before the explosion, so simultaneous blasts don't dig through two crates; a bomb or crate stops a ray and a hit bomb joins the queue in the same step (`match.ts:682-797`).

### Browser-only version
- VERIFIED — `createLocalConnection` implements the same `BrowserConnection` interface as the socket, so prediction, replay and results code are unchanged (`client/local/connection.ts:19-20`, `app.ts:64`). **It runs on the main thread, not in a worker**: `requestAnimationFrame` loop, `queueMicrotask` for sends, the same `stepMatch` at 60 Hz, catch-up capped at 100 ms per frame (`connection.ts:141-188,213-218`). Only replay uses workers. Pause is instant (no vote).
- VERIFIED — Bots (`local/bots.ts`): replan every 4th tick (about 15 Hz). Danger map = current flames plus the blast cells of every bomb and warning, ignoring fuse time. Breadth-first search over free tiles; in danger, take the nearest safe cell; otherwise score pickups (+9, poison −15), crates (+4), an enemy in blast line (+8), minus distance. A bomb is placed only if a safe cell outside its own blast is reachable within 5 steps. Inputs go through the same `stepMatch`.
- VERIFIED — There is **no artificial reaction delay** beyond the 4-tick cadence. Do not claim one.
- VERIFIED — Bot chat is rule-based regular expressions, not an AI model (`local/chat.ts`). A named bot (Jesse, Hank, Gus; Latin or Arabic spelling) replies, else they rotate; Arabic script gets an Arabic reply; keyword groups cover greeting, "where are you" (from real position), lives, map, ready, laughter, GG, bombs; otherwise a rotating fallback. Replies come 850–1,210 ms later and only the latest of a burst is answered (`connection.ts:61-83`).

### Replay
- VERIFIED — Each accepted publication is posted to a capture Worker that applies it to a separate Rel3c app and records the actions (`replay/worker-capture.ts`, `capture-worker.ts`); at `game:end` it exports and validates the recording to a Blob. "Watch Replay" sends it to a playback Worker that steps the recording and returns frames, paced by match times, with no server (`worker-player.ts`, `playback-worker.ts`, `overlay.ts:64`). It records state changes, not video. Limits 64 MiB / 100,000 actions (`replay/types.ts`).

## 6. Numbers

- VERIFIED (run 2026-12-23, Node 24.21.0, npm 11.16.0, Windows 11, on a copy) — `npm ci` passes (Rel3c over HTTPS via a one-command override). **`npm run check` exit 0; `npm test` 764/764 pass, 0 fail, about 24 s.** `npm run check:pieces` and `npm run build:pages` pass.
- VERIFIED — Same copy **without** `assets/source`: `check` fails (exit 2) and tests are 618 pass / 18 fail of 636, because runtime code imports `assets/source/players/*/preview-metadata.json`. The build depends on the art source folder.
- VERIFIED — `README.md` still says 759/759 across 82 files; HEAD has 85 `*.test.ts` files. Use 764 / 85.
- VERIFIED — TypeScript: `src/` 119 files, 19,130 lines; `tests/` 92 `.ts` files, 18,497 lines.
- VERIFIED — Live `/ws` message types: 13 client→server (`clock:ping`, `lobby:move`, `player:join/move/bomb/leave`, `chat:send`, `game:pause-request/pause-vote/resume-request`, `room:set-map/set-map-size/set-visibility`) and 10 server→client (`clock:pong`, `system:error`, `request:result`, `room:update`, `room:expired`, `chat:message`, `game:start/update/end/pause-state`) (`orchestrator.ts:328-348,1146` and send sites).
- VERIFIED — 2–4 players; browser build is 1 human + 3 bots. 5 characters drawn; live join order uses 4 (Mike is not assigned, `orchestrator.ts` `CHARACTERS`). 2 maps; arenas 15×15 (default), 13×13, 11×11 (`shared/constants.ts:11-13`). 3 lives, 5 min, 3 s fuse, 0.5 s flames, 4 pickups.
- VERIFIED — Pages build: 123 files, 17.2 MiB; `public/` 16.45 MiB, of which character art 14.7 MB. JS 540 kB (169 kB gzip) + 141 kB capture worker; CSS 74 kB. Fonts 505 kB. Git pack 480 MiB.
- Frame rate, always with its condition. VERIFIED (team reports, not re-run by me):
  - Production lab arena, four clients, 35 s, Windows laptop: **44.62 → 57.63 FPS** with recording on; 1% low still 16.57 (`reports/PERFORMANCE_PHASE_2.md:8,74-77`). Headless Chromium 159, 1280×720, Ryzen 7 5700U (`PHASE_3_STABILITY_REPORT.md` "Baseline and environment").
  - Five-minute four-player match: **438 s wall → 300.0 s** after the fixed-step rework (`PHASE_3…:43,191-193,334`); finishing stall 9.5 s → results within 65 ms (`:335`).
  - 2026-11-26 audit, earlier code: arena 4–16 FPS (`PROJECT_RECOVERY_AUDIT.md` §10.4).
  - README: 56 vs 54 FPS on a busy machine. **The 60 FPS requirement was never passed** (`PHASE_3…:328`). Do not write "60 FPS".

## 7. Look and tone

- VERIFIED — Design tokens (`docs/art/STYLE_GUIDE.md` §2; arena vars in `client/arena/arena.css:3-12`): meth cyan `#00F0FF` (`--cyan`), hazard yellow `#F5C400` (`--yellow`), green `#1FB255`, health red `#E63946`, empty heart `#2B2B2B`, steel `#1A1D20` / `#2D3238` / `#485058`, text `#ECEFF1`, muted `#90A4AE`; page `#101214`.
- VERIFIED — Warmer screens: entry ground `#10182b`, cream `#fff4d3`, amber `#ffc933` (`screens/entry.css:4-23`); lobby cream `#d3ccb3`/`#eee5ce`, brick `#a44332`, gold `#c0a347` (`screens/lobby.css`); flames `#fffbe2` → `#ffcf4d` → `#ff6a1f` (`arena/effects.css:22`).
- VERIFIED — Fonts, all SIL OFL 1.1, self-hosted with notices: Black Ops One (headings), DSEG7 Classic (timer), Noto Sans, Noto Sans Arabic (`public/assets/fonts/fonts.css`, `docs/art/FONT_ASSETS.md`).
- UI tone: short, playful, crew-and-diner language: "Drop bombs. Grab power-ups. Be the last one standing." (`screens/entry.ts:54`), "Crew connected", "Departure in", "Next stop". Smooth illustrated chibi style, not pixel art.

## 8. Engineering problems worth telling

1. **A match clock that ran slow** — Constraint: authoritative 60 Hz rules on Node timers that fire late on Windows (measured 39.9 ticks/s). Choice: one scheduler with indexed deadlines, at most 5 catch-up steps per room per pass, a 5 ms work budget, and a 60-step backlog cap (`server/fixed-step.ts`, `34bb5f9`, Hussain). Effect: 300 s match took 300.0 s instead of 438 s.
2. **One game, two hosts** — Constraint: GitHub Pages cannot run a WebSocket server. Choice: a local object with the socket's interface running the same rules in the page, plus bots that only emit ordinary inputs (`3e5f276`, Hussain). Effect: playable solo from a link with no change to prediction, results or replay.
3. **Players who vanish** — Constraint: a lost network never closes a socket. Choice: ping every 5 s with a token and 10 s window, tolerant of server stalls, then the normal departure path (`server/heartbeat.ts`, Hussain; wired in `1b8d42c`, AI co-authored). Effect: no idle ghost players.
4. **Recording without freezing the game** — Constraint: replay serialization on the main thread stalled rendering and froze the finish for seconds. Choice: bounded publication stream to a capture Worker, playback in another Worker (`34bb5f9`). Effect: no long task at completion in the four measured runs. (Ownership caveat in section 3.)
5. **Chat spam and spoofing** — Constraint: clients can send anything. Choice: identity taken from the connection, validated text, one monotonic token bucket per connection (`server/chat.ts`, Hussain). Effect: 3-message burst, then 1 per 2 s.

## 9. Honest limits, licence, rights

- VERIFIED — Keyboard only, no touch (`README.md:137`). Do not offer "Play" on phones without saying so.
- VERIFIED — Multiplayer is LAN only; no public multiplayer server has been deployed or verified (`README.md` "Play Over the Internet"). The public link is solo against bots.
- VERIFIED (README:288) — Unchecked: idle-machine 60 FPS profiling, play across separate computers, sound checked by ear, internet deployment. Team reviews in the performance reports are marked pending.
- VERIFIED — `npm audit` flags `ws` 8.22.0 (high severity) in the LAN server dependency; it is not part of the Pages build.
- VERIFIED — Some docs are stale (`docs/product/GAME_RULES.md:5` says "Not started"); don't quote doc status lines.
- VERIFIED — **The repo has no licence file** (`package.json` `private: true`; GitHub `licenseInfo` null): all rights reserved by its authors by default. Rel3c is a separate MIT project, copyright Bader Alafoo (`node_modules/Rel3c/LICENSE`) — not Hussain's framework.
- VERIFIED — Breaking Bad, its character names, likenesses, and "Los Pollos Hermanos" belong to their rights holders (Sony Pictures Television / AMC: UNVERIFIED which entity holds what). The repo carries no disclaimer. The portfolio should call it an unofficial, non-commercial student project, not reuse show logos or stills, and ideally let the owner decide how prominent the character art is.

## 10. Do not show on the portfolio

- VERIFIED — No phone numbers, tokens or private keys found outside `assets/source` (pattern search; binaries not inspected).
- VERIFIED — Git commit metadata contains a teammate's non-public email address. Don't screenshot `git log`, `.patch` URLs or commit details showing emails.
- VERIFIED — `reports/PROJECT_RECOVERY_AUDIT.md` prints the owner's public email and is a blunt pre-submission audit ("not submission-ready"). Don't link it.
- VERIFIED — `README.md` hero `docs/images/gameplay.jpg` shows teammates' first names and a fourth name, "Sara", as nicknames. Capture fresh footage from the Pages build with a neutral nickname.
- VERIFIED — Screenshots under `docs/technical/evidence/` show room codes and test chat; some are of retired lobby layouts. Don't reuse them.
- VERIFIED — `192.168.x.x` / VPN addresses appear only as test fixtures (`tests/server/live-play.test.ts:127-133`, `tests/client/presentation.test.ts`); the LAN invite button in a local run would show a real one.
- VERIFIED — A teammate's home path (`/Users/<name>/`) appears once in tracked files; history also holds the owner's Windows path (removed report, `016cf78`).

## 11. Links (all returned 200 on 2026-12-23)

- Play: https://hussainhht.github.io/bomberman-dom/
- Repo: https://github.com/hussainhht/bomberman-dom
- Architecture: https://github.com/hussainhht/bomberman-dom/blob/main/docs/technical/ARCHITECTURE.md
- Rules: https://github.com/hussainhht/bomberman-dom/blob/main/docs/product/GAME_RULES.md
- Replay: https://github.com/hussainhht/bomberman-dom/blob/main/docs/technical/REPLAY.md
- Timing: https://github.com/hussainhht/bomberman-dom/blob/main/docs/technical/TIMING.md
- Scheduler: https://github.com/hussainhht/bomberman-dom/blob/main/src/server/fixed-step.ts
- Bots: https://github.com/hussainhht/bomberman-dom/blob/main/src/client/local/bots.ts
- Socket stand-in: https://github.com/hussainhht/bomberman-dom/blob/main/src/client/local/connection.ts
- Framework: https://github.com/l3acler/Rel3c

## 12. Suggested attribution wording

"Team of 3 (lead: Bader Alafoo, with Qasim Alnashaba). Hussain: server rooms, protocol and chat, the fixed-step scheduler, the walkable restaurant lobby, pause and menus, and the browser-only version with bots and bilingual chat. AI-assisted; character and map art AI-generated by the team."

Owner to confirm: (a) replay/performance ownership, (b) who produced the lobby art pack and with which tool, (c) how much untrailered code was AI-written.


## 13. Update, 2026-12-23: `main` at `3e79123`

Four commits after the evidence cut above (git identity `hussainali7`, no AI trailers). They replace the older statements about touch, sound files and the lobby look.

- VERIFIED (git, and the published game run on a 390 px phone screen) — touch controls: a direction pad and a bomb button (`ae4b036`). "Keyboard only, no touch" in section 9 no longer holds.
- VERIFIED — animated entry screen with the RV on a desert road (`64f2077`); controls moved into the Esc settings (`3e79123`).
- VERIFIED — restaurant and forecourt redrawn (`3e79123`). Both paintings were generated with OpenAI ImageGen (`assets/source/environments/pollos-restaurant/SOURCE.md`).
- VERIFIED — menu music "Desert Run" was generated with OpenAI Sound (`assets/source/audio/SOURCE.md`, `ae4b036`). Sound effects are still synthesised in code.
- Arenas and results screens look the same as before.

## 14. Update, 2026-12-24: `main` at `9fa793d`

Ten commits after `3e79123` (all under Hussain's identity; `db3b937`, `0e645a5`, `8858360`, `a7b1e3b` carry `Co-Authored-By: Claude Opus 5.6`). Live GitHub Pages build published 2026-12-24 20:34Z and verified in Playwright.

- VERIFIED — **Two modes** (`docs/product/GAME_MODES.md`, `db3b937`, `0e645a5`): **Classic** (original rules, characters cosmetic) and **Bad Blood** (one server-validated signature ability per character on cooldown, locked for the first 3 s, key `E` or touch button). Marked *Proposed* in `GAME_MODES.md`, pending Bader's review.
- VERIFIED — **Eight playable characters** (`src/shared/constants.ts`, `a8a37ed`, `1ed3f2a`): Walter White, Jesse, Mike, Hank, Gus Fring, plus Saul Goodman, Tuco Salamanca and Skyler White, selectable on entry and in the restaurant lobby. Saul, Tuco and Skyler sprites generated with OpenAI `image_gen` (`assets/source/players/{saul,tuco,skyler}-v1/SOURCE.md`).
- VERIFIED — **Signature abilities** (`src/shared/abilities.ts`): Walter White (*Remote Reaction*, 12 s), Jesse (*Full Send*, 12 s), Mike (*Quiet Cleanup*, 14 s), Hank (*Search Warrant*, 16 s), Gus Fring (*House Special*, 9 s), Saul Goodman (*Fine Print*, 18 s, 3 uses), Tuco Salamanca (*Blowout*, 14 s), Skyler White (*Frozen Assets*, 13 s).
- VERIFIED — **Seven arenas, chosen by 10 s map vote** (`src/shared/constants.ts`, `a8a37ed`, `8858360`, `2316c8b`): Super Meth Lab, Desert with Cooking RV, A1A Car Wash, Old Joe's Junkyard, Midnight Freight, The Money Stash, and The Laundry. The lobby arena dropdown was removed; players vote on three random cards during the countdown. A1A Car Wash and Old Joe's Junkyard pieces were generated with `gemini-nano-banana-3` (`assets/source/environments/map-pieces-{car_wash,junkyard}-v1/SOURCE.md`); Midnight Freight, The Money Stash and The Laundry were drawn from scratch in vector code by Claude Opus 5.6 (`assets/source/environments/original-maps-v1/SOURCE.md`).
- VERIFIED — **Bots in solo and online rooms + Easy/Hard difficulty** (`8858360`, `2316c8b`, `GAME_MODES.md`): hosts can add 0–3 server-run bots to fill empty online seats; Easy vs Hard levels (in 30 automatic matches, Hard won 27). When a player leaves a match, a bot takes over their character so the match continues, and hands it back if they return.
- VERIFIED — **Diagonal movement, smooth prediction & 60 Hz lobby sync** (`f3bb3c8`, `2316c8b`): continuous prediction blend, diagonal keyboard and touch input, tile-box explosion damage and player centering.
- VERIFIED — **Mid-match weather events** (`08a91c2`, `2316c8b`, `GAME_MODES.md`): Snowfall (with floor snow spots, fairy lights and Jingle Bells audio), Desert Dust Storm and Blue Sky Shower run in 70% of matches, seeded from the match ID; visual atmosphere only.
- VERIFIED — **Victory scene & server-computed ranking** (`db3b937`, `2316c8b`): a skippable 5-second local victory scene per character (skipped under reduced motion) followed by single-winner standings (`outcome.standings`: survival time, lives, eliminations, crates, power-ups).
- VERIFIED — **Searchable room browser & refresh-safe reconnects** (`2316c8b`): public/private lobbies with host approval for private join requests, URL-routed seats (`/match/ABCDEF`) across lobby, match and results, and 60 s waiting lobby with Ready acceleration.
- VERIFIED — **Updated bilingual bot chat** (`src/client/local/chat.ts`): recognises all 8 characters in Arabic and English, adds Saul/lawyer and snow/Christmas responses, and suggests voting for Car Wash or Junkyard.
- VERIFIED (README, `2316c8b`) — 888/888 Node unit and integration tests pass; `npm run check` exit 0. Link added: `docs/product/GAME_MODES.md`.

## 15. Solo entry and lobby, 2026-12-25

- Verified against bomberman-dom main d50f3dd (8d3f512, co-authored with Claude) and the published GitHub Pages game in Chromium. Both entry paths ask for a nickname and offer eight characters. Quick Start opens the rules and starts the ten-second vote immediately after choosing Classic or Bad Blood.
- Enter Lobby lets the player choose rules, map size (11×11, 13×13 or 15×15) and Easy or Hard bots before pressing Start. Solo now uses the online lobby layout with Start in place of Ready.
- Captured the live start screen, restaurant and map ballot at 1920×1080 with Bad Blood, 13×13 and Easy selected for the latter two.
