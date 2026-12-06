# Null Pointer Forum (`Forum---A-Programming-Community-Platform`)

## 1. Identity

- VERIFIED — [hussainhht/Forum---A-Programming-Community-Platform](https://github.com/hussainhht/Forum---A-Programming-Community-Platform), public, `main` at `de4bf31` (304 commits), `origin/live-demo` at `10a8fe9` (306 commits). GitHub created `2026-05-06`, pushed `2026-10-27` UTC; team commits span `2025-08-18` to `2026-10-28` (mirrored at `l3acler/Forum`). Unarchived; no repo licence detected.
- VERIFIED — Live static preview at [https://hussainhht.github.io/Forum---A-Programming-Community-Platform/](https://hussainhht.github.io/Forum---A-Programming-Community-Platform/) (`live-demo` branch, HTTP 200, title `Null Pointer · Forum Demo`).

## 2. Purpose

VERIFIED — Full-stack programming community forum built in Go + SQLite + server-rendered HTML/CSS, featuring 8 language boards, block-based post composer, likes/dislikes, multi-category filtering, user profiles with avatar uploads, Docker packaging, and a Chroma-highlighted Code Playground. A static browser preview (`origin/live-demo:demo/`) replays the real Go templates/CSS without a backend. Sources: `README.md`, `Internal/api/server.go`, `origin/live-demo:demo/README.md`.

## 3. Architecture

VERIFIED — Layered Go monolith (`main.go` → `Internal/api` handlers → `Internal/service` validation/auth → `Internal/query` SQLite SQL → `database/db.sql`). Uses Go 1.22+ method-aware `http.ServeMux` on port `7777` and `html/template`. The `live-demo` branch adds a pure-JS template interpreter (`demo/src/original/template.js`) and `localStorage` state (`storage.js`) that renders the unmodified `web/templates/*.html` and `web/static/css/*.css`.

`architectureGraph`
```json
{"nodes":[{"id":"http","label":"net/http ServeMux (:7777)","layer":"protocol"},{"id":"api","label":"Internal/api handlers & TempBlocks","layer":"protocol"},{"id":"svc","label":"Internal/service (bcrypt, Chroma)","layer":"domain"},{"id":"query","label":"Internal/query SQLite queries","layer":"data"},{"id":"db","label":"SQLite forum.db (8 tables)","layer":"data"},{"id":"tmpl","label":"html/template + dynamic CSS vars","layer":"presentation"},{"id":"demo","label":"live-demo JS template interpreter","layer":"presentation"}],"edges":[{"from":"http","to":"api","label":"routes & session_id cookie"},{"from":"api","to":"svc","label":"auth, posts, reactions, highlight"},{"from":"svc","to":"query","label":"parameterized SQL"},{"from":"query","to":"db","label":"go-sqlite3"},{"from":"api","to":"tmpl","label":"PageData / CategoryTheme"},{"from":"demo","to":"tmpl","label":"reuses real templates + localStorage"}]}
```

## 4. Tech stack

- VERIFIED — `go.mod`: Go `1.23.1`, `github.com/mattn/go-sqlite3 v1.14.32`, `github.com/google/uuid v1.6.0`, `golang.org/x/crypto v0.41.0` (bcrypt), `github.com/alecthomas/chroma/v2 v2.20.0`.
- VERIFIED — Multi-stage `Dockerfile` (`golang:1.23.1-alpine` CGO build with `sqlite-dev` → `alpine:latest` runtime on port `7777`). Static preview (`origin/live-demo:demo/package.json`) uses Vite + vanilla ES modules.

## 5. Verified features

- Registration, login, logout, `bcrypt.DefaultCost` hashing, `HttpOnly`/`SameSite=Lax` 24h `session_id` cookie — `Internal/api/login.go:48-55`, `register.go`, `service/Authentication.go:93-100`.
- Block-based post composer (`text`/`code`/`link` blocks stored as JSON in `posts.content`, staged per-session in `Server.TempBlocks`) — `Internal/api/createPost.go:13-130`, `model/models.go:5-20`.
- 8 language categories (`golang`, `javascript`, `rust`, `ruby`, `python`, `matlab`, `brainfuck`, `java`) with per-language dynamic CSS themes — `database/db.sql:76-86`, `Internal/api/categoryhand.go:17-100`.
- Multi-category + search + sort (`latest`/`popular`/`comments`) discovery feed (12/page) — `Internal/api/discover_posts.go:11-92`, `query/post.go:362-420`.
- Post/comment likes & dislikes, comments, password change, profile photo upload (`<=5MB` JPG/PNG/GIF) — `Internal/api/postInteractions.go`, `commentInteractions.go`, `editProfile.go:97-166`.
- Code Playground with Chroma syntax highlighting + LF/CRLF + UTF-8 BOM + file download — `Internal/api/playground.go`, `service/playground.go`.
- **No moderation/admin dashboard**: `Admin dashboard` is unchecked in `README.md`; only `help-privacy.html` mentions contacting admins.

## 6. Contribution analysis

- VERIFIED — `main` (`de4bf31`, 304 commits): `hussainali7` 193 + `hussainhht` 1 (194 linked on GitHub API) + `HUSSAIN ALI` 1 (Reboot01 identity) = 195 his; teammates `Bader Al3foo` 36 + `Bader` 15 + `Bader Alafoo` 15 (66 total), `basayed` 35, `shalkaabi` 6, `root` 2. `origin/live-demo` (`10a8fe9`, 306 commits) adds 2 commits (`71a9d46`, `10a8fe9`) by `hussainhht`.
- VERIFIED — Mirror `l3acler/Forum` (`gh api` contributors): `hussainhht` 111, `Coder1002` 81 (his, probable alt identity; 111+81=192), `l3acler` 66, `basayed` 35, `shalkaabi` 6. Zero PRs.
- VERIFIED — Areas (`git log --name-only`): `hussainali7`/`hussainhht` dominates `web/` (589 touches), `Internal/` (275), `database/` (48), `Dockerfile`, `demo/` (115, 100% of `live-demo` adapter/tests); `Bader*` (`l3acler`) contributed across `Internal/` (105), `web/` (92), `backend/`/`handlers/`; `basayed` touched `Internal/` (43), `web/` (21); `shalkaabi` touched `Internal/` (12), `migrations/` (7).
- UNVERIFIED — AI involvement: zero `Co-authored-by` trailers and no `AGENTS.md`/`CLAUDE.md`.

## 7. Engineering challenges

- VERIFIED — Dynamic per-language theming without duplicated templates: `categoryhand.go:17-100` injects a `CategoryTheme` struct into `<style id="dynamic-category-theme">` inside `root.html:14-38` to drive `category-base.css`.
- VERIFIED — Zero-duplication static demo (`origin/live-demo`): instead of rewriting the UI in React, `demo/src/original/template.js` safely interprets the subset of Go `html/template` directives (`if`, `range`, `eq`, `contains`) without `eval` and escapes dynamic text against `seed.js` / `localStorage`.
- VERIFIED — Legacy `forum` binary (ELF) & `forum.db` checked into `main` (Docker image copies `./forum.db`); static preview intentionally disables password inputs and replaces avatars with local 128×128 JPEGs.

## 8. Algorithms & logic to port

VERIFIED — **Featured post engagement decay** (`Internal/query/post.go:260-271`) and **Go template adapter** (`origin/live-demo:demo/src/original/template.js`):

```sql
-- Featured score (note SQL precedence: / 3600.0 + 2 evaluates after multiplication)
SELECT ..., COALESCE(((e.likes * 3 + e.comments * 5) * 1.0 /
  (strftime('%s','now') - strftime('%s', p.created_at)) / 3600.0 + 2), 0) AS featured_score
FROM posts p JOIN users u ON p.user_id = u.id JOIN engagement e ON p.id = e.post_id
ORDER BY featured_score DESC LIMIT 4;
```

## 9. Visual identity

- VERIFIED — Core (`web/static/css/root.css:1-12`, `home.css:34-50`): Obsidian violet `#140a1a` bg, `#15001f` card, `#2e0043` titlebar, `#c042ff` neon purple primary, `#ffffff` text; fonts `'Segoe UI', Tahoma, Geneva, Verdana, sans-serif` + `monospace`.
- VERIFIED — Category pages (`category-base.css:3-31`, `categoryhand.go:18-93`): `#0a0e1a` / `#1a1f2e` bg, `#242938` card, Go `#00d4ff`, Python `#3776ab`, JS `#f7df1e`, Rust `#dea584`, Ruby `#d70037`, Java `#d34949ff`; font `"Cairo", system-ui, sans-serif`.

## 10. Assets

VERIFIED — Staged in `C:/Users/hanwd/.t3/hht-research-cache/assets/null-pointer-forum/` + `manifest.json`: `live-1440.png` (1440×900, 69 KB), `live-390.png` (390×844, 33 KB), `category-go.png` (1440×1000, 303 KB), `playground.png` (1440×1000, 41 KB). No repo licence detected.

## 11. Screenshots

VERIFIED — Inspected `live-1440.png` (collapsed icon sidebar, neon-purple window cards) and `category-go.png` (Go Zone hero + code preview + 4 feature cards + Featured Posts).

## 12. Metrics claims

| Claim | Source | Status | Evidence |
|---|---|---|---|
| Team of 4 in Go + SQLite + Docker | Prompt / `README.md` | VERIFIED | `go.mod`, `Dockerfile`, `database/db.sql`; 4 public contributors |
| Largest hand-coded Go project (194 commits) | `PROJECT_INVENTORY.json` | VERIFIED | `hussainali7` 193 + `hussainhht` 1 (+1 `HUSSAIN ALI`) out of 304 on `main` |
| Static browser preview on Pages | Prompt / repo | VERIFIED | `origin/live-demo:demo/` renders real templates using `localStorage` |
| Admin / moderation tools | Prompt question | UNIMPLEMENTED | Unchecked `- [ ] Admin dashboard` in `README.md`; no moderation handlers |

## 13. Portfolio demo opportunities

Link to the live static preview or embed an interactive "Retro Window Card & Dynamic Language Theme Switcher" showcasing the 8 language CSS variable palettes + `featured_score` ranker live in-page.

## 14. Lessons and open questions

- VERIFIED — Writing a tiny non-executing Go-template interpreter (`demo/src/original/template.js`) preserved 100% visual fidelity from a server-rendered Go app onto GitHub Pages.
- UNVERIFIED — Live Go server (`./forum`) was not started locally during research; Go test coverage in `main` was not present (`*_test.go` only in `origin/live-demo:demo/tests/`).
