# Handoff — Crimson Room walkthrough

**Status** · Integrated and verified locally on `feature/crimson-room`. The branch has no deployment.

**Files changed**

- `src/pages/room.astro`, `src/layouts/BaseLayout.astro` and `src/components/room/room.css` provide the viewport-sized room, native fullscreen control, and a classic portfolio link.
- `src/lib/room/{first-person,walk-physics,runtime}.ts` handle pointer lock, WASD, mouse and arrow-key look, continuous floor collision, and bounded center-ray interactions.
- `src/lib/room/{adaptive,settings,pipeline,interface}.ts` set render scale, retain the three real geometry LODs and baked texture variants, and report the loaded texture resolution.
- `src/lib/room/{assets,materials}.ts` give the window, drink and frosted acrylic separate WebGL material responses.
- `3d-source/scripts/{room_shell,furniture,lighting,bake_export}.py` and the Blender master contain the refreshed floorboards, plaster, textiles, skyline and desk lighting. Rebuilt the three Draco GLBs, baked WebP atlas variants, posters and five camera renders.

**Decisions**

- `/room/` starts lazily. The viewport retains a poster and accessible links until the scene is ready. The classic portfolio remains at `/` and also runs inside the room computer.
- Desktop visitors explicitly capture the pointer. Escape releases it, and Walk around resumes the last position. Touch and keyboard visitors can also use the Objects list and the orbit view.
- Walking at 1.55 m eye height uses footprints based on the shipped models. Interaction is occlusion-aware and limited to 2.1 m.

**Checks and evidence**

- 38 Room Vitest cases passed for movement, pointer lock, settings, manifest and adaptive resolution.
- Three existing desktop browser cases passed for static content, WebGL fallback and monitor navigation. The native fullscreen walkthrough passed at both URL bases, and the desktop preset regression passed.
- The root and `/HHT/` production builds generated 21 pages each. Each link check found zero broken links across 1,535 internal URLs.
- The refreshed GLBs match the manifest at 316,342, 177,451 and 77,308 triangles. All 31 shipped WebPs in the manifest match their recorded widths and byte counts.
- Blender 4.2.23 LTS opened the integrated editable master with 127 scene objects and five readable, relative image references. [Standing-eye Cycles render](../QA/CRIMSON-ROOM-WALKTHROUGH/blender-walk-final.png) · [Asset production notes](R7.md)
- After the asset merge, both targeted Chromium tests passed again on the rebuilt root site. The refreshed root and `/HHT/` builds passed both link checks and carried the same model manifest. [Walking capture](../QA/CRIMSON-ROOM-WALKTHROUGH/walk-monitor-aim.png) · [Live monitor capture](../QA/CRIMSON-ROOM-WALKTHROUGH/walk-live-monitor.png)
- Current HUD compositing was verified in Chromium's software renderer. [Browser evidence](../QA/CRIMSON-ROOM-WALKTHROUGH/browser-hud-compositing.png)
- The independent visual review passed at `2624edd`. Fine speckle in the distant windows and subtle Cycles glass reflections were judged non-blocking. This documentation closeout needed only a diff check.
- [Execution log](../../docs/3d-room/WALKTHROUGH_EXECUTION.md) records agents, models, reviews and installed skills.

**Limits** · The current atlases top out at 2048 px. Ultra sets a 4096 px request cap and reports the largest loaded lightmap after applying.

**Branch** · `feature/crimson-room`. Integrated the walkthrough at `aaf2c33`, adaptive graphics at `11f8181`, and refreshed Blender assets at `2624edd`.
