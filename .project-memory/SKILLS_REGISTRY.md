# Skills Registry

*Standard verified via `agentskills.io`: each skill is a directory containing `SKILL.md` (YAML frontmatter `name` + `description`, optional `license`/`compatibility`/`metadata`) plus optional `scripts/`, `references/`, `assets/`.*

## 1. Local Pre-Existing Inventory (Not Modified)
- `~/.claude/skills/`: `citation-management`, `humanizer`, `literature-review`, `nurs305-research-workflow`, `synced` (none cover frontend design, Playwright, Three.js, or GSAP).
- `~/.claude/plugins/`: plugin cache/marketplace metadata present (`installed_plugins.json`, `marketplaces/`, `cache/`); no config secrets inspected.
- Project `.claude/skills/`: empty prior to R0.

## 2. External Candidate Audit (Quarantined & Fully Read)
Quarantine path: `C:/Users/hanwd/.t3/hht-research-cache/skills-quarantine/`
Install path (project-scoped only): `C:\Users\hanwd\.t3\projects\the-crimson-architect\.claude\skills\<name>\`

| Skill | Source URL & Commit SHA | License | `SKILL.md` Size | Scripts? | Security Review | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `frontend-design` | https://github.com/anthropics/skills (`skills/frontend-design`) @ `c82f95bc9d46711013adb11f692bcd915f559ce0` | Apache-2.0 | 9,461 B | No (text-only) | Clean markdown only; zero scripts, network calls, or prompt injection. | **INSTALL** |
| `webapp-testing` | https://github.com/anthropics/skills (`skills/webapp-testing`) @ `c82f95bc9d46711013adb11f692bcd915f559ce0` | Apache-2.0 | 4,008 B | Yes (`scripts/with_server.py`, 3,798 B + 3 `examples/*.py`) | All 5 files read line-by-line. `with_server.py` uses stdlib `subprocess`/`socket`/`argparse` to start local servers and terminate them in `finally`. Uses `shell=True` — pass trusted local commands only. | **INSTALL** |
| `gsap-scrolltrigger` | https://github.com/greensock/gsap-skills (`skills/gsap-scrolltrigger`) @ `aed9cfd3277740755f6bfc1155c7aa645403b760` | MIT | 18,686 B | No (text-only) | Official GreenSock repo (19.6k stars). Clean markdown API & best-practice guide; zero scripts. | **INSTALL** |
| `threejs-fundamentals` | https://github.com/CloudAI-X/threejs-skills (`skills/threejs-fundamentals`) @ `0e181866f095b5f06d005133876e926515390d95` | MIT | 24,093 B | No (text-only) | Community repo (4.9k stars), targets Three.js r186 (matches `three@0.187.0`). Clean markdown covering `THREE.Timer`, `PCFShadowMap`, `dispose()`, WebGPU/WebGL2 fallback; zero scripts. | **INSTALL** |

## 3. Mission Precedence & Installation Record
`MISSION.md` always overrides conflicting guidance in any skill:
- **`frontend-design`** -> `.claude/skills/frontend-design/` (`c82f95bc`): warns against dark background + bright accent as an *unasked* AI default, but explicitly defers to the brief. **MISSION.md's obsidian/crimson palette (`#0B0B0D`, `#B91C1C`, `#EF4444`) wins.**
- **`webapp-testing`** -> `.claude/skills/webapp-testing/` (`c82f95bc`): examples use Python Playwright. **Project E2E suite uses `@playwright/test` (TypeScript)**; use this skill for ad-hoc `with_server.py` lifecycle management and visual/console reconnaissance.
- **`gsap-scrolltrigger`** -> `.claude/skills/gsap-scrolltrigger/` (`aed9cfd3`): mentions `@gsap/react` for React. For Astro static pages, use vanilla `gsap.context()` + `gsap.matchMedia()` for `prefers-reduced-motion` and route cleanup.
- **`threejs-fundamentals`** -> `.claude/skills/threejs-fundamentals/` (`0e181866`): includes CDN import-map snippets. **Skip CDN import maps** — bundle via Vite/Astro with lazy `import('three')` and strict GPU disposal on route exit.
