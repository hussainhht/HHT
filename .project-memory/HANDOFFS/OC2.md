# OC2 — Exact rational arithmetic + step-by-step RREF

**Status:** complete (no commit, no dependency install).

## Files written
- `src/lib/algorithms/linear/fraction.ts` — immutable BigInt `Fraction`, typed `FractionError`, exact parsing of integers/decimals/fractions/scientific notation, arithmetic, comparison, `toJSON`/`toNumber`.
- `src/lib/algorithms/linear/rref.ts` — `rrefSteps`, `determinant`, `parseMatrix`.
- `src/lib/algorithms/linear/index.ts` — re-exports.
- `src/lib/algorithms/linear/linear.test.ts` — 21 Vitest cases.
- `.project-memory/HANDOFFS/OC2.md` — this file.

## Semantic parity with LinearLab (read-only source at `hht-research-cache/repos/LinearLab_`)
- Normalisation/sign/gcd: `lib/math/rational.ts:8-17,37-45`. Parsing limits and typographic cleanup: `rational.ts:168-223` (40 chars, |exponent| ≤ 30, one slash, decimals on either side, zero denominator rejected). Error types are new (original returned `{ok:false,error}`); codes `invalid` / `zero-denominator` / `division-by-zero`.
- Pivot strategy: `lib/math/elimination.ts:101-156` — first nonzero entry at/below the pivot row, swap, reciprocal scale to 1, clear every other row in the column, skip pivotless columns. Pivot limit for `[A|b]` mirrors `elimination.ts:76-81` / `solve.ts:40-46`.
- Step wording: `lib/math/explain.ts:33-78` plus formatting from `lib/math/notation.ts:19-23,30-32,38-42,48-69` (`R2 ← R2 − 3R1`, `3 − 3·1 = 0`, “Eliminate x1 from R2”, true minus sign). Deviation: the original returns `{title, operation, reason}`; `Step` exposes the same content as one `description` string, and row labels are ASCII (`R1`) rather than subscripted (`R₁`).
- Classification: `lib/math/solve.ts:40-93` — contradiction scan from `rank` down, unique when every variable has a pivot, otherwise free variables; `values` is the particular solution with free variables at 0 (original `particular`). Deviation: kind `'inconsistent'` is surfaced as `'none'`; direction vectors are not returned, only `freeVariables`.
- Determinant: `lib/math/determinant.ts:27-45` — forward elimination only, sign from swaps, triples of the diagonal, zero when a column has no pivot. Non-square input throws `RangeError` (original `MatrixDimensionError`).
- `parseMatrix` mirrors row splitting and space/comma cells (`lib/math/parse.ts:40-77`, simplified to the required newline-row form); errors gain row/column context.
- `opts.augmented` is inferred only when the matrix has rows; an empty matrix yields no `solution` key.

## Tests run
```
npx -y vitest@5.1.2 run src/lib/algorithms/linear
→ Test Files 1 passed (1); Tests 21 passed (21); Duration 2.49s

npx -y -p typescript@5.9 tsc --noEmit --strict --noUncheckedIndexedAccess \
  --exactOptionalPropertyTypes --target es2022 --module esnext --moduleResolution bundler \
  src/lib/algorithms/linear/index.ts
→ exit 0, no diagnostics
```
Coverage: fraction normalisation/arithmetic/parsing errors/immutability/JSON; RREF unique, infinite, inconsistent, identity, zero, non-augmented, 3×4 fractional pivots; step replay reproduces every snapshot and the result; determinant 2×2, 3×3, fractions, swaps, singular, non-square, non-mutation; `parseMatrix` separators and error context.

## Risks
- `parseMatrix` intentionally accepts only newline-delimited rows (no MATLAB `[1 2; 3 4]`), matching the task brief rather than the original paste helper.
- Infinite systems expose only the particular point and free-variable indices; a future UI needing vector directions/affine strings must derive them.
- `Fraction.from(3.14)` follows shortest decimal text (`157/50`), matching `Rational.fromNumber`, not binary-float expansion.
