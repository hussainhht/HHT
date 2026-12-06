# REBOOT (repo `make-your-game`)

Deep dive of the browser 2D fighting game that the brief called "Bombing Bad". See [bombing-bad.md](bombing-bad.md). Cache: `repos/make-your-game` (the GitHub Pages copy) and `repos/make-your-game-l3acler` (the original team history).

## 1. Identity

- VERIFIED — game name **REBOOT** ("A browser-based 2D fighting game built from scratch with vanilla JavaScript", README). Earlier internal name **"DOM Kombat"** (commit `6860616`, 2025-11-08, l3acler repo). A Reboot01 "make-your-game" assignment (2D, DOM, rAF; the brief's pause menu, score, timer and lives are all present).
- VERIFIED — two repos hold the same game:
  - [hussainhht/make-your-game](https://github.com/hussainhht/make-your-game): public, no licence, default `main` at `237007f`; created 2026-02-08, last push 2026-10-01. 8 commits. This is the clean Pages deployment copy (game in `docs/`).
  - [l3acler/make-your-game](https://github.com/l3acler/make-your-game): public, not a fork, no licence; **87 commits 2025-10-21 → 2026-02-25** — the real development history (`game/`, plus a Go `server/` scoreboard). Last push 2026-05-12.
- VERIFIED live demo: **https://hussainhht.github.io/make-your-game/** (HTTP 200, redirects to `/docs/`; `docs/tower.html` also 200). `https://l3acler.github.io/make-your-game/` is 404.
- VERIFIED — **no multiplayer or networking.** Single-player vs AI. The only network code is a small Go `net/http` scoreboard API (`GET/POST /scores`, JSON file store, CORS) in the l3acler repo's `server/` plus `game/js/{scoreboard,leaderboard}.js`, added 2026-02-25; it is not in the Pages copy and runs locally on `:8080`. No sibling Bomberman repo exists.

## 2. Purpose

VERIFIED — Four modes in one DOM-rendered stage: Story (scripted bootcamp-themed campaign), Arcade (best-of-N vs AI), Training (DPS dummy), Tower (10 floors, menu link commented out). Core design: charge-based blocking, stamina-gated escape moves, data-driven roster. Sources: `README.md`, `docs/js/*`.

## 3. Architecture

VERIFIED — 22 ES modules (7,383 lines JS, 2,284 lines CSS, zero dependencies, no build). Pages: `index.html` (menu) → `arcade.html` / `story.html` / `tower.html`; menu hands `gameConfig` to the next page via `sessionStorage`; tower progress `towerProgress` in `localStorage`.

`architectureGraph`
```json
{"nodes":[{"id":"menu","label":"index.html + character-select.js","layer":"ui"},{"id":"ctrl","label":"main.js / story.js / tower-controller.js","layer":"controller"},{"id":"engine","label":"core/engine.js rAF loop","layer":"core"},{"id":"input","label":"core/input.js held + justPressed","layer":"core"},{"id":"def","label":"DefenseSystem (block charges, escapes)","layer":"core"},{"id":"fighter","label":"SpriteFighter + SpritePlayer/SpriteEnemy","layer":"entity"},{"id":"types","label":"character-types.js (15 fighters)","layer":"data"},{"id":"ui","label":"ui-main.js + defense-hud.js (3 DOM layers)","layer":"ui"},{"id":"dom","label":"Browser DOM + CSS sprites","layer":"render"}],"edges":[{"from":"menu","to":"ctrl","label":"sessionStorage gameConfig"},{"from":"ctrl","to":"engine","label":"Engine(update, render)"},{"from":"input","to":"fighter","label":"actions"},{"from":"types","to":"fighter","label":"sprite config"},{"from":"def","to":"fighter","label":"block/escape state"},{"from":"fighter","to":"dom","label":"transform + background-position"},{"from":"ui","to":"dom","label":"layers, HUD, scale()"}]}
```

## 4. Tech stack

VERIFIED — HTML5, CSS3 (3 stylesheets), vanilla ES2015+ modules, `HTMLAudioElement`, GitHub Pages; Go 1 stdlib only for the optional scoreboard (l3acler repo). 143 MB of assets in `docs/assets` (34 map images of ~2.5 MB each, ~19 character portraits ~2.5 MB each): heavy for a portfolio, never bundle as-is.

## 5. Verified features

- 15 selectable fighters (14 sprite-sheet, 1 CSS-box placeholder "Shadow Ninja"), 19 stages, difficulties Easy/Normal/Hard/Expert, rounds 1/2/3/5, 90 s round timer, score (+10 per damage point, +500 per round), pause on `Esc` (Continue/Restart/Menu) — `docs/js/main.js:41,255,296,356,407`.
- Combat: AABB attack box (100×80) vs hurtbox, damage `floor(12 + STR/8)`, 3 block charges (+1 per 2 landed hits), 0.4 s hit-stun, backdash/roll/spot dodge with stamina and cooldown HUD icons — `core/combat-system.js`, `entities/sprite-fighter.js`.
- Enemy AI state machine (idle/approaching/retreating/attacking/blocking) with distance bands and reactive block — `entities/sprite-enemy.js`.
- Tower: 10 floors, stats scale with floor, boss ×1.5 strength — `tower-data.js`; Training: rolling 1 s DPS counter.
- Bomberman concepts (grid, bombs, blast radius, power-ups, lives): **none exist here**. "Lives" = round wins and carried-over HP in Story audits.

## 6. Contribution analysis

- VERIFIED — l3acler repo `git shortlog`: author name `hussainali7` 69 commits (GitHub maps 67 to account **`Coder1002`** and 2 to `hussainhht`), Bader Alafoo 16, Hoor Darwish 2 (brainstorming docs only, 2025-10-26/27). Team = **3 people on paper, 2 coders**. Path touches (non-merge): `game/js/entities` Hussain 50 / Bader 23; `game/js/core` 22 / 11; `game/js/ui` 13 / 10; `game/css` 19 / 7; assets 271 / 136; `story.html`, `tower.html` Hussain only.
- VERIFIED — Hussain-owned: character select and `sessionStorage` hand-off (`9717e31`, 2025-12-02), story mode and scenes (`ff62475`, `b5e6d50`, Jan 2026), defense HUD and screen effects (`0837c94`), tower system (`094c4e4`), stamina-gated escapes (`83934d4`), ~38 maps and roster growth, round timer, audio, the Feb 2026 scoreboard, final cleanup removing parry/guard break/attack height. Bader Alafoo: restart into DOM rendering (`956fd8b`, 2025-11-12 "Remove old game files and add new game structure with DOM-based rendering"), gravity and jump with `KeyboardEvent.code` input (`f50786c`), screen scaling (`3a56459`), health bars and collision (`48fa19f`), `melvis` fighter, training mode (`cc5c219`), guard-break removal and Jan 26 cleanups. The README credits "hussainhht and balafoo (Bader Alafoo)".
- VERIFIED — Pages-copy repo (`hussainhht/make-your-game`): all 8 commits carry author name `hussainali7`. The first four (2026-02-08, 232-file import, `be4ed0d`…`db167ec`) are attributed by GitHub to **`Coder1002`**, not `hussainhht`; its commit email matches neither the leader's git config email nor any Spatial-Network identity. The four Oct-2026 README commits are `hussainhht` (email matches his git config). Conclusion: **the Coder1002 account almost certainly is his (same Reboot01 author handle, 69 commits) but that link is UNVERIFIED — owner must confirm**. Do not present "Coder1002" in the UI without confirmation.
- AI involvement: VERIFIED that a "ChatGPT image" was added as an animation reference (`7283f51`, 2025-11-15); `docs/PROJECT_OVERVIEW.md`, `COMBAT_SYSTEM.md` and the README's "verified constants" table read as AI-assisted documentation (UNVERIFIED who prompted them). The roster portraits are painterly fantasy art that looks AI-generated (UNVERIFIED, no source recorded). No `AGENTS.md`, `CLAUDE.md` or co-author trailers. Treat code authorship as the two humans above; label assets honestly.
- Duration: first commit 2025-10-21 → scoreboard 2026-02-25 (~4 months, bursts Nov 8–16 2025, Jan 1–14 and Jan 24–28 2026). Not a four-week project.

## 7. Engineering challenges

- VERIFIED — fixed 960×540 logical stage as three absolutely positioned DOM layers scaled with one CSS `transform: scale(min(w/960, h/540))` on resize (`ui-main.js:60–100`): resolution independence without `<canvas>`.
- VERIFIED — own loop `Engine`: `dt = min(Δt, 0.1)`, pause stops the rAF chain, resume resets `lastTime` (`core/engine.js`). Known limitation recorded in README: vertical physics is per-frame, so jump height depends on refresh rate.
- VERIFIED — one `SpriteFighter` renders 14 sheets from `CHARACTER_TYPES`; frames chosen by `background-position`; fighters positioned with rounded `translate()` and `will-change: transform` (`sprite-fighter.js:552–589`).
- VERIFIED — edge-triggered input (`justPressed` cleared each update) keeps single actions from repeating.
- UNVERIFIED — 60 fps: the code uses rAF and contains no frame counter, profiler or benchmark; no evidence for "60fps" beyond the technique. Do not claim a measured number.

## 8. Logic to port

```text
frame(t): dt = min((t - last)/1000, 0.1)
update(dt): player.input -> state; apply gravity (30*dt per vy), clamp x to [0, 960 - w]
  friction 0.85 on knockback; enemy.decide() every interval (0.15..0.6 s by difficulty)
  for each attacker: if attackBox (100x80) active at middle frame for 100 ms and not yet registered
      and AABB(attackBox, defender.hurtbox 40% x 90%): resolve
resolve: dmg = floor(12 + STR/8)
  if defender.blocking and charges>0: charges--, pushback 3, no damage
  else: hp -= max(1, floor(dmg * (1 - DEF/200))); knockback; hitStun 0.4 s
  attacker.unblockedHits++ ; every 2nd hit restores 1 block charge (max 3)
render(): el.transform = translate(round(x), round(y)) scaleX(facing)
          sprite.backgroundPosition = -(frame * w * scale) px 0 ; image-rendering: pixelated
```
Escapes (stamina 100, +15/s after 0.5 s idle): backdash 20 / 0.3 s / cd 0.8 s; roll 20+25 / 0.5 s / cd 1.2 s; spot dodge 15 / 0.25 s / cd 0.6 s. Tower scaling: strength and speed × (1 + 0.25·floor), defense +2 per floor, boss ×1.5 STR and ×1.3 DEF. Source: `core/combat-system.js`, `tower-data.js`, README "Verified constants".

## 9. Visual identity

VERIFIED — "industrial-arcade" dark UI with amber neon: body gradient `#0a0a0a → #1a1a2e → #0a0a0a`; accent `#ff9900` (26 uses) with glow, panels `#1a1a1a`/`#2a2a2a`, borders `#333`/`#444`, secondary `#ffcc00`/`#ffaa00`/`#ff6600`, text `#fff`/`#aaa`, rare `#ff00aa`, `#1a0a2a`. **Fonts: `'Arial Black', 'Impact', sans-serif`** for headings (letter-spaced uppercase), Arial for body, Georgia for story text; no webfonts. Pixel art uses `image-rendering: pixelated`. Not Bomberman, not "industrial pixel-art" in the UI chrome beyond the sprites.

## 10. Assets

- VERIFIED — repo has **no licence** and no per-asset attribution ("Several sprite sets come from third-party / public sources; per-asset attributions and licenses are not yet recorded", README Credits). Sprite folders (`Samurai*`, `Gorgon_1`, `Minotaur`, `Zombie`, `Graffiti_Artist_3`, `sprites2/PSD/*_Spritelist.psd`) look like third-party packs (UNVERIFIED sources); `melvis` frames and the CSS-drawn Shadow Ninja are the only plausibly original ones (`animaion/reboot_pixel_avatar*.svg` in the l3acler repo are drawn in-house, UNVERIFIED). Audio: background music and a rollover sound (sources unknown).
- **Content risk — do not reuse.** The Story stage-1 villain is "HITLER BOT" (`story.html:151-155`, `story.js:43`), with `assets/characters/HITLER-BOT.png`, `hitler-bot-head.png`, `nazia.png` and `assets/audio/Adolf Hitler.mp3` (a "Dark Fighter" arcade spawn also plays that sound, `main.js:49,203,322`). The README sanitises it as "a robotic enforcer". Excluded from staging; the portfolio must not feature Story stage 1 or these assets, and the owner should consider removing them from the public repo.
- Staged: `assets/reboot-fighter/` (4.2 MB, manifest with licence notes): live menu 1440×900 and 390×844, upstream gameplay, pause menu, combat HUD, tower intro, victory screen. Misfiled copies remain in `assets/bombing-bad/` with a `NOTE.txt`.

## 11. Screenshots

VERIFIED — Playwright captures of the live menu (15 portraits, three game modes, difficulty/rounds settings; amber neon on near-black) plus the repository's own gameplay captures. Mobile capture shows the menu but the game is keyboard-only; no touch or gamepad.

## 12. Metrics claims

| Claim | Source | Status | Evidence |
|---|---|---|---|
| Game is "Bombing Bad"/Bomberman | brief | CONFLICT → false | no such repo; game is REBOOT fighting game |
| DOM rendering, rAF loop | brief | VERIFIED | `engine.js`, `sprite-fighter.js:552–589` |
| 60 fps | brief | UNVERIFIED | no measurement in repo |
| Pause menu, score, timer | brief | VERIFIED | `main.js:41,255,296,407`; 90 s round timer |
| Lives, enemies, bombs, power-ups, grid | brief | NOT PRESENT | no such mechanics |
| Multiplayer | brief | NOT PRESENT | only an optional Go scoreboard API |
| Team contribution | brief | VERIFIED (2 coders) | Hussain-author 69 / Bader 16 / Hoor 2 (docs) |
| Industrial pixel-art | brief | PARTIAL | amber/black UI, third-party pixel sprites |

## 13. Portfolio demo opportunities

1. **Mini DOM fighter** (original art, no third-party sprites): two CSS boxes on a 960×540 scaled stage, `Engine` with dt clamp, AABB attack/hurtbox, 3 block charges earned by landing hits, stamina-gated roll/dodge cooldown icons, `Esc` pause. Shows the same technique and constants; show the hitboxes with a debug toggle.
2. **Block-charge/stamina diagram** driven by the real config values above.
3. A "build log" strip: Nov 2025 DOM restart → Jan 2026 stories/tower/defense → Feb scoreboard (Go API), crediting Bader Alafoo for the DOM engine restart.
4. Amber `#ff9900`/near-black palette only as a restrained secondary accent inside this world (site red remains the signature).

## 14. Lessons and open questions

- VERIFIED (history): removing features improved the game: parry, guard break, attack heights and perfect block were built then deleted in Jan 2026 (`7fd0bcd`, `216433c`, `7b66b1c`) leaving block charges plus escapes.
- USER-REPORTED/UNVERIFIED: performance tuning and the 60 fps goal.
- Open: (a) does the owner own a separate Bombing Bad project? (b) is `Coder1002` his GitHub account? (c) asset sources and licences for sprites, music and portraits; (d) the Hitler-themed assets, their removal and how the owner wants the project described; (e) who wrote the AI-looking docs.
