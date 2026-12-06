# Spatial Network (repo `Spacial-Network`)

Flagship case study. Repo spelling is `Spacial-Network`; the product title in the app is "Spatial Network". Evidence cut: `main` at `1a73ab6` (2026-11-09). Research cache: `C:/Users/hanwd/.t3/hht-research-cache/{repos/Spacial-Network,assets/spatial-network,r2b}`.

## 1. Identity

- VERIFIED — [hussainhht/Spacial-Network](https://github.com/hussainhht/Spacial-Network), public, no licence file (`licenseInfo` null), not a fork. Created on GitHub 2026-09-29. The history was imported from the Reboot01 Gitea instance (Gitea-style merge commits "Merge pull request '…' (#N)", `learn.reboot01.com` remotes in merge messages). First commit 2026-08-20 ("start social-network first day"), last 2026-11-09.
- VERIFIED — three distinct deployments of one codebase:
  - `https://social.l3acler.com/` — HTTP 200, Cloudflare-fronted, redirects client-side to `/login?next=%2F`. This is the **full app** (Go backend, real sign-in form, WebGL canvas; `/api/health` returns 404 so there is no public health route). Production setup came from the `l3acler` PRs #3/#4 (Proxmox + Cloudflare Tunnel, Docker/Nginx). Public pages only checked; no account created.
  - `https://hussainhht.github.io/Spacial-Network/` (the CV link) — HTTP 200. This is a **static, backend-free demo** built with `NEXT_PUBLIC_DEMO_MODE=true`: a "DEMO" badge, seeded fictional users (Nova Reed, Orion Vale…), data in the browser (`frontend/src/demo/{seed,store,api}.ts`), described as "Interactive demo with fictional local data and no live backend" (`layout.tsx`, `docs/deployment/LIVE_DEMO.md`). PRs #1/#2 (hussainhht, 2026-10-27) added it.
  - Local Docker Compose (`compose.yaml`).
- Recommended link for the portfolio: **GitHub Pages demo** (explorable without signing up, no backend to keep alive) plus the repo; keep `social.l3acler.com` as "production deployment" secondary because it is hosted by a teammate account and may go offline.

## 2. Purpose

VERIFIED — A privacy-aware social platform (profiles, follows, posts with three visibility tiers, comments, likes, public/private groups with events, private and group chat, realtime notifications) wrapped in an ambient WebGL solar-system layer. Eight selectable celestial bodies recolour the interface. Sources: `README.md`, `docs/final-state/*`, `frontend/src/components/space/README.md`.

## 3. Architecture

VERIFIED — Next.js 16 App Router frontend with route groups `(auth)`, `(main)`, `(group-settings)` (16 `page.tsx`), feature folders under `src/features/*`; one `WebSocketProvider` at the root; Go `net/http` ServeMux backend (66 route registrations in `backend/internal/router/router.go`), strict Handler → Service → Repository per package, SQLite (WAL, `SetMaxOpenConns(1)`), embedded migrations, Gorilla WebSocket hub at `/api/ws`, validated upload storage, two-tier token-bucket rate limiter. Cross-feature calls go through small local interfaces (e.g. `Notify`) wired in `router/dependencies.go`.

`architectureGraph`
```json
{"nodes":[{"id":"browser","label":"Browser","layer":"client"},{"id":"next","label":"Next.js 16 App Router (React 19)","layer":"frontend"},{"id":"space","label":"Space layer: R3F Canvas + CSS theme tokens","layer":"frontend"},{"id":"ws-client","label":"WebSocketProvider (one socket, offline queue)","layer":"frontend"},{"id":"api","label":"Go net/http ServeMux + session and rate-limit middleware","layer":"backend"},{"id":"domain","label":"Domain services: groups, posts, comments, followers, chat, notifications, search","layer":"backend"},{"id":"hub","label":"Gorilla WebSocket hub /api/ws","layer":"backend"},{"id":"sqlite","label":"SQLite (WAL, embedded migrations)","layer":"data"},{"id":"uploads","label":"Uploads volume","layer":"data"},{"id":"glb","label":"9 optimised GLB planets (Git LFS)","layer":"assets"},{"id":"docker","label":"Docker Compose, Nginx, GHCR image, Cloudflare Tunnel","layer":"ops"}],"edges":[{"from":"browser","to":"next","label":"HTML/RSC"},{"from":"next","to":"api","label":"credentialed REST"},{"from":"ws-client","to":"hub","label":"typed JSON events"},{"from":"api","to":"domain","label":"user id from session"},{"from":"hub","to":"domain","label":"event router"},{"from":"domain","to":"sqlite","label":"SQL, transactions"},{"from":"domain","to":"uploads","label":"validated media"},{"from":"domain","to":"hub","label":"SendToUser(userId, event)"},{"from":"space","to":"glb","label":"useGLTF cache"},{"from":"docker","to":"api","label":"packages and fronts"}]}
```

## 4. Tech stack

VERIFIED (`frontend/package.json`, `backend/go.mod`): Next ^16.4.5, React ^19.2.8, TypeScript ^5.9.3, Tailwind 4 plus CSS Modules, Three ^0.185.1, @react-three/fiber ^9.7.0, @react-three/drei ^10.7.8; Go 1.26.5, mattn/go-sqlite3 v1.14.50, gorilla/websocket v1.5.3, x/crypto v0.55.0 (bcrypt). Docker, Docker Compose, Nginx, GitHub Actions (`nextjs.yml`, `deploy-livedemo.yml`, `production-validation.yml`, `publish-ghcr.yml`). Size at HEAD: ~24.3k lines of Go (incl. tests), ~46.2k lines of TS/TSX/CSS, 179 top-level Go `Test*` functions in `backend/tests` (29 for groups/events) plus 5 Playwright specs and 8 `.test.mjs` files in `frontend/tests`. Not run on this host (no Go build of the whole app attempted).

## 5. Verified features

- Groups: create with title/description/photo/privacy; public (join by request, creator approves) vs private (hidden, invite-only); creator-only invitations, member removal, edit/delete — `backend/internal/groups/service.go`.
- Join requests and invitations with accept/decline/cancel; events with future-date validation, `going`/`not_going` RSVP upsert, member-only reads, RSVP realtime broadcast — `event_service.go`, `event_ws.go`.
- Frontend for the above: 357 file-touches under `frontend/src/features/groups` (create, directory, tabs, invite modal with live search over WebSocket, join/cancel button, events with countdown, calendar export).
- Space layer and eight-planet theming — see sections 8–9.
- Notifications (15 triggers), private/group chat, likes, comments, search and recommendations were mostly teammates' domains (section 6).

## 6. Contribution analysis

VERIFIED — `git shortlog -sne --all` (emails withheld): `hussainali7` 224, Bader Alafoo 107 (+3 +2 `bader`), `ahmedhasan1` 97 (+2), "HUSSAIN ALI" 62 (Reboot01 platform identity), `sayedssharaf` 38, "HUSSAIN ALI H. ALI" 5 (GitHub-era), `l3acler` 5. Identity mapping per leader: `hussainali7` (git config) + "HUSSAIN ALI" (Reboot01) + "HUSSAIN ALI H. ALI" (GitHub name) = **Hussain**.

| Identity (combined) | All commits | Non-merge | Merge commits |
|---|---|---|---|
| Hussain — `hussainali7` 224 / Reboot01 "HUSSAIN ALI" 62 / "HUSSAIN ALI H. ALI" 5 | 291 of 545 (53%) | 213 (209 / 2 / 2) | 78 |
| Bader Alafoo (incl. `bader`) | 112 | 91 | 21 |
| ahmedhasan1 | 99 | 95 | 4 |
| sayedssharaf (GitHub: Sayed-Salman, 38) | 38 | 38 | 0 |
| l3acler | 5 | 3 | 2 |

- VERIFIED — project dates: first commit 2026-08-20, team phase ends with PR #77 merged 2026-09-26. Dense four-person work spans ISO weeks W35–W38 (Aug 24 – Sep 20); non-merge commits per week W35 63, W36 89, W37 142, W38 114, then 6 in W39/W40. "~4 weeks" = VERIFIED for the working window; calendar span to first deploy work is ~11 weeks (solo polish and demo/deploy by `hussainhht` and `l3acler` Oct 27 – Nov 9).
- VERIFIED — **team of 4** by distinct authors (Hussain, Bader Alafoo, ahmedhasan1, sayedssharaf) plus `l3acler` (deployment account; 3 non-merge commits, workflows/Docker). GitHub handles confirmed from the API: `Sayed-Salman`, `l3acler`, `hussainhht`. `ahmedhasan1` exists on GitHub but identity link is UNVERIFIED (Reboot01 handle); Bader Alafoo has no verified GitHub handle (Reboot01 `balafoo` returns 404 on GitHub). Whether `l3acler` is one of the four is UNVERIFIED.
- VERIFIED — **PR counts.** GitHub itself holds only 4 merged PRs: #1/#2 by `hussainhht` (demo mode, +3,879 / −279 and +3), #3/#4 by `l3acler` (Proxmox/Cloudflare and Docker/Nginx fixes, +1,162 / +1,062). The earlier 58 PRs were merged on Reboot01 Gitea and survive only as merge commits ("Merge pull request '…' (#N) from branch into main"), PR numbers up to #77 (19 numbers absent, i.e. closed or never merged). Total merged = **58 (Gitea, 45 into `main`, 13 into feature branches) + 4 (GitHub) = 62**. "50+ merged PRs" = VERIFIED. The README's "more than 70 reviewed pull requests" is **CONFLICT/overstated**: 70+ is the highest PR number, not the merged count.
- VERIFIED — **he merged 53 of 58** Gitea PRs (all via the Reboot01 "HUSSAIN ALI" identity), Bader Alafoo 3, ahmedhasan1 2; plus 2/2 GitHub PRs split with `l3acler`. Weekly merges (Mon-start): W35 5, W36 11, W37 13, W38 28, W39 1 — integration load peaked in the last week.
- VERIFIED (proxy) — PR authorship is not stored in git for Gitea PRs. Using the dominant committer of each merged branch: Hussain 23, ahmedhasan1 13, Bader Alafoo 11, sayedssharaf 11 (Hussain touched 29 of 58 branches). Merged by him but authored by others: 31. Authored by him and merged by him: 22. Treat "50+ PRs" as "integrated 50+ PRs"; do NOT say he authored 50.
- VERIFIED — area ownership by file-touch counts, non-merge commits only (line numstat unavailable on the partial clone): `backend/internal/groups` 117 of 125 touches Hussain; `frontend/features/groups` 333/357; `frontend/components/space` 98/108; `3d/` and `frontend/public/models` 98/98; `features/settings` 22/28; `features/universe-home|solar-system|universe-transition` (removed prototype) 200/200; `backend/internal/websocket` Bader 22/23; `backend/internal/chat` Bader 21/29; `backend/internal/followers` + `users` mostly Sayed/Hussain; `backend/internal/posts|comments|likes|share` mostly ahmedhasan1. `git blame` at HEAD: `groups/transactions.go` 188/188 Hussain, `groups/service.go` 394/439, `groups/event_service.go` 138/145, `space/modelsRegistry.ts` 351/354, `PlanetPreferenceProvider.tsx` 278/278, `PlanetBackground.tsx` 270/356 (Bader 86), `AppearanceSettings.tsx` 100/161 (Bader 61).
- VERIFIED (leadership artefacts, all authored by Hussain): `docs/TODO/01_leader_groups_events.md` … `04_*.md` created 2026-08-28 (four "Person 1–4" domain checklists, Person 1 file named "leader"; teammates later ticked their own); `docs/social_network_master_timeline.csv` (3-week plan with dependency gates and weekly "MEETING + PR" checkpoints D3/D6/D9/D12/D15/D18/D21); `docs/meeting/Git_workflow_documentation_deck.pptx` (2026-08-29); `docs/git-docs/BRANCHING_STRATEGY.md` and `CONVENTIONAL_COMMITS.md`. README names him "Team Lead". "Ran meetings / set priorities" = USER-REPORTED, supported by the plan and deck but no meeting minutes exist in the repo.
- **AI involvement — VERIFIED substantial, disclose.** (a) `agents/universe-home-v1/` (commit `b5cbc24`, 2026-09-10, `hussainali7`; deleted `1f388c1`): a "four-agent execution package" with prompts `01_AGENT_3D_SCENE` … `04_AGENT_INTEGRATION_UX`, run in parallel sessions; the resulting cinematic route-intercepting 3D prototype (≥60 files) was abandoned and removed 2026-09-13 (`92e9787`, "rest to defult"). (b) `docs/ai-handoff/*` ("Target Audience: Future AI Agents … writing the root README.md"), `docs/project-review/*`, `docs/runtime-review/*`, `docs/final-state/*` are AI-generated audits/handoffs committed by Hussain. (c) `frontend/AGENTS.md` + `CLAUDE.md` are the stock `next dev` agent-rules block. (d) No `Co-authored-by` trailers anywhere. The surviving ambient planet layer was written after that prototype (`PlanetBackground`, 2026-09-14/15, branch `feat/style.planet`); the exact human/AI split inside any file is UNVERIFIED. The leadership, groups/events domain commits and architecture decisions are traceable to him; label LLM assistance honestly.
- UNVERIFIED — "shortlisted for Reboot01 Project of the Month" appears nowhere in the repo (grep). USER-REPORTED only; the site must say **shortlisted, not winner**.

## 7. Engineering challenges

- VERIFIED — transactional membership: accept/decline paths run in one `tx`, re-check state, then use `WHERE status='pending'` plus a rows-affected guard so a racing second response loses with a conflict error; acceptance also resolves overlapping pending request/invitation for the same pair (`groups/transactions.go:5–188`). Partial unique indexes (`20260906120000_pending_group_attempts`) allow history while allowing only one *pending* attempt.
- VERIFIED — authorization decided at service layer, never client side: creator-only review/invite/remove; private groups return `ErrGroupNotFound` (404) to outsiders to avoid leaking existence (`service.go:91–109`).
- VERIFIED — realtime permissions re-derived per send/history/broadcast, not cached on the socket; RSVP broadcast fans out to current members only after persist (`event_ws.go`, README "Authorization re-checked at the door").
- VERIFIED — parallel migrations on four branches without collisions: 14-digit UTC timestamps, `embed.FS`, one transaction per migration, auto-run on start; 32 up/down pairs at HEAD (README says 30 — minor CONFLICT).
- VERIFIED — 3D redesign: the route-intercepting solar-system concept broke deep links and mobile; replaced by a non-blocking ambient layer (README "Engineering Highlights").

## 8. Logic to port

**Membership state machine** (`groups/transactions.go`, `service.go`):

```text
RequestToJoin(group, user):            [service.go:241]
  require group.privacy == public       else ErrJoinRequestNotAllowed
  require user not a member             else ErrAlreadyMember
  require no pending request            else ErrJoinRequestAlreadyPending
  insert join_request(status=pending) ; notify(creator)
CreateGroupInvitation(group, inviter, invitee):      [service.go:336]
  require inviter == group.creator      else ErrNotGroupCreator
  require inviter != invitee, invitee exists, not a member, no pending invite
  insert invitation(status=pending) ; notify(invitee)
RespondToJoinRequest(group, req, actor, status):     [transactions.go:5]
  BEGIN
  g = SELECT creator_id, privacy FROM groups
  require actor == g.creator ; require g.privacy == public
  r = SELECT user_id, status FROM group_join_requests WHERE id=req AND group_id=group
  require r.status == pending
  UPDATE ... SET status=? WHERE id=? AND status='pending' ; rowsAffected must be 1  (else conflict)
  if status == accepted: establishMembership(tx, group, r.user)
  COMMIT                                  # any early return rolls back (defer tx.Rollback)
RespondToInvitation(invitation, user, status):       [transactions.go:80]
  same shape, ownership check is invited_user_id == user
establishMembership(tx, group, user):                [transactions.go:153]
  INSERT group_members(role='member') ON CONFLICT(group_id,user_id) DO NOTHING
  UPDATE group_join_requests  SET accepted WHERE group,user AND pending
  UPDATE group_invitations    SET accepted WHERE group,invitee AND pending
```

Demo states: `none → pending (request) → accepted|declined|cancelled`; `invited → accepted|declined`; accepted ⇒ member (idempotent). Events: `CreateEvent` requires future time, existing group, membership; `RespondToEvent` requires event access then `UPSERT(event_id,user_id)`; creator is notified unless they responded themselves; broadcast `group_event_response_updated` to all members (`event_service.go:17,115`).

**Schema** (`backend/pkg/db/migrations/sqlite/`): `groups(id, creator_id→users, title, description, group_photo, privacy CHECK in (public,private), created_at, updated_at)`; `group_members(group_id, user_id, role CHECK in (creator,member), joined_at)` + UNIQUE(group_id,user_id); `group_invitations(group_id, invited_by, invited_user_id, status CHECK in (pending,accepted,declined))`; `group_join_requests(group_id, user_id, status CHECK …)`; both with a partial UNIQUE index `WHERE status='pending'`; `events(group_id, created_by, title, description, event_time, image_path)`; `event_responses(event_id, user_id, response CHECK in (going,not_going), UNIQUE(event_id,user_id))`; `group_messages(group_id, user_id, content)`; `posts.group_id` nullable (one `posts` table, not four).

**WebSocket event types** (`backend/internal/*`, mirrored in `frontend/src/lib/websocket/types.ts`): `user_online`, `user_offline`, `online_users`, `private_message`, `group_message`, `typing`, `mark_read`, `messages_read`, `invite_user_search`, `invite_user_search_results`, `notification`, `group_event_response_updated`, `follow_removed`, `error`. Envelope `{type, payload}`; hub `map[userID]map[*Client]bool` under `sync.RWMutex`; `SendToUser(userID, event)`.

**Three.js space layer** (`frontend/src/components/space/`): `SpaceBackground` (root, no WebGL) = ~2,300 seeded stars (LCG seed 4829104) batched into <50 SVG paths + CSS drift. `PlanetBackground` inside `AppShell` = one persistent R3F `<Canvas>` (fov 45, camera z = 4×2.6, `CANVAS_SCALE` 2.6 so the Moon and Saturn rings have transparent room, `dpr [1,1.25]`, `frameloop="demand"`, `antialias`, no shadows). Lights: one ambient + one directional per planet. Hierarchy: `PlanetEntrance` (2.1 s cubic reveal from the side) → `PlanetIdleMotion` → configured orientation/responsive scale → `AxialRotation` → `PlanetModel`; Earth only adds `OrbitingCompanion` Moon (orbit radius 2.75, 0.042 rad/s, scale 0.18, inclination 0.3). Performance: `FrameGovernor` caps ~50 FPS via rAF + `invalidate()`, stops when `document.hidden`; refs mutated in `useFrame` (no React state, no per-frame allocation, delta clamped 0.1); GLTF cache gate loads the next model before swapping so rapid clicks cannot commit a stale body; Canvas not mounted when the 3D toggle is off (no GLB request); reduced-motion renders one frame; WebGL feature check with fallback; scroll-follow rotation 0.0018 rad/px; viewport tiers mobile ≤760, tablet ≤1100.

`planetThemes` — verbatim from `modelsRegistry.ts` (also `assets/spatial-network/planet-themes.json` with scene params, authors, licences). Each theme sets 9 CSS variables on the `AppShell` root via inline style (`--planet-accent|-hover|-active|-soft|-border|-border-strong|-glow|-surface-tint|-focus-ring`); `globals.css` defines the Earth defaults. 48 CSS/TSX files consume them (`accent` 95 uses, `accent-soft` 91, `surface-tint` 89, `border-strong` 83, `border` 78, `glow` 59, `accent-hover` 52, `focus-ring` 48, `accent-active` 27): buttons, links, active tabs, cards' tint, input focus rings, nav node glow, the browser `accent-color`.
```json
{"earth":{"accent":"#69aef0","hover":"#86c3f7","active":"#285f96","soft":"rgba(82,157,224,0.1)","border":"rgba(103,178,239,0.18)","borderStrong":"rgba(103,178,239,0.34)","glow":"rgba(66,145,218,0.14)","tint":"rgba(50,114,178,0.045)","focus":"#78b6ef","companion":"moon"},
"mercury":{"accent":"#b7c0ca","hover":"#d7dde4","active":"#59636f","soft":"rgba(183,192,202,0.085)","border":"rgba(183,192,202,0.17)","borderStrong":"rgba(203,213,225,0.31)","glow":"rgba(183,192,202,0.11)","tint":"rgba(183,192,202,0.035)","focus":"#cbd5e1"},
"venus":{"accent":"#dfb46a","hover":"#f0cd8c","active":"#876126","soft":"rgba(223,180,106,0.09)","border":"rgba(223,180,106,0.18)","borderStrong":"rgba(240,205,140,0.31)","glow":"rgba(202,145,57,0.12)","tint":"rgba(223,180,106,0.038)","focus":"#e8c17e"},
"mars":{"accent":"#d8794e","hover":"#ed9a72","active":"#883e26","soft":"rgba(216,121,78,0.09)","border":"rgba(216,121,78,0.18)","borderStrong":"rgba(237,154,114,0.31)","glow":"rgba(196,76,35,0.12)","tint":"rgba(216,121,78,0.04)","focus":"#e58b63"},
"jupiter":{"accent":"#c7a27c","hover":"#dec19f","active":"#755334","soft":"rgba(199,162,124,0.085)","border":"rgba(199,162,124,0.17)","borderStrong":"rgba(222,193,159,0.3)","glow":"rgba(181,128,76,0.11)","tint":"rgba(199,162,124,0.036)","focus":"#d1b18e","emissive":0.24},
"saturn":{"accent":"#d8c188","hover":"#ead9aa","active":"#7b6735","soft":"rgba(216,193,136,0.085)","border":"rgba(216,193,136,0.18)","borderStrong":"rgba(234,217,170,0.31)","glow":"rgba(196,166,92,0.11)","tint":"rgba(216,193,136,0.036)","focus":"#dfca96"},
"uranus":{"accent":"#6fcfd3","hover":"#99e3e4","active":"#287780","soft":"rgba(111,207,211,0.085)","border":"rgba(111,207,211,0.17)","borderStrong":"rgba(153,227,228,0.3)","glow":"rgba(76,185,192,0.11)","tint":"rgba(111,207,211,0.035)","focus":"#82dadd","tiltRadians":1.7},
"sun":{"accent":"#e5a13c","hover":"#f2bd65","active":"#925713","soft":"rgba(229,161,60,0.09)","border":"rgba(229,161,60,0.18)","borderStrong":"rgba(242,189,101,0.31)","glow":"rgba(222,139,33,0.12)","tint":"rgba(229,161,60,0.038)","focus":"#edb252","emissive":0.34,"ambient":0.06,"directional":0.75}}
```

Planet themes VERIFIED: **Earth (default), Mercury, Venus, Mars, Jupiter, Saturn, Uranus, Sun** — plus the Moon as an Earth-only companion (not selectable). Preferences in `localStorage` (`social-network:planet`, `…:planet-model-enabled`, `…:planet-scroll-follow`), synced across tabs.

**Textures/models (licence).** Nine GLBs (Git LFS, 132-byte pointers in git; real bytes via `media.githubusercontent.com`) optimised with glTF-Transform v4.5.0 (dedupe, prune, weld, WebP textures; Earth drops the baked Clouds mesh and renders clouds/atmosphere procedurally in `earthMaterials.ts`). Embedded `asset.extras` records **CC-BY-4.0, Sketchfab**: Earth — Shubhanshu Soni; Mercury — Danny.Gallegos; Mars ("8K Mars") — WeepingSleet; Jupiter — Mieke Roth; Saturn — Nestaeric; Sun — SebastianSosnowski; Moon ("NASA CGI Moon Kit") — Thomas Flynn. **Venus and Uranus: author and licence UNRESOLVED** (source files say `fab-model-conversion`, a Fab marketplace export, no metadata). CC-BY requires visible attribution; the repo README has no credits section (`grep` found none). If the portfolio reuses models: attribute each, drop or replace Venus/Uranus, or use procedural spheres.

## 9. Visual identity

VERIFIED — dark cosmic UI. Base tokens (`globals.css`): `--space-bg-deep #050816`, `-mid #080b1a`, `-soft #0b1026`, `-elevated #10152f`; text heading `#f8fafc`, body `#d8def0`, label `#cbd5e1`, muted `#94a3b8`, placeholder `#64748b`; border `rgba(148,163,184,0.2)`/`0.32`; card `rgba(13,17,38,0.55)`; error `#fca5a5` on `rgba(248,113,113,0.12)`; radii 20/10/8; nav label `#e9efff`. **Fonts: no webfont**, system stack (`ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial`). Patterns: Floating Orbital Nav (SVG arc with satellite dots, node buttons; mobile bottom nav), top bar with ⌘/Ctrl+K universal search, translucent cards with `backdrop-filter` (112 uses — heavy), segmented tabs, toasts, lightbox. Motion: route enter 220 ms / exit 140 ms on `cubic-bezier(0.22,1,0.36,1)`, planet entrance 2.1 s, twinkling stars; 43 reduced-motion references. Each theme tints accent, borders, glow and focus ring but never the dark base.

## 10. Assets

VERIFIED — staged in `assets/spatial-network/` (≈13 MB, manifest.json with origin and licence per file): README art (`hero.svg`, `home-feed.png`, `group-page.png`, `appearance-settings.png`), live captures of both deployments (1440×900 and 390×844), `earth-final.glb` (3.95 MB), `saturn-final.glb` (2.84 MB; CC-BY, attribution required), eight `theme-<planet>.jpg` captures (1280×800 JPEG), `planet-themes.json`, `pr-timeline.json`. Repo has no project licence: treat everything as "repository evidence only; confirm permission". Avatars in the demo are SVGs in `frontend/public/demo/avatars/` (own, fictional). Private path text in `docs/` (a teammate's local directory) must not be copied.

## 11. Screenshots

VERIFIED — Playwright (Chromium, SwiftShader) captures of `social.l3acler.com` sign-in (the only public page without an account) and the GitHub Pages demo home; the eight theme captures show the recolour on the Settings page (Mars capture inspected: orange accent on tabs, nav nodes, selected card). The WebGL planet itself did not render in the headless captures; the README's `appearance-settings.png` is the authentic Earth view with the eight-planet picker. No account was registered anywhere.

## 12. Metrics claims

| Claim | Source | Status | Evidence |
|---|---|---|---|
| Team Lead & Full-Stack Developer | CV / README | VERIFIED (title self-declared) | README "Team Lead"; he wrote TODO split, timeline, workflow deck; 53/58 PR merges; 291/545 commits |
| 4-member team | CV | VERIFIED | four non-merge authors; `l3acler` extra account for deployment |
| ~4 weeks | CV / README | VERIFIED (work window) | W35–W38 2026-08-24…09-20; total span 2026-08-20 → 11-09 |
| Domain-owned vertical slices | CV / README | VERIFIED | `docs/TODO/01–04`, file-touch table above |
| He ran meetings, set priorities | CV | USER-REPORTED | planning docs support; no minutes |
| 50+ merged PRs | CV | VERIFIED | 58 Gitea merge commits + 4 GitHub = 62; README "70+" CONFLICT (highest number) |
| PRs "integrated by him" | CV | VERIFIED | 53/58 merged under his Reboot01 identity; authored (proxy) 23 |
| Groups, invitations, join approvals, events end-to-end (schema, Go, REST, React) | CV | VERIFIED | migrations `d9cbcca`; `groups/*.go` 117/125; `features/groups` 333/357; `transactions.go:5–188` |
| Server-side authorization + transactional membership | CV | VERIFIED | `transactions.go`, `service.go:91,241,298,336` |
| Three.js space layer + settings | CV | VERIFIED (shared) | `space/` 98/108 touches; `modelsRegistry.ts` 351/354 lines; Bader 86 lines of `PlanetBackground.tsx`, 61 of `AppearanceSettings.tsx` |
| Eight planet themes recolour UI | CV | VERIFIED | `modelsRegistry.ts`, `AppShell.tsx:44`, theme screenshots |
| Shortlisted (not won) Project of the Month | CV | USER-REPORTED | not in repo; do not state as winner |
| Stack Go/Next/React/TS/SQLite/WS/Three/Docker | CV | VERIFIED | `go.mod`, `package.json`, `compose.yaml` |

## 13. Portfolio demo opportunities

1. **Planet theme switcher** — Three.js sphere with procedural/own texture plus the real nine-token palettes from `planet-themes.json`; choosing a planet recolours the whole page (accent, border, glow, tint, focus ring). Mirrors the real behaviour (tokens on a root element, 3D toggle, reduced-motion single frame, demand rendering).
2. **Membership state-machine** — interactive diagram: public group request → creator approve/reject; private invite → accept/decline; shows the `WHERE status='pending'` guard by letting two clients race, and the idempotent `ON CONFLICT DO NOTHING`.
3. **PR timeline chart** from `pr-timeline.json` (W35–W39 merges by branch author vs merger, with the PR-number caveat) and a commits-by-area bar from `r2b/areas.json`.
4. **SVG architecture** from the `architectureGraph`; **WebSocket event catalogue** as a hover list.
5. Link out: GitHub Pages demo (explore) and repo. If Three.js assets are reused, ship only attributed CC-BY models and mark Venus/Uranus as replaced.

## 14. Lessons and open questions

- VERIFIED (from `docs/` and README): 3D must support navigation, not own it — the abandoned route-intercepting prototype cost 60+ files; one `posts` table with nullable `group_id` beat four parallel tables; timestamped embedded migrations let four branches add schema without ordering fights; re-check permissions at each send, not per socket; weight the rate limiter so feed scrolling is cheap.
- USER-REPORTED: leading by splitting into vertical slices and keeping the dependency gates (profiles → privacy/chat, groups → group posts/chat, notifications) visible. The repo supports the plan; the reflection itself is not documented.
- UNVERIFIED: whether Bader Alafoo/ahmedhasan1 have public GitHub handles; whether `l3acler` is a fifth person or a teammate's alias; Venus/Uranus model licences; exact line-level authorship (line `numstat` not computed); the Project of the Month shortlist; any meeting minutes.
- Risk: the repo ships GLBs under CC-BY with no credits page; heavy `backdrop-filter` usage is not suited to the portfolio's "no glass overload" rule — borrow the token mechanism, not the glass.
