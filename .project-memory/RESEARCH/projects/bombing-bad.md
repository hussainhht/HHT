# Bombing Bad

## NOT FOUND — owner must supply repo

- VERIFIED (absence) — no repository, commit, PR or code named "Bombing Bad" or Bomberman exists in the researched scope as of 2026-12-07:
  - `gh repo list hussainhht --limit 100` (46 repos, public and private, listing names only) has none; `gh search repos` for `bomberman`, `bombing bad`, `bombing-bad`, `bomb game dom` with `--owner hussainhht` and `--owner l3acler` returns `[]`.
  - `gh search commits` / `gh search prs` / `gh search code` for `bomberman`, `bombing bad`, `bomb` by author `hussainhht` return nothing.
  - Teammate accounts checked: `l3acler` (9 public repos incl. `make-your-game`, `lem-in`, `Holo`; none bomb-related), `Sayed-Salman` (3 repos), `ahmedhasan1` (0 public repos). Bader Alafoo has no resolvable GitHub handle. A private repo `GameRevive` (retro-game reverse engineering) and `AI-Gaming` exist under `hussainhht`; not inspected, not related by name or description.
- The `make-your-game` repo that the brief associated with this name is a **2D fighting game called REBOOT** (DOM-rendered, vanilla JS), not a Bomberman clone. Full deep dive: [reboot-fighter.md](reboot-fighter.md). Earlier captures staged under `assets/bombing-bad/` were of REBOOT and are copied to `assets/reboot-fighter/` (a `NOTE.txt` marks the old folder).
- Possible explanations (all UNVERIFIED): Bombing Bad is a private or local project, belongs to a different account, or the CV/master prompt used a wrong name for the `make-your-game` assignment.
- Decision needed from the owner: supply the repo URL (or confirm the project does not exist) before any "Bombing Bad" world is built. Do not invent mechanics, palette, sprites or a team for it. If it does not exist, the DOM-game world should be built from REBOOT instead.
