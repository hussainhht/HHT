# R-ADAPTIVE — true adaptive render resolution

**Status:** complete on `t3/adaptive-render-resolution` (child branch, base `1ec3c5f`).
**Scope:** graphics/quality module + focused unit tests. `runtime.ts`, `room.astro`, `monitor.ts`, Blender and e2e untouched.

## What changed

- New pure controller [`src/lib/room/adaptive.ts`](../../src/lib/room/adaptive.ts):
  - scale range `0.6 … 1.0` (relative to the active preset’s base resolution);
  - down after 3 sustained slow windows, up after 8 sustained fast windows, 5-window cooldown (same hysteresis as before);
  - interaction mode: 2-window down, immediate down on a `>1.5×` target spike, no recovery while the visitor is moving;
  - `active: false` (hidden / paused / modal) and `idle: true` discard the window and reset evidence;
  - `setCeiling()` / `reset()` / `pause()` for preset switches and lifecycle events;
  - configurable floor, ceiling, steps, thresholds.
- [`src/lib/room/settings.ts`](../../src/lib/room/settings.ts):
  - re-exports `AdaptiveResolution` and its types, so existing imports keep working;
  - adds `presetDprCaps` and `presetRenderCap(preset, device, coarse)`.
  - `renderRatio()` gains an optional `cap` argument (default `2`, legacy behaviour).
- [`src/lib/room/pipeline.ts`](../../src/lib/room/pipeline.ts):
  - `Pipeline.ratio()` now derives the active preset (`auto` → detected tier) and applies `presetRenderCap`. This enforces preset DPR ceilings without touching `runtime.ts`.
- Tests: `src/lib/room/adaptive.test.ts` (new), `src/lib/room/settings.test.ts` (extended).

## Preset DPR caps

`presetRenderCap(preset)` is an absolute canvas-ratio ceiling applied after the device clamp and the visitor's resolution scale.

| Preset | cap | 1× default | 2× default | 2× raised (1.15) |
|---|---:|---:|---:|---:|
| low | 1.00 | 0.65 (unchanged) | 1.00 | 1.00 |
| medium | 1.25 | 0.80 (unchanged) | 1.25 | 1.25 |
| high | 1.75 | 1.00 (unchanged) | 1.75 | 1.75 |
| ultra | 1.75 | 1.15 (unchanged) | 1.75 | 1.75 |

At 1× every documented default is unchanged, so the `data-room-pr` e2e expectation (0.65 on low) still holds. The coarse-pointer device clamp (`DPR_MAX_COARSE`) is unchanged.

## Integration API (lead, `runtime.ts` only)

`AdaptiveResolution` is still importable from `./settings`; no import change is required. Add context at the existing sample site and pause when the loop pauses.

1. Track the last interaction (field):
   ```ts
   private lastInteraction = performance.now();
   ```
2. Mark interaction in the existing pointer/keyboard handlers in `wireInterface()`:
   ```ts
   const touched = () => { this.lastInteraction = performance.now(); };
   this.renderHost.addEventListener('pointerdown', (event) => { touched(); /* existing */ }, listen);
   this.renderHost.addEventListener('wheel', touched, { passive: true, signal: listen });
   this.renderHost.addEventListener('keydown', (event) => { touched(); /* existing */ }, listen);
   this.camera?.controls.addEventListener('start', touched);
   this.camera?.controls.addEventListener('end', touched);
   ```
   Do not use `pointermove`/hover: a stationary cursor would keep the controller in interaction mode.
3. Replace the sample call in `frame()` (currently `this.adaptive.sample(ms, fps)`) with:
   ```ts
   const decision = this.adaptive.sample(ms, fps, {
     active: !this.monitor.full,
     interacting: now - this.lastInteraction < 250,
   });
   ```
   The existing early return already covers `!adaptive`, `changing`, non-ready state and open dialogs. `active: false` matters for the full performance overlay: the scene is not rendered then, so those windows would otherwise upscale.
   Do not pass `idle: true` just because the camera has settled — a static view still has meaningful frame times. Reserve `idle` for callers that stop animating entirely.
4. In `visibility()`, inside `if (paused)`, call `this.adaptive.pause()` before cancelling rAF.
5. In `reconfigure()`, replace `this.adaptive = new AdaptiveResolution()` with `this.adaptive.reset()` (keeps the controller/options; current behaviour is equivalent).
6. Optional QA attribute after `this.attribute('pr', …)`:
   ```ts
   this.attribute('adaptive-scale', this.adaptive.scale.toFixed(2));
   ```

No LOD or texture code was changed: `settings.lod` still selects the GLB in `assets.ts`, and `settings.texture` still drives `pickSize()`.

## Verification

- `npx vitest run src/lib/room/adaptive.test.ts src/lib/room/settings.test.ts src/lib/three/dpr.test.ts` → **19 passed / 3 files**
- `npm run check` → **0 errors, 0 warnings, 0 hints**
- `npm run build` → **21 pages built**

Not run: e2e / Playwright, Lighthouse, visual capture (lead owns full gates and runtime integration).

## Risks

- The preset cap table is new policy; on high-DPI screens low is capped at 1.0 and medium at 1.25 DPR. The 1× values in QA and e2e are unchanged.
- Until the five `runtime.ts` lines above are merged, the controller behaves exactly as the old one (legacy `sample(ms, fps)` path), so this branch is safe to merge before integration.
- Interaction tracking is intentionally coarse (last input timestamp). A 250 ms “interacting” window and 1500 ms “idle” window can be tuned in the runtime call without touching the pure controller.

**Branch:** `t3/adaptive-render-resolution`
**Commit:** `git log -1` on `t3/adaptive-render-resolution` (base `1ec3c5f`); SHA reported to the lead.
