# Handoff — Crimson Room walkthrough

**Status** · Integration and targeted verification in progress on `feature/crimson-room`.

**Files changed**

- `src/pages/room.astro`, `src/layouts/BaseLayout.astro` and `src/components/room/room.css` provide the viewport-sized room, native fullscreen control, and a classic portfolio link.
- `src/lib/room/{first-person,walk-physics,runtime}.ts` handle pointer lock, WASD, mouse and arrow-key look, continuous floor collision, and bounded center-ray interactions.
- `src/lib/room/{adaptive,settings,pipeline,interface}.ts` set render scale, retain the three real geometry LODs and baked texture variants, and report the loaded texture resolution.
- `src/lib/room/{assets,materials}.ts` give the window, drink and frosted acrylic separate WebGL material responses.

**Decisions**

- `/room/` starts lazily. The viewport retains a poster and accessible links until the scene is ready. The classic portfolio remains at `/` and also runs inside the room computer.
- Desktop visitors explicitly capture the pointer. Escape releases it, and Walk around resumes the last position. Touch and keyboard visitors can also use the Objects list and the orbit view.
- Walking at 1.55 m eye height uses footprints based on the shipped models. Interaction is occlusion-aware and limited to 2.1 m.

**Checks and evidence**

- 38 Room Vitest cases passed for movement, pointer lock, settings, manifest and adaptive resolution.
- Three existing desktop browser cases passed for static content, WebGL fallback and monitor navigation. The native fullscreen walkthrough passed at both URL bases, and the desktop preset regression passed.
- The root and `/HHT/` production builds generated 21 pages each. Each link check found zero broken links across 1,535 internal URLs.
- Blender 4.2.23 LTS opened the editable source and all referenced images. [Standing-eye Cycles render](../QA/CRIMSON-ROOM-WALKTHROUGH/blender-walk-baseline.png)
- Current HUD compositing was verified in Chromium's software renderer. [Browser evidence](../QA/CRIMSON-ROOM-WALKTHROUGH/browser-hud-compositing.png)
- [Execution log](../../docs/3d-room/WALKTHROUGH_EXECUTION.md) records agents, models, reviews and installed skills.

**Limits** · The current atlases top out at 2048 px. Ultra sets a 4096 px request cap and reports the largest loaded lightmap after applying.

**Branch** · `feature/crimson-room`. Local commits include `e982dc7`, `aaf2c33`, `28254b9`, and `11f8181`.
