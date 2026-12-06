# Devil Patrick

## 1. Identity

- VERIFIED — [hussainhht/Devil-Patrick](https://github.com/hussainhht/Devil-Patrick), public, unarchived, `main` at `b5394a4`. GitHub created 2026-12-06 and last pushed that day. The academic run took place 2026-12-05. Human experiment designer and one lead AI plus five productive delegate models, with one additional provider-blocked reviewer. See `research/FINAL_EXPERIMENT_REPORT.md:26–50`.
- VERIFIED — [public GitHub Pages game](https://hussainhht.github.io/Devil-Patrick/) returned HTTP 200 and rendered the title screen at both Playwright viewports. The mobile support and Pages release are post-experiment work. `POST_EXPERIMENT_UPDATES.md`, `b5394a4`.

## 2. Purpose

VERIFIED — the experiment used one human-authored spec to test whether a lead AI could plan, build, test and document a 3D browser game while coordinating other models. Its output was a procedural cartoon sandbox in Coral Row. USER-REPORTED — the wider academic report is titled “The Impact of Generative AI on Indie Game Development: Productivity, Quality, and Market Implications”. The repo's lead-written final report has its own title. Sources: `research/FINAL_EXPERIMENT_REPORT.md:1–41`, `research/evidence/agent-outputs/000_original_human_prompt.md`.

## 3. Architecture

VERIFIED — Vite serves ES modules. The `Game` orchestrator drives input, the Three.js world, player, NPCs, camera and effects. Pure game rules publish events that drive HUD and audio. Browser tests inspect and advance the game through its test API. Sources: `src/main.js`, `src/core/Game.js`, `research/TECHNICAL_DECISIONS.md`.

`architectureGraph`
```json
{"nodes":[{"id":"input","label":"Keyboard, mouse and touch","layer":"input"},{"id":"game","label":"Game frame loop and events","layer":"core"},{"id":"rules","label":"Combat, scoring, Heat and challenges","layer":"domain"},{"id":"world","label":"Three.js scene, characters and camera","layer":"rendering"},{"id":"hud","label":"DOM HUD and menu","layer":"presentation"},{"id":"audio","label":"Web Audio and Ogg samples","layer":"presentation"},{"id":"tests","label":"Node tests and Playwright evidence","layer":"verification"}],"edges":[{"from":"input","to":"game","label":"actions, camera and movement"},{"from":"game","to":"rules","label":"time step, hits and defeats"},{"from":"game","to":"world","label":"simulation state and render"},{"from":"rules","to":"hud","label":"score, Heat and challenge events"},{"from":"game","to":"audio","label":"spatial cues and state"},{"from":"tests","to":"game","label":"manual stepping and probes"}]}
```

## 4. Tech stack

VERIFIED — `package.json`: Devil Patrick 0.1.0, JavaScript ES modules, Three.js ^0.187.0, Vite ^8.4.1, Playwright ^1.65.2, Fredoka and Luckiest Guy packages each ^5.3.0. Node 22 in `.github/workflows/pages.yml`. CSS DOM overlays and WebGL 2. `src/audio/AudioEngine.js` uses Web Audio. Manifest still says UNLICENSED from the experiment. The repo's MIT file applies within the scope defined by README.

## 5. Verified features

- Third-person camera, movement, jumping, sprinting, attacks and NPC reactions — `src/core/Game.js`, `src/entities/{Player,NPC,NPCManager}.js`, `src/camera/ThirdPersonCamera.js`.
- Seven challenges, score/combos, Heat and reinforcements, timed Devil Mode — `src/game/GameRules.js`, `src/entities/NPCManager.js`.
- Procedural models, props, town, textures, outlines, water surface and particles — `src/characters/`, `src/world/`, `src/render/`, `src/fx/FX.js`.
- Menus, persistent settings, music and effects — `src/ui/`, `src/audio/`. Touch and static deployment arrived later at `b5394a4`.

## 6. Contribution analysis

- VERIFIED — 32 commits under the single `hussainali7` identity in redacted `git shortlog -sne --all`; zero merged GitHub PRs. The commit attribution is account history. AI contribution evidence assigns source changes across roles, including first playable `fac8a38`, independent audit `879b019` and the Codex mobile deployment `b5394a4`. See `research/AGENT_TASKS.csv`, `research/AGENT_PERFORMANCE.md`, `POST_EXPERIMENT_UPDATES.md`, `.claude/skills/`.
- VERIFIED — the original human prompt and stop decision are recorded. The underlying records describe AI implementation and AI review under Claude Opus 5.5. The delegates were Codex 6.2-sol (audit), 6.2-astra (audio), Gemini 4 Neon (research/fish), Gemini 4 Carbon (review), and Claude Sonnet 5.5 (tests). DeepSeek v4 Pro produced no review due to a provider-balance error.
- PARTIAL — “no human code edits” is supported by the intervention ledger, code attribution and checkpoints. A possible README formatting change and a possible resume message have unverified origins. The exported evidence cannot independently prove the absence of every manual edit. `research/HUMAN_INTERVENTIONS.md`.
- Numerical status for each CV claim is below. See R2 handoff for directory churn method.

## 7. Engineering challenges

- VERIFIED — correct collision push-out, camera-wall contact, half-open angular wrapping, and better assertions were tracked as test-discovered defects. `research/DEVELOPMENT_LOG.md:128–133`, `src/combat/Combat.js:37–41`, `research/audit/FINAL_INDEPENDENT_AUDIT.md`.
- VERIFIED — shader warm-up, NPC LOD and adaptive pixel ratio reduce crowd rendering pressure. At fewer than 38 FPS for more than three seconds after a 60-frame window, the loop drops pixel ratio by 0.15 toward a 0.75 floor. `ce6a8da`, `src/core/Game.js:347–361`.
- VERIFIED — a code-first art pipeline built original procedural character and town designs after the recorded design pivot. `research/FINAL_EXPERIMENT_REPORT.md:24,55–68`, `research/VISUAL_QUALITY_REPORT.md`.

## 8. Logic to port

VERIFIED — source is a browser loop with gated menu/playing/pause/gameover states. Input supplies actions and spatial positions, rules emit typed events and a summary. Core transforms use seconds and `{x,y,z}` positions.

```text
each frame: dt = min(elapsedSeconds, 0.1)
while playing: update clocks, controls, player and NPCs; resolve hits; advance camera and HUD
on hit: combo += 1; timer = 3; mult = min(5, 1 + floor(combo/3))
        Heat += 0.10; inactive Devil meter += 5 + damage*0.25 (cap 100)
on defeat: score += (citizen:100, tough:250, police:300) * mult
           Heat += (0.40, 0.55, 0.80); inactive Devil meter += 10 (cap 100)
if combo timer expires: reset combo and multiplier
if quiet >15s: drop Heat by one displayed level (display 0–5)
if activated at meter 100: Devil lasts 12s; damage is doubled and meter drains linearly
on first completion of each challenge: +500; emit HUD event
render the Three scene and update overlays; restart resets run state
```

- VERIFIED — `src/core/Game.js:333–396`, `src/game/GameRules.js:4–129`. Heat is stored fractional and capped at 5.99 before flooring. Combat `src/combat/Combat.js:6–33,48–74` uses a 0.55 s chain window, hit times 0.09/0.09/0.20 s across a 12/12/28 damage jab/jab/haymaker chain. Spin has two hit times at 0.14/0.34 s, 18 base damage, 2.75 range and 1.4 s cooldown. Slam resolves on landing, base damage 30/range 4.2, +6 per meter fallen capped at +20, up to 40% distance falloff. Angular tests use horizontal radius slack and reject vertical displacement above 2.2 by default.
- For an experiment walkthrough, use saved test events and timeline CSVs as input, for the static portfolio.

## 9. Visual identity

VERIFIED — chunky comic typography (Luckiest Guy / Fredoka), saturated flat toon bands, black-ink outlines, underwater caustics, clean ocean gradients and procedural squash, punch trails, impact flashes and camera hit-stop. `src/ui/ui.css:2–6`: pink `#F59AB8`, deep pink `#C2507A`, ink `#2A1030`, yellow `#FFE14D`, red `#FF3B3B`, sea `#2FA6D6`, sand `#F3DCA6`. Sky/fog `#1F8FD6`, `#46B3E6`, `#4FB9DC`; sea floor `#EEE0C4`. `src/world/sky.js:7–18`, `src/world/terrain.js:45`, `research/VISUAL_QUALITY_REPORT.md:26–35`.

## 10. Assets

- VERIFIED — PNG captures from `research/audit/evidence/AC-FINAL/` show the street, Devil Mode and settings. Two public-menu PNGs supplement them. See `assets/devil-patrick/manifest.json` for origins, exact byte sizes and licence notes. Reuse terms for generated screenshots are unverified.
- VERIFIED — original implementation/documentation MIT within rights held, procedural character and texture assets with scoped rights. Kenney SFX CC0, Kevin MacLeod music CC BY 4.0, Fredoka OFL 1.1 and Luckiest Guy Apache 2.0. `LICENSE`, `THIRD_PARTY_NOTICES.md`, `README.md:293–311`. No audio copied.

## 11. Screenshots

VERIFIED — `live-1440x900.png` and `live-390x844.png` are public Pages screenshots using Playwright headless Chromium. Archived gameplay captures show the experimental build at other states. No local rebuild was needed for the images.

## 12. Metrics claims

| Claim | Source | Status | Evidence |
|---|---|---|---|
| Hussain designed the experiment and wrote its spec | CV/task | VERIFIED | Human stimulus and stop in `HUMAN_INTERVENTIONS.md`; original prompt archived. |
| Five other models across three productive providers | CV/task | VERIFIED | `FINAL_EXPERIMENT_REPORT.md:34,50`; DeepSeek attempted separately and blocked. |
| AI-generated project with zero human code edits | CV/task | PARTIAL | Audit attribution and ledger support AI implementation. Possible README formatting edit recorded. |
| Playable in 55 minutes | CV/task | VERIFIED | 13:22:33Z to 14:17:42Z at `fac8a38`, about 55 min. |
| Audited release ≈3.5 h vs ≈4 h | CV vs master prompt | CONFLICT in wording, milestones resolved | Independent audit commit `879b019` at 16:53:53Z = 3h31m, conditional pass. Accepted game commit `01bebb7` at 17:27:48Z = 4h05m, final saved suite began 17:27:53Z. Later close-out evidence commit `3f65e08` at 18:34:58Z = 5h12m. |
| 74 unit, 18 gameplay, 9 UI, 14 regressions, nine final stages | CV/task | VERIFIED | Saved `research/evidence/test-outputs/run-all_2026-12-05T17-27-53-946Z_summary.json` at `01bebb7`. |
| Approx. 75% independently reported bugs | CV/task | VERIFIED as rounded | 26/35 = 74.3%. `research/EXPERIMENT_METRICS.csv`, `research/BUG_REPORT.csv`, `research/AGENT_PERFORMANCE.md`. |
| Partial resource measurement | CV/task | VERIFIED | Lead, Codex and Sonnet figures logged. Gemini unavailable and provider definitions differ. `research/EXPERIMENT_METRICS.csv`. |

## 13. Portfolio demo opportunities

Offer a timeline scrubber for first playable, freeze, independent audit and acceptance. Show delegated model roles, stage evidence and who first found each bug using `PROJECT_TIMELINE.csv`, `AGENT_TASKS.csv`, `BUG_REPORT.csv` and the saved suite summary. Pair it with an original training arena that demonstrates a short combo/Heat/Devil Meter loop, or link the existing public game to play the full build.

## 14. Lessons and open questions

- VERIFIED — the independent reviewer found weak tests, incomplete provenance and missing evidence at intermediate gates. Later tests and an independent rerun improved confidence. `research/audit/FINAL_INDEPENDENT_AUDIT.md`, `research/audit/RESEARCH_FINDINGS.md`.
- VERIFIED — the records lack a single-agent or human control condition and formal human quality ratings. Hardware and provider cost conclusions remain limited to the measured sample. `research/FINAL_EXPERIMENT_REPORT.md:37–42,199–217`.
- UNVERIFIED — the external academic report and screenshot reuse rights. Confirm which milestone the CV intends when using “audited release”.
