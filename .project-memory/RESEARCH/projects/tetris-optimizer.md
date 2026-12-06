# Tetris Optimizer

## 1. Identity

- VERIFIED — [hussainhht/tetris-optimizer](https://github.com/hussainhht/tetris-optimizer), public, unarchived, created and last pushed 2026-05-02. Default `main` at `1ba7cd7`. Single attributable developer in visible history. GitHub Pages candidate returned HTTP 404 on 2026-12-07 and the repository has no homepage.

## 2. Purpose

VERIFIED — The Go CLI reads fixed-orientation tetrominoes from a file and packs them into the smallest square it can find. It labels each piece by input order and prints the resulting board as text (`main.go:9`, `tetris/solver.go:9`).

## 3. Architecture

VERIFIED — The CLI delegates validation to the parser, sends normalized coordinate arrays to the solver, and prints the board via `Board.String()` (`main.go:19`, `tetris/types.go:32`).

```architectureGraph
{"nodes":[{"id":"cli","label":"CLI / input file","layer":"interface"},{"id":"parse","label":"Validation and normalization","layer":"domain"},{"id":"search","label":"Backtracking search","layer":"domain"},{"id":"board","label":"Square board / stdout","layer":"output"}],"edges":[{"from":"cli","to":"parse","label":"LF-separated 4×4 blocks"},{"from":"parse","to":"search","label":"fixed offsets and labels"},{"from":"search","to":"board","label":"first feasible square"}]}
```

## 4. Tech stack

VERIFIED — Go 1.25.6 in `go.mod:3`, standard library only, and a Bash example runner.

## 5. Verified features

- `tetris/parser.go:10` validates fixed block syntax, normalizes offsets, and uses summed four-neighbor counts of 6 or 8 to validate connectivity for exactly four cells.
- `tetris/solver.go:9` starts at the area lower bound, tries successive side lengths through 26, and scans row-major in input order.
- Fixtures include `example/goodexample00.txt`–`04`, `example/badexample00.txt`–`05`, `example/hardexample.txt`, `testdata/valid01.txt`–`03`, `valid_complex.txt`, and seven `invalid_*.txt` covering character, disconnection, empty input, extra blank, missing separator, cell count, and width. `test_examples.sh` prints outputs and does no assertions. No tracked Go test files.

## 6. Contribution analysis

- VERIFIED — Sanitized `git shortlog -sne --all` counts 4 + 1 for `hussainali7` and 2 for the matching public author name. `git log --author` shows parser start `93649cf`, parser/solver/fixtures `fcb4564`, examples and runner `be5ceb8`, and validation errors `1ba7cd7`. Merged PRs `[]`.
- VERIFIED — Go minimum-square packing via backtracking at `fcb4564` / `1ba7cd7`. Any claim of shape reordering, rotation, memoization, or search pruning beyond bounds/occupancy would conflict with `1ba7cd7:tetris/solver.go:29`.
- UNVERIFIED — AI involvement. No AI co-author trailers or tracked agent instructions found in the inspected tree/history.

## 7. Engineering challenges solved

VERIFIED — Using offsets preserves incoming orientation and removes irrelevant whitespace. The area bound avoids impossible board sizes, while checking all four cells before placing lets each failed branch be undone by clearing exactly the cells it occupied.

## 8. Algorithms / logic to port

VERIFIED — `tetris/parser.go:10–59,63–101,106–154`; `tetris/solver.go:9–87`; `tetris/types.go:21–38`. Input is ASCII with LF and four 4-character rows per block, one empty separator between blocks, and one optional terminal LF. Reject CRLF, empty files, extra blanks, bad characters or width, counts other than four, and disconnected cells. Count after removing one empty final split segment must be `5k−1`, despite the code comment mentioning `5k`. Output one newline-terminated row of byte labels and periods per board row, or `ERROR` plus detail and exit 1 for parse/solve failures. Missing or extra arguments print bare `ERROR`.

```text
parse(text):
  reject CRLF; lines = text.split(LF); pop one final empty element
  require nonempty and (lines.length + 1) % 5 == 0
  for each stride of 5 lines:
    require empty separator unless last block
    validate four rows against /^[.#]{4}$/; collect exactly four occupied (x,y)
    require summed cardinal neighbor count in {6,8}
    subtract min x and min y from each cell; label with byte(65 + index)
  return pieces

solve(pieces):
  for side from ceil(sqrt(4 * pieces.length)) through 26:
    board = square(side, '.'); emit size-start
    if search(0): return board
  report no solution
search(index):
  if index == pieces.length: return true
  for y in 0..side-1, then x in 0..side-1:
    cells = pieces[index].offsets translated by (x,y)
    if any cell is out of bounds or occupied: continue
    set cells to piece label; emit place
    if search(index + 1): return true
    clear cells; emit undo
  return false
```

Official `testdata/valid01.txt` input:

```text
...#
...#
...#
...#

....
....
..##
..##
```

Expected stdout by row: `ABB.`, `ABB.`, `A...`, `A...`. Trace events are a proposed browser adapter. The CLI emits only its final board.

## 9. Visual identity

VERIFIED — Plain terminal grid with single-character cells. Repository provides no palette, font, animation, or custom UI (`main.go:32`, `tetris/types.go:33`).

## 10. Assets

VERIFIED — Fixtures are source inputs. No graphical assets and no repository license detected. External manifest is empty.

## 11. Screenshots

VERIFIED — CLI only, with no browser UI to capture at either viewport.

## 12. Portfolio demo opportunities

Use an editable monospace input and a color-coded square. Step through the area lower bound, candidate placements and undo events. Keep the official two-piece fixture as a preset and cap interactive fixture size so high-branching input can be paused or canceled.

## 13. Lessons learned / open questions

VERIFIED — `1ba7cd7` replaces generic parser errors with specific failure reasons. The code caps board side at 26 while accepting more than 26 pieces in the parser, so labels can advance beyond Z. Keep demo examples within A–Z or explicitly define different labels for the browser presentation.
