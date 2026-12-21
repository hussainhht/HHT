# Live demo verification (R1)

Checked 2026-12-07 (UTC, ISO stamps in PROJECT_INVENTORY.json `liveDemo.checkedAt`). Method: `curl -sSL` (status, final URL, `<title>`), then Playwright headless Chromium load + 4–8 s wait for the important ones. Screenshots: `C:/Users/hanwd/.t3/hht-research-cache/assets/<slug>/live-1440.png` (+ `live-390.png` for T1/T2 web demos). Slugs: spatial-network, spatial-network-ghpages, devil-patrick, 3d-lim-in-solver, linearlab, make-your-game, forum, ascii-art-web, widing-app, hussainali7-netlify, gamerevive.

## Working demos

| URL | Repo | HTTP / final URL | Title | Kind | Evidence |
|---|---|---|---|---|---|
| https://social.l3acler.com/ | Spacial-Network | 200 → `/login?next=%2F` | Spatial Network | **full app** (real backend, login wall, teammate's domain) | Renders "Welcome back / Sign in to your account / Create account" with a WebGL canvas at 1440 and 390. **This is the real deployed app.** |
| https://hussainhht.github.io/Spacial-Network/ | Spacial-Network | 200 | Spatial Network | **static preview** (demo mode, no backend) | Opens straight on feed with `DEMO` badge and fictional users (Nova Reed, "A small network, a whole universe"); built by merged PRs #1/#2. CV's "Live demo" link = this one. Use it for a safe embeddable preview; use social.l3acler.com only as the "real deployment" link. |
| https://hussainhht.github.io/Devil-Patrick/ | Devil-Patrick | 200 | Devil Patrick | game | Canvas menu "Coral Row will never be the same", "An academic AI-development experiment"; same at 390 wide. |
| https://hussainhht.github.io/3d-lim-in-solver/ | 3d-lim-in-solver | 200 | Lem-in \| 3D Ant Colony Solver | full app (static, Go→WASM) | "Colony playground" with canvas; 1440 and 390. |
| https://hussainhht.github.io/LinearLab_/ | LinearLab_ | 200 | LinearLab — learn linear algebra step by step | full app (static) | Course home with EN/AR toggle, Learn/Tools/Practice nav; 1440 and 390. |
| https://hussainhht.github.io/Forum---A-Programming-Community-Platform/ | Forum---A-Programming-Community-Platform | 200 | Null Pointer · Forum Demo | static preview (browser-only data) | "Welcome to Null Pointer", featured posts, "Reset Demo Data?" dialog; 1440 and 390. |
| https://hussainhht.github.io/ascii-art-web/ | ascii-art-web | 200 | ASCII Art Web - Theme Selection | static preview | Theme chooser (Mario/Terminal/Normal/Dark). |
| https://hussainhht.github.io/make-your-game/ | make-your-game | 200 (meta-refresh → `/docs/`) | "Redirecting…" → "Character Select - Fighting Game" | game — **redirect-mismatch** (README links root, works via redirect) | Character roster, game modes render; one console TypeError (`split` of undefined) on load. NOT a Bomberman game (REBOOT fighting game). |
| https://hussainali7.netlify.app/ | Reboot-Guild-Hall | 200 | `graphql` (default Vite title) | full app (login wall) | Playwright: "REBOOT GUILD HALL — Enter the hall, traveler", username/password form, "THE CHRONICLES ENDURE". Confirms it **is** the Guild Hall app; needs a Reboot01 account for data. Handle `hussainali7` = his Reboot01/Netlify/git-author name (≠ GitHub login `hussainhht`; GitHub account `Hussainali7` created 2019 is UNVERIFIED as his). |
| https://widing-app.vercel.app/ | widing-app (PRIVATE) | 200 | Zomoroda | full app (login wall: Admin/Reception) | Wedding guest management; repo private → `ownerDecisionNeeded`. |
| https://hussainhht.github.io/GameRevive/ | GameRevive (PRIVATE repo) | 200 | GameRevive — Reverse. Restore. Replay. | full app (static) | Public Pages from a private repo; features "LEGO Ninjago Tournament — ARM64 Edition" → IP risk, `ownerDecisionNeeded`. |
| https://hussainhht.github.io/Guidely/ | Guidely | 200 | Guidely · Demo Mode | static preview (offline demo) | Checked 2026-12-21 via HTTP HEAD (200 OK) + GET HTML: `<title>Guidely · Demo Mode</title>`, CSP `connect-src 'none'`. |

## Broken / absent

| URL | Result | Note |
|---|---|---|
| https://orang-juse.vercel.app | 404 `DEPLOYMENT_NOT_FOUND` (Vercel) | homepage field of learn-GSAP-; dead. |
| https://hussainhht.github.io/{Past-Future, GridDominion, LocalBeat, fils-pay, HHT.js, shot_share, real-time-forum, Reboot-Guild-Hall, live-support-hub, DATABASE-MANAGEMENT-SYSTEMS-05, net-cat, atm-management-system, tetris-optimizer, learn-GSAP-, gsap-cc-starter, ai-founder, famle-tree, itcs214-projet, AI-Muraqaba, LinearLab, wain-garagna, Finding-exoplanets, SolveProblom, leetcode, SolveProblem, AI-Gaming, java-hht-, hussainhht, roted-tree, UniPlan}/ | all 404 "Site not found" | No Pages site. (roted-tree has a Pages config in the API but returns 404.) |

## Notes
- Not the user's: `gsap-cc-starter` README demo `gsap-crash-course.vercel.app` (upstream tutorial, not checked).
- Candidate host `hussainht.github.io` (typo variant) is not a real project URL — ignored.
- ascii-art-web, Forum and 3d-lim-in-solver have `livedemo`/`live-demo` branches (probable Pages source, UNVERIFIED).
