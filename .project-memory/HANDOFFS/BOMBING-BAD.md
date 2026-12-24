# BOMBING-BAD

Status: **done; the owner asked for it to be merged and published on 2026-12-23.**

Bombing Bad (https://github.com/hussainhht/bomberman-dom), the project long missing from the vault, is a featured project: its own page at `/work/bombing-bad/`, the sixth film on `/work/`, and a room of its own in the homepage monument. It started as a second-tier entry; the owner moved it up the same day (D18).

## What is there

- **The page.** A desert road with an outdoor cinema screen playing a real match. The van drives right as you scroll down and back as you scroll up, with turning wheels and headlights at night. "Play now" opens the published game in a full window. Below: who made what, the restaurant with its chat, one bomb followed from key press to four screens, the clock that ran seven minutes instead of five, a 43-second film, four pictures and a short "Where it stands".
- **The Projects page.** A sixth film, newly shot from one real bot match, in all three cuts. With six openings each one is narrower and cut into the words in three other films, so the narrow cuts of Guidely, Procurely and Spatial Network were made again and show their text in full.
- **The homepage.** A sand court between Procurely and the tower: the game's 13 by 13 arena with its 36 rocks, where one full four-bot match exported from the game's own simulation plays with crates, bombs, flames and the game's bomb rain. The van crosses the road behind it as you scroll. Pressing the sand drops a bomb of your own.

## Files

- Page: `src/content/projects/bombing-bad.mdx`, `src/worlds/bombing-bad/`, `src/assets/projects/bombing-bad/`, `public/worlds/bombing-bad/`
- Projects: `src/lib/screening/films.ts`, `src/styles/work.css`, `public/films/bombing-bad-*`, `public/films/{guidely,procurely,spatial-network}-slit*`, the stills in `src/assets/films/`
- Homepage: `src/pages/index.astro` (`rooms`), `src/lib/monument/` (`arena.ts` and `arena.json` are new; `path`, `hours`, `scene`, `props`, `glsl`, `model`, `index`), `src/components/monument/FloorPlan.astro`, `src/styles/home.css`, `3d-source/monument/`, `public/monument/`
- Shared: `src/lib/projects.ts` (cover picture), `scripts/lighthouse.mjs` (route)
- Tests: `tests/e2e/worlds/bombing-bad.spec.ts`, `src/worlds/bombing-bad/crew.test.ts`, `src/lib/monument/arena.test.ts`; counts in `core`, `home`, `work`, `path.test`, `hours.test`, `aperture.test`

## Decisions

- **Credit follows the commits.** Bader: server core, arena, characters. Qasim: maps, movement, pickups. The owner: the server's clock, chat, pausing, menus, results, the restaurant and the browser version with bots. The page says so, and says which art and commits had AI help.
- **Said and not said.** By the owner's wish the page mentions neither missing touch controls nor the tests we ran. Touch screens are offered the film where others get "Play now".
- **The van uses its own small loop, not GSAP.** One element follows one number; the library would have cost the page its phone speed.
- **The other rooms were not baked again.** Only `arena` and `tower` have new light. The hall was tried with the court beside it, came out noisier and was put back. The Procurely, tower and contact views show the longer building; Guidely differs by a sun angle nobody can see.
- **The match in the court is data, not a simulation.** `arena.json` holds paths, bombs and crates; `arena.test.ts` checks them against the game's rules. A visitor's bomb lights the court but leaves the recording alone.
- **The game runs in a frame only after a click.** Nothing loads from the game's site before that.

## Footage

Recorded frame by frame from the game's own browser version, built from the repository at `3e5f276` with a capture-only switch: the bot logic also plays "Hussain", and a match can be replayed from its seed. Rules, art and screens are untouched. Film on `/work/`: seeds 1298716 and 17175573, name tags hidden, and the caption says so. Homepage match: seeds 30013010 and 396922927, 63.9 s. No sound anywhere.

Narrow cuts: Guidely (live demo) and Procurely (own interface, recorded results) filmed at 290 px wide, with the page's edges continued sideways. Procurely's header buttons were set 8 px narrower for the shot so "Scripted demo" fits. Spatial Network is the old take, framed about 14 px further left.

## Checks

| Check | Result |
| --- | --- |
| `npm run check` | 0 errors, 0 warnings, 1 unrelated hint |
| `npm run test` | 603 passed, 2 skipped |
| Both builds and link checks | 27 pages, 2,795 URLs, 0 broken at `/` and `/HHT` |
| Browser suite at `/` (630 tests) | 566 passed, 59 skipped, 5 timed out while the machine was busy; those five passed when run again on their own |
| `/HHT` (`base-path`, `smoke`, `core`, `home`, `work`, page) | 163 passed, 13 skipped |
| Lighthouse mobile | Performance: `/` 88, `/work/` 89, the page 92. The rest 100, no layout shift. `/` and `/work/` stay just under the 90 target, as before |
| Lighthouse desktop | Performance 99 on all three, the rest 100 |
| Homepage court, frame time | Median 16.7 ms on desktop, and on a phone screen with the CPU four times slower; same as the rooms beside it |
| Scrolling all six films | Median 16.7 ms on desktop, 33 ms on a phone screen with the CPU four times slower; same as with five |
| By eye | Court, wall and van in both themes, 320 to 1920 px |

Evidence: `.project-memory/QA/BOMBING-BAD/`.

## For the owner

- Confirm who made the replay and the performance work (left out), and which tool made the restaurant art.
- Confirm how much code AI wrote. The page only says what the commits show.
- Breaking Bad's names and faces belong to others. The page says it is a student fan project.
- Not tried on a real phone or in Safari.
- The repository has no licence file; that is for the team to decide.
- The films now take 36 MB of the repository.

## Branch

`feature/bombing-bad`, on top of `origin/master` at `598e6e3`.


## Update, 2026-12-23: the new restaurant (game `3e79123`)

Status: done locally on `feature/bombing-bad-lobby` (from `origin/master` `3d487e4`); not committed, pushed or published.

- Restaurant picture, chat screenshot and both film files captured again from the new build. Room is now 2:1; crew height 11.4%.
- The game has touch controls, so phones get "Play now" and a touch hint in the play dialog.
- AI sentence now covers the generated restaurant art and menu music.
- Checks: `astro check` 0 errors; vitest 603 passed, 2 skipped; builds and link checks at `/` and `/HHT`, 0 broken; Bombing Bad e2e 33 passed, 3 skipped at `/HHT`; Bombing Bad, a11y, layout, smoke and theme at `/` 247 passed, 31 skipped. Looked at the room in both themes, desktop and phone.
- The restaurant-art tool question above is answered (OpenAI ImageGen). The homepage room and `/work/` films show the arena, which did not change.

## Update, 2026-12-24: Bad Blood mode, eight characters, seven arenas, bots and reconnects (game `9fa793d`)

Status: **done; owner requested push and merge into `master` on 2026-12-25.**

### Files changed
- Content & research: `src/content/projects/bombing-bad.mdx`, `.project-memory/RESEARCH/projects/bombing-bad.md` (§14), `.project-memory/ASSET_REGISTRY.md`, `.project-memory/HANDOFFS/BOMBING-BAD.md`
- World: `src/worlds/bombing-bad/{World.astro,Screenshots.astro,data.ts,crew.ts,crew.test.ts,page.ts,world.css}`
- Assets: `src/assets/projects/bombing-bad/{roster-*.webp,ability-*.svg,arena-*.webp,shot-{modes,chat,vote,freight,results}.jpg}` (retired `shot-lab.jpg`)
- Tests & QA: `tests/e2e/worlds/bombing-bad.spec.ts`, `.project-memory/QA/BOMBING-BAD-UPDATE/page-{1440,390}-{dark,light}.jpg`

### Decisions
- **Interactive Bad Blood roster + seven arenas.** Added an accessible 8-character tablist (`data-roster`, keyboard Arrow/Home/End, progressive fallback showing all 8 cards with no dead tab buttons when JS is disabled) using real game front-facing portraits and ability SVGs from `9fa793d`, paired with a 4+3 grid of all 7 arena vote cards (grouping the 4 illustrated maps on row 1 and the 3 vector-code maps on row 2 on desktop).
- **Updated restaurant chat & server story.** Synced `crew.ts` to `src/client/local/chat.ts@9fa793d` (8 character names, Better Call Saul and snow/Christmas lines, Car Wash/Junkyard vote fallback). Added a concise server block covering Easy/Hard bots (27/30), online seat fill, bot takeover on disconnect, and URL-routed reconnects.
- **Fresh captures + honest film caption.** Replaced outdated lobby and round-over shots and expanded the gallery to 6 fresh 1600×1000 captures from live `9fa793d` (mode select, updated restaurant + chat, map vote, Midnight Freight in Bad Blood, desert chain reaction, and victory/ranking standings). Kept the existing 43 s video and clearly labelled it as recorded from the earlier lab-and-desert browser build.
- **Attribution & AI provenance.** Explicitly separated personal, team and AI contributions, noting image-generated characters/arenas/restaurant, generated menu music, Claude-co-authored commits, and Claude Opus 5.6 vector code for Midnight Freight, The Money Stash and The Laundry. Noted Bad Blood rules, ranking and newer maps are marked as proposed for team review.

### Checks
- `npm run check`: 0 errors, 0 warnings (1 unrelated hint in `3d-source/renders/scratch/verify-filters.mjs`)
- `npm run test`: 46 files, 604 passed, 2 skipped, 0 failed
- `npm run build` + `npm run check:links`: 27 pages, 2,836 URLs checked at `/`, 0 broken
- `npm run build:subpath` + `npm run check:links:subpath`: 27 pages checked at `/HHT`, 0 broken
- Playwright `/` (`bombing-bad.spec.ts`, desktop + mobile): 35 passed, 3 skipped, 0 failed (0 console errors, 0 serious/critical axe violations in dark & light, 0 horizontal overflow 320–1920 px, no-JS full read verified)
- Playwright `/HHT` (`bombing-bad.spec.ts` + `base-path.spec.ts`, desktop + mobile): 36 passed, 4 skipped, 0 failed
- Visual review: `.project-memory/QA/BOMBING-BAD-UPDATE/page-{1440,390}-{dark,light}.jpg`

### Risks / open notes
- The 43 s walkthrough video (`public/worlds/bombing-bad/film*.mp4`) still shows the earlier lab-and-desert build (explicitly noted in its caption); re-recording it would require a capture-mode build of `bomberman-dom`.
- Branch: `feature/bombing-bad-update` off `origin/master` (`27d4782`).
