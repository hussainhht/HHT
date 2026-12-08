# Crimson Room — agent assignments (real launches only)

Every row is a task launched through T3 Code `delegate_task`. The status column is updated by the leader from the actual handoffs. No agent is listed unless it was really launched.

| Task | Role (brief §2) | Provider · model | Isolation | Owns | Status |
|---|---|---|---|---|---|
| Leader | Agent 1 Lead Technical Architect, plus Agent 6 Lighting & Rendering | Claude · Opus 5.5 | main checkout | `common.py`, `build_room.py`, `room_shell.py`, `lighting.py`, `cameras.py`, bake/LOD/export scripts, screen textures, manifest, integration, final report | in progress |
| R-FURN | Agent 4 Blender Environment Artist | Codex · gpt-6.2-sol (high) | shared checkout | `3d-source/scripts/furniture.py` | launched |
| R-TECH | Agent 5 Props & Materials (tech) | Claude · Sonnet 5.5 (high) | shared checkout | `3d-source/scripts/tech.py` | launched |
| R-PROPS | Agent 5 Props & Materials (desk props, plants) | Codex · gpt-6.2-astra (high) | shared checkout | `3d-source/scripts/props.py` | launched |
| R-SHELF | Agent 5 Props (bookshelf contents, LED string) and Agent 3 visual judgement | Antigravity · Gemini 4 Neon (high) | shared checkout | `3d-source/scripts/shelf.py` | launched |
| R-DECOR | Branding and decoration (posters, neon) | Claude · Sonnet 5.5 (high) | shared checkout | `decor.py`, `textures/make_posters.mjs`, `3d-source/textures/posters/` | launched |
| R-WEB | Agents 7, 8 and 9: 3D Web, Portfolio Integration, Graphics & Performance | Codex · gpt-6.2-sol (xhigh) | own worktree | `src/pages/room.astro`, `src/lib/room/`, the embed guard, the hero entry link, tests, `web-runtime.md` | launched |
| R-RESEARCH | Agent 2 Research & Skills Discovery | OpenCode · DeepSeek V4.1 Flash (free) | shared checkout, docs only | `research.md`, `skills-inventory.md` | launched |
| (later) R-QA | Agent 10 Independent QA & Visual Review | a different provider from the builders | read-only | review reports | planned |

Model selection rationale:
- Hard bpy modelling went to the Codex Sol and Sonnet tiers.
- Visual taste and the bookshelf went to Gemini Neon, which has vision.
- The largest engineering surface (the web runtime) went to Codex Sol at xhigh, because it delivered the W-LM3 3D world reliably.
- Documentation went to a free OpenCode model.
- The leader kept architecture, lighting, bake and export.
