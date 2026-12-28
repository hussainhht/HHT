# 3D-SWITCH: turn the 3D off, see pictures instead

Status: built, tested on this computer, sent to CI in a pull request (2026-12-29). The owner asked for the button and for it to be published.

## What was added
A "3D" switch in the header of every page, and a row with words in the phone menu. Off is remembered in the browser. The homepage and About show the rendered stills they already had, the planet on Spatial Network shows its drawing, and no 3D file is downloaded. It works in place, both ways, and keeps the reader's stop or milestone.

First 6 seconds on a phone-sized window, uncompressed: homepage 993 KB → 291 KB, About 1200 KB → 387 KB.

## Files
- New: `src/lib/scenes.ts`, `src/components/SceneToggle.astro`, `tests/e2e/scenes.spec.ts`
- Changed: `BaseLayout.astro` (decides before first paint), `SiteHeader.astro`, `src/lib/{monument,about}/index.ts`, `src/lib/three/{mount,types}.ts`, `planet-control.ts`, `index.astro`, `about.astro`, `home.css`, `ARCHITECTURE.md` ("The 3D switch")

## Decisions
- 3D stays on by default. Weak devices are not detected; the visitor decides.
- The switch is hidden where there is nothing to choose (reduced motion, Save-Data, no WebGL 2, framed, software renderer).
- `/room/` is unchanged: it loads only when "Enter 3D Experience" is pressed.
- The films on `/work/` are video, not 3D, so the switch leaves them alone. They have their own pause button.
- On phones the small print beside "HHT" gives way: on the homepage while the 3D is live, elsewhere below 390 px.

## Checks
| Check | Result |
|---|---|
| `npm run check`, `npm run test` | 0 errors; 609 passed, 2 skipped |
| Build and links on `/` | 28 pages, 3011 links, 0 broken |
| Real GPU: home at 1440, 390, 320; About at 1440, 390; planet; back button | Off and on in place, no console errors |
| Playwright: home, `/work/`, scenes on desktop | 30 passed |
| Playwright: live About on desktop; theme, nav, webgl, layout | Passed |
| Playwright: smoke, room, motion, the phone run of all pages | Not completed here: too slow on this computer. Timeouts that were rerun alone passed. CI runs the full suite |

The first CI run passed 604 tests and failed one: the long `/room/` Objects test ran out of time (limit 2.25 min). It took 1.8 to 2.2 min in five earlier runs, and nothing of the room changed here, so its limit is now 4 min. What it checks is the same.

Evidence: `.project-memory/QA/3D-SWITCH/`.

## Risks
- Not tried on a real weak phone.
- On a phone, switching on About can land one milestone away.

## Branch
`feature/3d-switch` from `efb729d`.
