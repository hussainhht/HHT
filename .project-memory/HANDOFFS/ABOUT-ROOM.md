# ABOUT-ROOM

Status: **done, see Branch.**

`/about/` is a film in one room, the owner's own. Scrolling takes the camera from the whole room to the desk, where the monitor plays what was built month by month, then to the tablet (University of Bahrain), the sticker on the PS5 (Reboot01), the headset stand with the owner's name (languages) and the bookshelf (skills). At the end the strips go out, the bedside lamp comes on and the page points to `/room/`.

## Files

- Page: `src/pages/about.astro`, `src/styles/about.css`, `src/components/about/RoomStill.astro`
- Runtime: `src/lib/about/` with unit tests beside it
- Generated: `public/about/`, `src/assets/about/`, `src/lib/about/shots.json`
- Pipeline: `3d-source/about/` (its `out/` is ignored by Git)
- Tests: `tests/e2e/pages/about.spec.ts`; one heading in `core.spec.ts`
- Docs: `ARCHITECTURE.md`, `DESIGN_SYSTEM.md`, `ASSET_REGISTRY.md`, `DECISIONS.md` (D17)

## Decisions

- **Pictures instead of a scene.** Each shot is path-traced once per light. The browser only adds the lights up, so day, night, strip colour and lamp all come from the same few files, and there is no Three.js.
- **Real movement, honestly limited.** A camera can move as far as its picture reaches. From the room to the desk it walks. Between close-ups nothing in between was ever rendered, so the next shot slides in behind a straight edge.
- **The strips follow the monitor.** One hand-picked tint per project, all of the same brightness.
- **Text on the wall is measured, not guessed.** See Checks. The glow beside the monitor is held under a ceiling in `pack.py`; without it white text fell to 2.4:1.
- **Clean outlines.** The picture is laid over a grid, and its steps showed along every outline. Rays now find where each edge really lies and the corners of the grid move onto it.
- **It never leaves an empty page.** A picture that fails is asked for once more. If the shot on screen still cannot be drawn, the page of stills takes over at the words being read.
- **Everything the old page said is still there**: 21 milestones, education, languages, skills with their projects, résumé.

## What is real and what is not

- The room is the owner's, rebuilt in 3D from their photographs; the page says so.
- The monitor shows only footage and pictures already used on the Projects page, with the same captions. Milestones without a picture show their date.
- The laptop shows this site's homepage. The tablet shows the notes from the room model.
- The sun comes through a four-pane window that is only light. It does not document a window of the real room.
- The Ace canvas is left out: its licence is still open.

## Numbers

| Measure | Result |
| --- | --- |
| Pictures of light | 25 files, 472 KB in all; the shape of the room 199 KB |
| Lighthouse mobile | Performance 93, accessibility, best practices and SEO 100; LCP 3.1 s, no layout shift, 482 KB |
| Lighthouse desktop | Performance 99, the rest 100; LCP 0.8 s, no layout shift, 503 KB |
| Scrolling the whole page, median and 95th percentile frame | 16.7 and 17.0 ms at 1440×900, 1920×1080 and 390×844 on the owner's laptop. Worst single frame 83 ms on desktop sizes, 134 ms at phone size |
| Contrast on the drawn picture | About 300 lines of text per run in five strip colours. Night worst 4.80:1, day worst 7.25:1; none below AA at 1440×900, 1920×1080 and 1280×720 (night) |

## Checks

| Check | Result |
| --- | --- |
| `npm run check` | 0 errors, 0 warnings, 1 unrelated hint |
| `npm run test` | 590 passed, 2 skipped |
| Both builds and link checks | 26 pages, 2,610 URLs, 0 broken at `/` and `/HHT` |
| Full browser suite at `/` | 526 passed, 55 skipped. 5 more failed with five browsers at once and passed alone: two live-room tests, which now run one after the other, and one each in `spatial-network`, `smoke` and `theme` |
| `/HHT` (`about`, `core`) | 39 passed, 9 skipped |
| Firefox | Live room, looked at by eye |
| WebKit | Playwright's Windows build cannot read AVIF and shows the stills, as designed. With PNG copies the live room draws correctly |

After the full suite one more fix went in: on upright screens a quick Tab could leave the focus behind the picture. `check`, the unit tests, the link check, `about` and `core` were run again after it (39 passed, 9 skipped), and the focus test passed nine times out of nine under load.

Two independent reviews found 24 problems, mostly about failed downloads, changes while loading and keyboard focus. All were fixed; the serious ones have tests. A separate fact check compared every sentence with the vault.

## Risks and open points

- Not tried on a real phone or in real Safari.
- Seen very close, some outlines still have a rough pixel here and there. During the walk to the desk a faint halo shows around the headset stand for a moment.
- `education.json` says "The Go, TypeScript and team projects on this site began here" about Reboot01. That is broader than the vault supports. The page no longer repeats it, `/room/` still does. "English: working proficiency" and "focusing on AI engineering" come from the old page and have no source in the vault. All three need the owner's word.
- The laptop in the picture shows the name as "Hussain Ali H. Hameed", like the homepage.
- Rebuilding the pictures needs the private room master. About 80 minutes of rendering on this laptop.

## Evidence

`.project-memory/QA/ABOUT-ROOM/`: wide in both themes, phone, Firefox, WebKit, `lighthouse.md`.

## Branch

`feature/about-room`, on top of `feature/work-screening`: one pull request to `master` brings both pages.
