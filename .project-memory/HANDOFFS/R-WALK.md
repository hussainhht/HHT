# R-WALK · First-person camera and collision

**Status** · Implementation and regression tests are complete. Runtime integration is assigned to the lead.

**Files** · [First-person controller](../../src/lib/room/first-person.ts), [walking physics](../../src/lib/room/walk-physics.ts), [controller tests](../../src/lib/room/first-person.test.ts), and [physics tests](../../src/lib/room/walk-physics.test.ts).

## Runtime integration

1. Construct `new FirstPersonController(renderHost, roomCamera.camera, { onStateChange })`. Use `supported` to gate the entry control and `configure(sensitivity)` to apply the room preference.
2. Finish the authored camera tween and call `start()` directly from the user gesture. The callback reports `requesting`, `active`, `idle`, or `unavailable`. Disable orbit and use center-screen raycasts while `active`. The controller consumes WASD for walking and arrow keys for looking. Mouse look uses pointer lock. E remains available for room interactions.
3. Call `update(dtSeconds)` before raycasting and rendering. Call `stop()` before switching camera mode or opening UI that needs the pointer, then restore the authored camera. Call `dispose()` on teardown. `pose` becomes null on stop or lock loss, and re-entry spawns at the hero position.

## Decisions and verification

- Walking follows the XZ plane with a 1.55 m eye height. The physics normalizes input, caps delayed frames at 75 ms, sweeps the player against room boundaries and enlarged furniture footprints, and preserves the component of motion along each impact face.
- Geometry evidence comes from [the room manifest](../../public/models/room/manifest.json), [the Blender shell](../../3d-source/scripts/room_shell.py), and [furniture placements](../../3d-source/scripts/furniture.py). Position accessor bounds in all three shipped GLBs confirm the footprints and right-side approach to the desk. Conservative rectangular footprints leave margin around rounded furniture.
- `npm run check` passed with zero diagnostics. `npm test` passed with 444 tests and 2 skips. The final focused rerun passed all 18 new tests.
- The production build and existing Room Playwright suite passed with 16 tests and 2 mobile skips on port 4398. The link check found 0 broken links across 1,557 internal URLs. Walking-mode browser verification and screenshots belong to the runtime integration, where the controller becomes reachable from the page.
- Implementation commit `119e39c01eaf390c63e52236cc9c28f1e36d2dcd` on `t3/first-person-room-movement`.
