# ARCHIVE-ASCII — `ascii-art-web` Archive World

- **Status:** Complete — implemented by OpenCode (`opencode/deepseek-v4.1-flash-free`, worktree `t3-c2d917dd-0986c9485736f713`) and integrated/verified by Sol on `feat/archive-project-pages`.
- **Source verified:** `https://github.com/hussainhht/ascii-art-web` pinned at `6b4fc9e8134390e5e5ac946ee4d92332550a748e` (local clone `$env:TEMP\hht-archive-research\ascii-art-web`).

## Files changed (owned only)
- `src/worlds/ascii-art-web/World.astro` — Archive world wrapped in `<ArchiveProjectLayout project={project}>` with single `<h1>`, AW-00 hero + live `standard.txt` specimen plate, AW-01 overview + specification table, AW-02 browser-local banner lab (`DemoFrame kind="port"` with static no-JS fallback, bounded 1,000-char textarea, three FIGlet banner radios, three text-only theme skins, `.txt` download, and reset), AW-03 Go lookup formula & row-0–7 glyph breakdown + expandable FIGlet licence, AW-04 team attribution & honest scope comparison, AW-05 exit navigation.
- `src/worlds/ascii-art-web/banner.ts` — Pure DOM-free TypeScript port of `backend/AsciiArt.go` and `backend/PrintLine.go` (`(ch - 32) * 9 + 1`, 8 printed rows per glyph, CRLF normalisation, leading/blank/trailing LF parity, printable ASCII `0x20–0x7e` validation, 1,000-char ceiling).
- `src/worlds/ascii-art-web/preview.ts` — Client-side interactive lab wiring using `textContent` only (no HTML injection), `.txt` Blob download with object URL revocation, and keyboard-accessible controls.
- `src/worlds/ascii-art-web/themes.ts` — Three text-only plate skins (`terminal`, `normal`, `dark`), explicitly omitting copyrighted Nintendo/Mario sprites, audio, and fonts.
- `src/worlds/ascii-art-web/glyphs/{standard.txt,shadow.txt,thinkertoy.txt,FIGlet-LICENSE.txt,.gitattributes}` — Original FIGlet banner files preserved with LF line endings and upstream licence.
- `src/worlds/ascii-art-web/ascii-art-web.test.ts` & `tests/unit/ascii-art-web.test.ts` — 18 Vitest golden parity tests verified against `backend/AsciiArt.go` output (spaces, trailing spaces, multi-line/blank-line/leading/trailing LF, CRLF, non-ASCII & control rejection, 95 printable glyphs, `MAX_LENGTH` bound, unsupported banner rejection).
- `src/content/projects/ascii-art-web.mdx` — Updated verified summary, `world.hasDemo: true`, `demoLabel: "Browser banner renderer"`, `demoKind: port`, and honest distinction between Go server, GitHub Pages static theme chooser, and this browser port.

## Source verification evidence
- `main.go:23-28`: `themeTemplates` maps `mario` -> `templates/index.html`, `homepage` -> `templates/homepage.html`, `terminal` -> `templates/terminal.html`, `normal` -> `templates/normal.html`, `dark` -> `templates/dark.html`.
- `backend/Handler.go:60-90` & `main.go:190-241`: `coinCount` cookie increments on generation attempts (`MaxAge: 86400 * 365`).
- `main.go:225`: `POST /export` streams plain-text `.txt` output.
- `backend/AsciiArt.go` & `backend/PrintLine.go`: 9-line stride, 8 rows printed, non-printable ASCII rejected with HTTP 400.
- Authors verified from README: Bader Alafoo (`balafoo`), Batool Sayed (`basayed`), Hussain Ali (`hussainali7`); treated conservatively as shared work without inventing per-file authorship.

## Integrated gates run + results
- `npm run check`: 289 files, **0 errors, 0 warnings**.
- `npm run test`: 32 test files passed, **493 passed | 2 skipped** (including 18/18 ASCII-ART-WEB golden parity tests).
- `npm run build`: **25 pages** built cleanly including `/work/ascii-art-web/index.html`.
- `npm run check:links`: 25 pages, **2037 internal URLs checked, 0 broken, 0 pending**.

## Limitations
- The interactive plate is a static browser-local TypeScript port of the 8-row renderer (`standard`, `shadow`, `thinkertoy`) and does not run the Go HTTP server, `coinCount` cookie, or server `/export` endpoint.
- The 11-row `bigmoney` banner and the Mario theme's third-party sprites, audio, and font are intentionally omitted and disclosed on-page.
