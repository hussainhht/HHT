# Project page standard

Use this guide for every published `/work/<slug>/` page, including archive projects. Start with the [content template](PROJECT_PAGE_TEMPLATE.md). A visitor should quickly understand what they can do, what Hussain contributed, and where to try or inspect the work.

## Reference

Read [Procurely](../../src/worlds/procurely/World.astro) for the order, editorial depth and placement of the demo. See its [evidence and copy](../../src/worlds/procurely/data.ts), [architecture](../../src/worlds/procurely/components/Architecture.astro), [player](../../src/worlds/procurely/components/DemoVideo.astro), [gallery](../../src/worlds/procurely/components/Screenshots.astro) and [browser tests](../../tests/e2e/worlds/procurely.spec.ts). Keep each project's own palette, typography, logo, interaction and composition.

## Reading order

Cover the required material in this order. Merge short sections when that improves the story. The labels below describe content and need not appear as headings.

1. **Hero.** Give the real name, existing mark if available, one concrete sentence, role or team context, and the best product visual. Offer a direct action and public source when available. A working solver or original output can be the visual.
2. **About.** Explain who needed what and why the project exists. Identify personal responsibility separately from team work and AI contributions. A sentence in the hero can cover a small project.
3. **Demo, when available.** Put a walkthrough, playable mechanic, local interaction or public app near the top. Name the difference between a live app, offline build, simulation, port and recorded example. Omit unavailable demos and dead buttons.
4. **How it works.** Pick the decisions that changed the experience. Describe a constraint, the choice and its effect. For games explain player decisions and feedback. For AI explain the data, retrieval, model boundary and verification. For full-stack apps trace a user action through storage and back.
5. **Architecture, when useful.** Use a diagram when it clarifies relationships. A small algorithm may need only a worked example or the interactive demo.
6. **Stack.** Name the main technologies where they matter. Inline text works for a single language. Group larger stacks by responsibility. Use existing accurate marks with visible names. Skip versions and dependency inventories.
7. **Screens, when available.** Choose distinct states that add information beyond the hero. Never manufacture missing assets.
8. **Results, when supported.** Select a few outcomes with their conditions. Omit vanity counts, empty scorecards and unmeasured claims.
9. **Links.** Offer verified public source, live work and relevant documentation. Preserve a route back to the catalog or archive and existing next-project navigation.

## Writing and visual decisions

- Write as the developer. Prefer “I saved the message before broadcasting it so both clients received the same ID” over claims of reliability. Use “we” for shared work. State uncertainty plainly.
- Keep one explanation per idea. Cut sheet numbers, tiers, specification tables, commit ledgers, release diaries, file paths, generic introductions and repeated badges. Link to technical reports instead of moving them into accordions. No word quotas.
- Preserve product identity and shared site navigation. Let a game lead with play and a mathematics tool with its working example. Avoid cloned section grids, decorative icons, fake terminals, stock AI images, excessive glow and motion. Use borders and whitespace to group related information. Keep prose readable and controls close to their output.
- Check the project research, original source, README and reports. Resolve conflicts in favor of implementation evidence. Keep provenance in the handoff. Distinguish generated assets and AI-written code from AI assistance, synthetic data from real records, tests from production, and targets from measured results. Include sample size, environment, units, baseline and misses as applicable. Protect private details in screenshots as well as text.

## Diagrams and media

- Trace a real input to its output. Show direction, responsibilities, storage, validation and relevant alternate paths. Separate offline preparation from per-request work. Verify labels and arrows against source. Use readable HTML or accessible SVG with equivalent text and a coherent narrow-screen reading order. An interactive diagram must also work by keyboard.
- Use authorized, actual captures. Include purposeful alt text, short captions and source credits where required. Use Astro image optimization, intrinsic sizes, responsive sources and full-resolution links. Render the gallery in HTML. Enhance links with the [shared viewer](../../src/components/world/ProjectViewer.astro) or equivalent. Check Escape, close, focus return and keyboard navigation.
- Use the original recording, correct poster and accessible captions or transcript. Preserve the source aspect ratio, use native controls, inline playback and fullscreen, avoid autoplay and defer media transfer. Check the jump target below the fixed header. Play, seek and enter and exit fullscreen in a browser. HTTP success alone proves little.

## Delivery checklist

- [ ] One H1, logical headings, descriptive links, visible focus, labelled controls, AA contrast in both themes. Test keyboard, touch, reduced motion and JavaScript-disabled content.
- [ ] Check narrow phones, tablet and desktop in a real browser. Inspect wrapping, reading order, overflow, diagram labels, navigation, enlarged images and playback. Check console and network failures.
- [ ] Keep output static. Use `withBase()` for internal paths or components that call it. Leave Astro-generated image URLs intact. Use exact path casing. No private imports, credentials, remote inference or server requirement. Lazy-load and dispose WebGL with a fallback.
- [ ] Check every public link and distinguish previews from hosted services. Reconcile claims, collaborators, limitations and media with evidence. Link out for detail.
- [ ] Run `npm run check`, `npm test`, root and `build:subpath` builds, their matching link checks and relevant Playwright suites at both bases. Verify the deployed path locally under `/HHT/`. Review payload and accessibility results.
- [ ] Record evidence, failures, risks and scope in the project handoff. Respect approval requirements before publishing.
