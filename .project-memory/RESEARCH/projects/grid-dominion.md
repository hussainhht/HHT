# GridDominion

## 1. Identity

- VERIFIED — [hussainhht/GridDominion](https://github.com/hussainhht/GridDominion), public, `main` at `b2323b8`. GitHub creation and last push 2026-10-10 UTC, latest commit author date 2026-10-11 in its local offset. Unarchived. One distinct author in the tracked history.
- UNVERIFIED — live browser demo. GitHub homepage is unset and the README describes local Rust/Docker/SDL2 entry points. No documented project URL to probe.

## 2. Purpose

VERIFIED — GridDominion is a Filler bot that reads a board and piece from a game engine, ranks legal moves by the territory they leave accessible, and writes a placement back. Its independent SDL2 application can step through a recorded match and compare played moves with an optional analysis overlay. Sources: `README.md`, `docs/TECHNICAL.md`, `docs/VISUALIZER.md`.

## 3. Architecture

VERIFIED — `src/main.rs` handles standard I/O. The parser, legal move checker and strategy are exported by `src/lib.rs`. The Python proxy records engine turns and actual bot responses. The SDL2 viewer reads that history, and its demo mode can use the shared Rust strategy.

`architectureGraph`
```json
{"nodes":[{"id":"engine","label":"Filler engine","layer":"external"},{"id":"parse","label":"Rust turn parser","layer":"protocol"},{"id":"legal","label":"Legal origins","layer":"domain"},{"id":"score","label":"Territory BFS and ranking","layer":"domain"},{"id":"record","label":"Python proxy and match.json","layer":"data"},{"id":"viewer","label":"SDL2 replay and analysis","layer":"presentation"}],"edges":[{"from":"engine","to":"parse","label":"stdin board and piece"},{"from":"parse","to":"legal","label":"Board, Piece and Player"},{"from":"legal","to":"score","label":"row-major origins"},{"from":"score","to":"engine","label":"stdout column row"},{"from":"engine","to":"record","label":"captured match turns"},{"from":"record","to":"viewer","label":"boards, moves and result"},{"from":"score","to":"viewer","label":"optional analysis"}]}
```

## 4. Tech stack

VERIFIED — `Cargo.toml`: filler 0.1.0, Rust edition 2021 and MSRV 1.63, empty default features and standard library only for the bot. Optional `visualizer` uses SDL2 0.35.2 (bundled, static link), Serde 1.0.152 and serde_json 1.0.91. Python 3 standard library proxy and Bash/Docker helpers appear in `scripts/`.

## 5. Verified features

- Per-turn parser, coordinate output and stdout flush — `src/main.rs:17`, `src/parser.rs:5`.
- Legal placement, territory ranking and deadline fallback — `src/game.rs:42`, `src/strategy.rs:22`.
- Replay, demo, board and piece views, navigation, autoplay, played/candidate overlays and strategy analysis — `src/visualizer/{source,state,renderer,recording}.rs`, `docs/VISUALIZER.md`.
- Recorder preserves actual bot stdout and separate event traces — `scripts/record_match.py`, `docs/VISUALIZER.md:68`.

## 6. Contribution analysis

- VERIFIED — redacted `git shortlog -sne --all` shows 14 commits under `hussainali7`. GitHub maps visualizer commit `3b54b5d` to `hussainhht`. Author history includes parser `f362bc8`, legality `bdc5c6b` and `7fa3213`, strategy `5f5fb4d`, turn loop `54d85f3`, and SDL2 replay `3b54b5d`.
- VERIFIED — zero merged GitHub PRs in the requested query. No second contributor appears in shortlog and no matching AI trailers or tracked AGENTS/CLAUDE file surfaced. AI involvement remains UNVERIFIED.
- See the handoff for the history command and the directory churn cross-check.

## 7. Engineering challenges

- VERIFIED — the two board sides each have normal and latest-turn markers. The parser reads the third header token to avoid treating text in the bot executable path as a player identifier. Piece storage retains occupied offsets only. `src/parser.rs:5,27,85`.
- VERIFIED — one Manhattan distance field per turn, reused flood-fill memory and closest-first candidate evaluation give the strategy a bounded fallback. `src/strategy.rs:29,108,164`.
- VERIFIED — the replay separates actual bot output from recomputed analysis, which preserves historical decisions under a time budget. `docs/VISUALIZER.md:68`, `src/visualizer/recording.rs`.

## 8. Logic to port

VERIFIED — engine text begins once with `$$$ exec p1 : [path]` or `p2`. Each turn has `Anfield W H:`, a column-index line, then H rows of `NNN <W characters>`; `.` is empty, `@/a` is p1, `$/s` is p2. Next comes `Piece W H:` plus H rows of W characters, where every non-dot is occupied. CRLF accepted. Output exactly `column row\n` for the piece bounding-box origin, or `0 0\n` when no move or a malformed turn can be scored. EOF mid-turn yields no output. `src/parser.rs:5–106`, `src/main.rs:17–69`.

```text
deadline = now + 5 seconds
moves = all board origins in row-major order where every filled offset is in bounds,
        opponent overlap == 0, and own overlap == 1
if moves has 0 or 1 item: return none or that item
enemyDistance = Manhattan distance transform of all opponent cells
for each move: fresh = targeted "." cells; distance = min(enemyDistance[fresh]) or infinity
stable-sort by distance ascending
for each candidate, in order:
  stop if a candidate was scored and now >= deadline
  seed one FIFO with fresh cells and own boundary cells (Mine), then enemy boundary cells (Enemy)
  propagate across original empty cells with four orthogonal neighbours
  on equal-distance arrival with different ownership, mark Tied; propagate Tied as in source
  lead = count(Mine at positive distance) - count(Enemy at positive distance)
  retain strict max of (lead, negative distance); exact ties keep earlier row-major order
return best origin
```

- VERIFIED — legal origins are nonnegative; empty right/bottom margins of a piece may extend past the grid. Initial own/enemy edge and fresh seeds do not contribute to lead. Each claimed empty cell is +1 or −1, tied/unreachable are zero. Implement the shared FIFO and its tied-frontier behavior for parity. `src/game.rs:42–90`, `src/strategy.rs:22–77,108–138,164–268`. The five-second deadline is checked between candidate evaluations after the first score; legal enumeration and initial sort run before that check. The engine default is documented as ten seconds.

## 9. Visual identity

VERIFIED — `src/visualizer/colors.rs:5–17`: background `#0D121C`, panel `#161D2A`, empty `#1E2737`, grid `#2F3C4F`, text `#E3EBF6`, muted `#8D9DB4`, p1 `#40A0EE`, p2 `#EB6783`, piece `#AA8BEF`, selected `#F5BF53`, overlap `#FFEBB4`, fresh `#65E3B7`, valid `#698499`. The local pixel glyph renderer in `src/visualizer/text.rs` and discrete stepping give it an instrumentation-like UI.

## 10. Assets

VERIFIED — `docs/images/visualizer-replay.png`, 14,070 bytes, PNG, staged with origin and licence note in `assets/grid-dominion/manifest.json`. GitHub reports no detected project licence. The repository's course engine and opponent binaries in `filler/docker_image/` were excluded.

## 11. Screenshots

VERIFIED — staged the repository's authentic SDL2 capture. The browser demo is UNVERIFIED. Rust/Cargo were unavailable on the research host, so the screenshot and Rust tests were inspected from the repo.

## 12. Metrics claims

| Claim | Source | Status | Evidence |
|---|---|---|---|
| Standard-library bot, SDL2 replay | CV/task | VERIFIED | `Cargo.toml`, `3b54b5d` |
| Parses stdin and enumerates every legal origin | CV/task | VERIFIED | `src/main.rs:17`, `src/game.rs:77` |
| Territory scoring and distance tie-break | CV/task | VERIFIED | `src/strategy.rs:29–77,198–254` |
| Per-turn time budget | CV/task | VERIFIED | Five seconds, checked between scores. `src/strategy.rs:22,66` |
| 71 unit tests | CV/task | VERIFIED for core | 28 game + 12 main + 17 strategy + 14 parser. SDL2 adds 21, for 92 total tracked Rust `#[test]` annotations at `b2323b8`. |

## 13. Portfolio demo opportunities

Use `docs/example.filler` and the three text maps in `filler/docker_image/maps/` as fixtures. Let visitors step a turn, choose a candidate origin, see the one required overlap and flood-fill ownership, then compare it with the scored recommendation. Show lead and tie-break distance next to the board. Calculate candidates in a Worker with a deterministic step mode for the visual explanation.

## 14. Lessons and open questions

- VERIFIED — documented engineering decisions include parsing each complete turn independently, writing diagnostics to stderr, and separating playback from analysis. `docs/TECHNICAL.md`, `docs/VISUALIZER.md`.
- UNVERIFIED — current ranking performance on a browser port and the redistribution terms of the supplied educational maps. A generated board can demonstrate the port while those terms are checked.
