# LinearLab

## 1. Identity

- VERIFIED — [hussainhht/LinearLab_](https://github.com/hussainhht/LinearLab_), public, unarchived, created 2025-10-23, last push 2026-10-03. Default `master` at `500f272`. One attributable human account in current history, with agent-use evidence below. The separate `LinearLab` repository is outside this writeup.
- VERIFIED — [GitHub Pages](https://hussainhht.github.io/LinearLab_/) and its system solver returned HTTP 200 on 2026-12-07. `.github/workflows/deploy-pages.yml` builds the Next.js static export; `web/js/` is the legacy implementation.

## 2. Purpose

VERIFIED — LinearLab pairs linear algebra lessons with browser workspaces for exact computation. Its system solver explains each row operation, plays the sequence forward/backward, and classifies the solution after reducing the augmented matrix (`README.md`, `components/tools/rref/RrefWorkspace.tsx:329–385`).

## 3. Architecture

VERIFIED — The Next.js route mounts a workspace over pure TypeScript math. Matrix cell strings are parsed to immutable rationals. The solver returns a trace for the player, explanations, solution summary and applicable 2-variable plot.

```architectureGraph
{"nodes":[{"id":"ui","label":"Next.js workspace and matrix editor","layer":"interface"},{"id":"rational","label":"BigInt rational parser","layer":"domain"},{"id":"reduce","label":"Gauss–Jordan and system analysis","layer":"domain"},{"id":"play","label":"Trace, solution and SVG plot","layer":"presentation"}],"edges":[{"from":"ui","to":"rational","label":"cell strings"},{"from":"rational","to":"reduce","label":"exact matrix and variable count"},{"from":"reduce","to":"play","label":"immutable steps and solution"}]}
```

## 4. Tech stack

VERIFIED — `package.json` declares Next.js and Next MDX ^16.3.8, React ^19.3.0, TypeScript 5.9, KaTeX ^0.16.47, MDX ^3.1.1, Vitest ^4.1.11, Playwright ^1.62.0 and Node ≥20.9.0. Native BigInt handles arithmetic.

## 5. Verified features

- Exact matrix paste and validation `lib/math/parse.ts:15,40`; matrix operations and multiplication traces `lib/math/matrix.ts:134–211`, `lib/math/multiplication.ts:30`.
- RREF and system playback `lib/math/elimination.ts:76`, `lib/math/solve.ts:40`, `components/tools/rref/RrefWorkspace.tsx:48–64,149,329–385`; lazy two-variable SVG line plot `components/tools/rref/SolutionSummary.tsx:16,115`, `components/visual/LinePlot.tsx:22`.
- Determinant methods, inversion, Cramer, spaces and operation hints live in `lib/math/determinant.ts`, `inverse.ts`, `cramer.ts`, `spaces.ts`, `practice.ts`; legacy app source remains in `web/js/`.
- English/Arabic interface and static export tests are evidenced by `5ef5755`, `app/globals.css:345`, and `.github/workflows/ci.yml:55`.

## 6. Contribution analysis

- VERIFIED — `git shortlog -sne --all` gives 39 + 9 under `hussainali7` and 7 under the matching public name. Author-filtered history includes the exact rebuild `6ea6124`, notes/search tests `781a13e`, localization tests `5ef5755` and Pages merge `500f272`. No teammate handle identified.
- VERIFIED — Merged PRs by `hussainhht`: #1 legacy learning, #2 exact-engine Next rebuild, #3 CI branch update, #4 and #6 Pages export, #5 notes/search tests. Exact fractions, row operations, interactive matrices and visualization are VERIFIED at `6ea6124` and current `500f272`.
- PARTIAL — Account attribution is clear. `AGENTS.md`/ `CLAUDE.md` enter at `6ea6124` alongside the rebuild. The former identifies a Next-generated agent block, and the latter references those instructions. The matched co-author trailer is `hussainhht`; specific generated code and division of work remain UNVERIFIED.

## 7. Engineering challenges solved

VERIFIED — The math layer preserves exact results even for decimal input. It tracks pivot and free columns alongside immutable before/after snapshots. Separating variable-pivot columns from the augmented RHS allows explicit contradiction detection (`lib/math/rational.ts:37,173`, `elimination.ts:87–99`, `solve.ts:40`).

## 8. Algorithms / logic to port

VERIFIED — `lib/math/rational.ts:8–21,37–62,85–121,168–219`; `rowOps.ts:8–62,93`; `rowOpNotation.ts:74–138`; `elimination.ts:76–168`; `solve.ts:40–95`. Input is a rectangular grid of strings. Output is the reduced exact matrix, rank, pivot coordinates, columns without pivots, numbered row-operation trace and the optional system classification.

```text
rational(n,d):
  reject d=0; canonicalize zero to (0,1); move sign to numerator
  g = gcd(abs(n), abs(d)); return (n/g, d/g)
decimal(s):
  parse sign, digits, fractional digits, exponent (abs ≤30)
  k = exponent - fractionalDigits.length
  return rational(signedDigits * 10^k,1) if k>=0 else rational(signedDigits,10^-k)
parse(cell):
  normalize typographic minus and fraction slash, remove whitespace
  reject empty, length >40, malformed fields, multiple slashes or zero divisor
  parse each side as decimal; for a fraction divide exactly
add(a,b) = rational(an*bd+bn*ad,ad*bd)
mul(a,b) = rational(an*bn,ad*bd); div(a,b) = rational(an*bd,ad*bn)
swap(A,i,j); scale(A,i,k≠0); replace(A,target,source,k)=target+k*source
reduce(A,limit=min(requestedLimit,width),mode=gaussJordan):
  pivotRow=0
  for c in [0,limit):
    r=first row >=pivotRow with nonzero A[r,c]
    if missing: record missing pivot column; continue
    if r != pivotRow: record swap
    if gaussJordan and pivot != 1: record scale by reciprocal
    for each nonpivot row (only rows below for forward mode):
      if A[r,c] != 0: record replace with factor -A[r,c]/A[pivotRow,c]
    record pivot; pivotRow++
  return result, pivots, missing columns, rank and steps
record(op): save number, purpose, pivot, before, after and changed cells
solve([A|b]): limit pivots to A; any zero LHS/nonzero RHS -> inconsistent
  else pivot every variable -> unique; else express pivots in terms of free variables
```

Synthetic preset `[["1/2","1","2"],["1","-1","1"]]` with 2 variables. Expected RREF `[["1","0","2"],["0","1","1"]]`. The trace stays exact, even if a view formats values as decimals. Unit fixture candidate `tests/unit/rational.test.ts`.

## 9. Visual identity

VERIFIED — `app/globals.css:5–44` has graph-paper `#f3f6f5`, grid `#dde6e3`, ink `#16253a`, blue `#1f4fb2`, pivot yellow `#ffe066`, target teal `#0a6f78` and source violet `#6a46c0`. STIX Two Text, Atkinson Hyperlegible Next and monospaced math controls. The matrix workspace emphasizes marked rows, explanations and discrete step playback.

## 10. Assets

VERIFIED — Live solver PNGs are staged under `assets/linearlab/` with the manifest and viewport-labelled filenames. The repo has no detected top-level license. Source and captures serve as research references pending reuse permission. Font assets retain their own upstream terms.

## 11. Screenshots

VERIFIED — Authentic GitHub Pages solver captured at 1440×900 and 390×844 on 2026-12-07. These show the hosted Next.js source, with the local build unnecessary for a source-authentic screen.

## 12. Portfolio demo opportunities

Build one exact system solver with a fraction preset, editable cells, step forward/back and a visible pivot/target explanation. Add a live line-intersection SVG for compatible two-variable systems. Keep fraction strings at the static component boundary since JSON does not serialize BigInt.

## 13. Lessons learned / open questions

VERIFIED — `6ea6124` moves from the old browser app into a testable, pure math engine. Pages subtree handling is explicitly tested in `.github/workflows/ci.yml:55`. Confirm code and font reuse terms before importing source.
