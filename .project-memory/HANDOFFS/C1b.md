# Handoff: C1b editorial polish

**Status:** done. Branch `agent/C1b`, content commit `cf334a8`. Not pushed.

## Files (30)
- `src/content/projects/*.mdx`: edited; bodies of the four T1 projects rewritten in full, others targeted edits. Files not listed by `git diff cf334a8~1` had nothing to fix.
- `src/content/profile/achievements.json`, `education.json`.
- `.project-memory/CONTENT/copy/`: `about.md`, `achievements.md`, `home.md`, `playground.md`.

## Before → after
**spatial-network.mdx**
- "It was shortlisted... That is my report: the notice is not in the repository, and I describe it as a shortlist only." → "The project was shortlisted for Reboot01's Project of the Month."
- "Pull request authorship is not stored in the Gitea history, so the honest number is about merging." → "Integration was a large part of the job: I merged 53 of the team's 58 pull requests."

**linearlab.mdx**
- "I cannot say how much of the code an agent wrote, and the page does not claim it." → removed; the overview says "I rebuilt it with AI assistance."

**hht-js.mdx**
- "The documentation audit in the repository claims 153 of 153... I report the measured figure." → "At the last commit the Node test runner passes 157 of 159 tests."

## Intentional number changes
No frontmatter `status`, `source`, `value`, date, role, team or URL line changed (scripted check on the `.mdx` files).
- Removed from the site entirely: "about 23" branches by dominant-committer count (spatial-network); "153 of 153" documentation claim (hht-js).
- Removed from body only, still in frontmatter: commit counts (grid-dominion 14 stays in a claim, hht-js 37, null-pointer 195/304, net-cat 44/77, shot-share 19/41, fils-pay 45); real-time-forum line counts (57/85 stays in the team claim, 114 and 241/285 stay in `source`); one repeat of "395" (guidely).

## Other removals
Hedges with no new fact ("no placement claimed", "not recorded"), the achievements deck's "no certifications..." note line, and guidely's list of things the page does not claim (condensed to the explorer being separate from the real assistant).

## Gates
- `npm run check`: 0 errors, 0 warnings.
- `npm run test`: 239 passed, 2 skipped.
- `npm run build`: 20 pages, success.

## Risks
- Copy decks are source text; pages that already copied deck strings into `src/` were not touched or audited.
- Pronouns: existing "his older self" (The Other Me, a game character) left as is.
- No visual check of rendered pages.
