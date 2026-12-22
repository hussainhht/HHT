# HOME-MONUMENT-E2E
Status: superseded by HOME-MONUMENT.md; all 13 failures below are resolved. Branch feature/home-monument at 6749a7c, no commit or staging.
Changed tests/e2e/pages/{core,home}.spec.ts, tests/e2e/{room,webgl,worlds/procurely}.spec.ts.
Explicit still and reduced-motion modes isolate no-Three checks because default headless Chromium starts WebGL here. Live test runs desktop only.
Build passed. npx astro check 0 errors, 0 warnings, 1 unrelated hint. E2E_PORT=4717 E2E_PREBUILT=1, 1-2 workers. Core/home/Procurely 45 passed, 13 failed, 6 skipped. Targeted recheck 5 passed, 3 failed, 2 skipped including four additional room/webgl passes. Final live rerun failed.
12 failures only missing stills (portfolio, scene off, reduced, JS disabled, aborted model, Procurely on both devices). Live also has dawn 404s. At 1120x600 ?scene=on click Guidely on floor plan. Scroll lands at 5485 instead of 5580, aria-current changes but plate stays clipped. Check global scroll-padding-top versus camera threshold. Scroll, Tab and theme assertions passed.
Evidence test-results/home-final/pages-home-live-monument-s-22f70-and-theme-work-in-one-scene-desktop/trace.zip and %TEMP%/hometests.log, homerecheck.log, homefinal.log. Rebuild after assets and floor plan fix.
