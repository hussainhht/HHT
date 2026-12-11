# ARCHIVE-SHOT-SHARE — shot_share world (ITCS 333)

**Status:** complete. Branch `t3/archive-shot-share-world-1`, worktree
`C:/Users/hanwd/.t3/worktrees/the-crimson-architect/t3-72485290-c86aacdbeaa416ca`. Not pushed, no PR.
**Commit:** code and this file in one commit on the branch (see `git log -1`).

## What shipped

A Tier 3 Archive world at `/work/shot-share/`, wrapped in `ArchiveProjectLayout` (top archive nav + bottom
TitleBlock), with exactly one `<h1>` (`Shot_Share`). Media-led: four repository screenshots carry the page,
with one architecture diagram and a commit ledger as the only non-photographic evidence.

Files (all inside the assigned ownership):
- `src/worlds/shot-share/World.astro` (773 lines)
- `src/content/projects/shot-share.mdx` (metadata + two short body paragraphs, 64 lines)
- `src/assets/projects/shot-share/dark-search.webp` (1440×900, search page in the dark theme)
- `src/assets/projects/shot-share/home-feed.webp` (1440×926, home feed, light theme)
- `src/assets/projects/shot-share/mobile-post.webp` (585×1266, post detail at phone width)
- `src/assets/projects/shot-share/create-post.webp` (1110×1040, Create Post + browser preview)

Nothing outside these paths was modified. No new dependencies.

## Page structure

1. Masthead: `SS-00`, course/university/domain line, H1, lede, team chips, four spec rows.
2. `SS-A` hero: dark-theme search page with results.
3. `SS-B` "Post once, find it while you type": MDX body + uploads/search/feed notes, home-feed capture,
   phone-width post capture with the likes/comments/notifications copy.
4. `SS-C` "One router, an allow-list and prepared statements": router prose, construction notes, Create Post
   capture explaining the upload path, file-by-file list, 8-node `ArchitectureDiagram`.
5. `SS-D` "Three authors, one history": commit ledger (19 / 8 / 14 of 41) with README-derived areas.
6. `SS-E` "What it does not do": search, inbox, CSRF, Cats key limits; provenance line; repo link.

Palette is a dark warm-tinted HHT set through `world.theme` (`#0C0A09` bg, `#F5F1EA` fg, `#B91C1C` accent,
`#EF4444` accent text). Verified in the browser: `main` and `body` compute to `rgb(12, 10, 9)` and the H1 to
`rgb(245, 241, 234)`, so `worldCss()` is not losing to the token defaults on this page.

Attribution is exact, from Git: hussainali7 19, yalkhedri0 14, AbdulazizHassan03 8 (`git log` at `e88ccd2`,
unshallowed). The anonymised team plan was not used. Upstream is developed 2026-07-30 → 2026-08-07 per the
README; screenshots were added later (`e88ccd2`, 2026-10-01), so `dates` are `2026-07`–`2026-08`.

## Screenshot inspection

All four images were opened and read before use. They are captures of the app with the repo's demo accounts
("Alex Rivera", "Demo User", "Sara Khalid") and illustrated sample posts. No real person's phone number,
private email, database credential or API key appears in any of them. The Cats gallery image was deliberately
not used: its photos come from The Cat API with unclear reuse terms, so only the proxy is described in text.

## Source evidence (checked against `shot_share` @ `e88ccd2`)

| Claim | Evidence |
|---|---|
| Single router with a fixed allow-list | `index.php`: session start, redirect to `auth/login.php`, `?page=` looked up in a fixed array, 404 otherwise |
| PDO with prepare-only access | 28 `prepare()` calls; no `query()`/`exec()`/`mysqli_*`; exceptions on, emulated prepares off |
| Upload hardening | `post/create.php`: `finfo` MIME check, JPEG/PNG, 2 MB cap, `bin2hex(random_bytes(16))`, file removed if the insert fails |
| Client-side search | `pages/search.php` renders cards; `assets/js/search.js` filters title/text/username/full name, `aria-live` count |
| Likes/comments create notifications | `post/like.php`, `post/comment_add.php`; insert only when the actor is not the owner |
| Cats proxy | `api/cats.php`: session required, GET only, limit clamped 1–20, cURL, generic 502 |
| Themes + sidebar persistence | `assets/js/main.js`: OS preference first, then `localStorage` for theme and collapsed sidebar |
| Five tables, cascading FKs | schema in README and `database/`; users, posts, comments, likes, notifications |

## Gates (final build)

| Gate | Result |
|---|---|
| `npm run check` | 0 errors, 0 warnings, 0 hints (261 files) |
| `npm run test` | 29 files; 454 passed, 2 skipped |
| `npm run build` | 22 pages |
| `npm run check:links` | 22 pages, 1792 URLs, 0 broken |
| `npm run test:e2e` (targeted, `E2E_PORT=4374`, `E2E_PREBUILT=1`) | `smoke` desktop + mobile passed; `layout` overflow 360/390/768/1024/1440/1920 passed; `a11y` axe desktop passed |
| Ad-hoc viewport pass (320/768/1440) | 4 images, all `naturalWidth > 0`; 1 `h1`; 6 `h2`; 0 console errors; 0 failed requests; no overflow (320 → scrollWidth 312) |

First Tab stop is the skip link with a solid outline. Not run: Lighthouse, subpath build (`/HHT`).

## Evidence paths

Captures from the ad-hoc pass: `C:/Users/hanwd/AppData/Local/Temp/opencode/shot-share-e2e/`
(`shot-share-{320,768,1440}.png` plus crops). They are outside the repo on purpose; the committed ownership
list did not include a QA folder. The ad-hoc script was deleted after use — the reproducible checks are the
repo's own Playwright specs listed above.

## Limitations and risks

- Inbox copy says notifications keep their unread dot because `is_read` is never written; if a later commit
  changes that, the sentence needs revisiting.
- Likes/comments/delete have no CSRF token, stated as a known limit. The Cats API key lives in the repo; the
  page says to move and rotate it.
- The theme relies on `[data-world]` winning over the token defaults. It does on this page (checked), but the
  shared `worldCss()` selector is the same one flagged in `W-GU`; any change there should be re-verified here.
- `create-post.webp` is a crop of `create-post.png` (sidebar trimmed) so the form reads at column width;
  `dark-search.webp` is a top-aligned crop of `dark-mode.png`. Both keep the app's own pixels.
