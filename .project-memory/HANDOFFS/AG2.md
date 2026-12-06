# Handoff — AG2: In-Browser RAG Retrieval Pipeline & Synthetic Corpus

- **Status:** Complete (verified; no commits made per task brief)
- **Workspace:** `C:\Users\hanwd\.t3\projects\the-crimson-architect` (shared checkout — only newly created files written, no existing files modified, no `npm install` run)

## Files Created

1. `src/lib/data/guidely/corpus.ts` — Fictional "Meridian Works" miniature enterprise knowledge base (20 documents, 120–350 words each, markdown-lite with `##` headings) across HR policies, IT/security, onboarding, two fictional products (`PulseGrid` & `LedgerFlow`), two project briefs (`Project Horizon` & `Project Compass`), three resolved support tickets (`MW-1042`, `MW-1089`, `MW-1114`), an org/department directory, and an internal FAQ; plus 12 evaluation questions (6 single-doc, 4 multi-doc, 2 deliberately unanswerable) and `MERIDIAN_CORPUS_METADATA` (clearly separating fictional demo counts from Guidely's `USER-REPORTED (in development)` real dataset counts: 454 files, 395 knowledge-base docs, 120 synthetic employee profiles, 16 departments, 8 products, 24 projects, 25 customers, 50 support tickets, 200 evaluation questions).
2. `src/lib/algorithms/rag/types.ts` — Strict TypeScript interfaces for corpus, chunks, tokens, embeddings, BM25, PCA, retrieval, extractive answers, pipeline stages, and evaluation summaries.
3. `src/lib/algorithms/rag/tokenize.ts` — Deterministic lowercasing, punctuation/markdown stripping, English stopword filter, light suffix stemmer (preserving short acronyms like `sso`, `mfa`, `rpo`, `rto`), and optional adjacent unigram bigrams (`a_b`).
4. `src/lib/algorithms/rag/chunk.ts` — Heading/paragraph-aware chunker with configurable `targetChars` (440), `maxChars` (640), `overlapChars` (90), stable deterministic IDs (`<docId>::c00`, ...), sentence-boundary splitting & overlap when a section exceeds `targetChars`, and exact source spans (`doc.body.slice(span.start, span.end) === chunk.text`).
5. `src/lib/algorithms/rag/embed.ts` — Deterministic feature-hashed TF-IDF embeddings (`D = 256`, Weinberger signed FNV-1a hashing, sublinear TF, smooth corpus IDF, unigram + weighted bigram features, L2-normalised) and `cosine()`. Explicitly documented in code and runtime metadata (`method: 'hashed-tfidf-lexical-standin'`) as a lexical stand-in for neural embeddings.
6. `src/lib/algorithms/rag/bm25.ts` — Okapi BM25 (`k1 = 1.2`, `b = 0.75`, non-negative Robertson/Lucene IDF) with per-term score attribution and query-relative normalization (`computeQueryBM25Normalizer`) that maps scores onto `[0, 1]` without inflating out-of-domain queries.
7. `src/lib/algorithms/rag/project.ts` — Deterministic 2D PCA via Mulberry32-seeded power iteration (`seed = 42`, `iterations = 80`) and Gram-Schmidt deflation without materializing a `D x D` covariance matrix; canonical sign selection and descending eigenvalue ordering.
8. `src/lib/algorithms/rag/retrieve.ts` — `retrieve(query, index, { k, mode: 'vector' | 'bm25' | 'hybrid', minScore, hybridAlpha })` and `scoreCandidates()`, returning ranked chunks plus exact per-term `vectorScore`, `bm25Score`, and combined contributions for UI explainability.
9. `src/lib/algorithms/rag/answer.ts` — Extractive answer composer (`mode: 'extractive'`, explicit runtime `disclaimer`) that selects and deduplicates top-scoring verbatim sentences from retrieved chunks, encourages multi-doc coverage for multi-doc queries, orders by chunk rank & document position, attaches sequential `[n]` citations mapped to real `docId` + `chunkId`, and refuses with `status: 'insufficient-context'` when `topScore < threshold` (default `0.19`).
10. `src/lib/algorithms/rag/pipeline.ts` — `buildIndex(corpus, opts)` (timed stages + index stats), `ask(index, question, opts)` (exposes every intermediate stage: `queryTokens`, `queryVector` + `topDims` + 2D PCA `point2D`, `candidates`, `retrieved`, `contextWindow`, `answer`, and stage `timings`), and `evaluateRetrieval()`.
11. `src/lib/algorithms/rag/index.ts` — Public barrel export.
12. `src/lib/algorithms/rag/rag.test.ts` — 13 Vitest tests covering corpus invariants, chunk coverage/overlap/spans/IDs, tokenizer, embeddings/cosine, BM25, PCA determinism/orthogonality/variance ordering, retrieval recall@4, unanswerable refusal, citation integrity, and `< 150 ms` build performance.

## Measured Retrieval Metrics & Performance

Measured on `MERIDIAN_CORPUS` (20 docs -> 76 chunks, 3,725 vocabulary features, 256 embedding dims) and `MERIDIAN_EVAL_QUESTIONS` (10 answerable: 6 single-doc + 4 multi-doc; 2 unanswerable):

| Mode | Recall@1 | Recall@2 | Recall@4 | Answerable Score Range | Unanswerable Scores (`eval-11`, `eval-12`) | Unanswerable Refusal Rate |
|---|---:|---:|---:|---|---|---:|
| `vector` | 0.800 | 0.850 | **0.950** | `0.217` – `0.528` | `0.168`, `0.128` | 100% (2/2) |
| `bm25` | 0.800 | 0.900 | **0.950** | `0.517` – `0.973` | `0.118`, `0.075` | 100% (2/2) |
| `hybrid` (α=0.55) | 0.800 | 0.850 | **0.950** | `0.361` – `0.728` | `0.124`, `0.078` | 100% (2/2) |

- Single missed expected doc across modes at `k=4`:
  - `vector` retrieved 1 of 2 expected docs on `eval-07` (recall 0.5) and 2/2 on `eval-10`.
  - `bm25` & `hybrid` retrieved 2/2 on `eval-07` and 1/2 on `eval-10` (recall 0.5).
  - Overall mean `recall@4 = 0.950` across all three modes (well above the `>= 0.80` target).
- `buildIndex(MERIDIAN_CORPUS)` Node 22.19 timing: **`63.058 ms`** total (budget `< 150 ms`):
  - `chunk`: `1.293 ms`
  - `tokenize`: `7.783 ms`
  - `embed`: `32.720 ms`
  - `bm25`: `1.978 ms`
  - `pca`: `19.245 ms` (explained variance ratio: `[0.043, 0.039]`)

## Verification Commands & Results

1. **Vitest unit suite:**
   ```
   npx -y vitest@5.1.2 run src/lib/algorithms/rag
   ```
   Result: **PASS** — `Test Files 1 passed (1)`, `Tests 13 passed (13)` (`Duration 2.09s`).
2. **Strict TypeScript typecheck (zero `any`):**
   ```
   npx -y -p typescript@5.9 tsc --noEmit --strict --noUncheckedIndexedAccess --exactOptionalPropertyTypes --target es2022 --module esnext --moduleResolution bundler src/lib/algorithms/rag/index.ts src/lib/data/guidely/corpus.ts
   ```
   Result: **PASS** — exited with code `0`, zero diagnostics.

## Honest Limitations (for UI Disclosure)

- **Lexical stand-in, not neural embeddings:** Hashed TF-IDF (`D=256`) captures stemmed lexical and bigram similarity deterministically in-browser, not neural semantic equivalence or synonym paraphrasing (e.g., querying "PTO" vs "annual leave" relies on overlapping stemmed terms or bigrams rather than learned semantic geometry). Hash collisions in 256 buckets can also introduce small cosine noise on unrelated queries.
- **Extractive, not generative:** `composeExtractiveAnswer()` selects and orders verbatim sentences from retrieved chunks with `[n]` citations. It does not synthesize prose, perform reasoning, or call any LLM API.
- **2D PCA projection compression:** Projecting 256-dim sparse TF-IDF vectors to 2D captures ~8.2% of total variance (`PC1 = 4.3%`, `PC2 = 3.9%`); the 2D scatter plot is an illustrative neighborhood map, not exact cosine distance preservation.
- **Miniature fictional corpus:** The 20-document "Meridian Works" corpus is original synthetic fiction built for the static browser visualization and is distinct from Guidely's real in-development dataset (all real Guidely counts remain `USER-REPORTED` pending repository verification).

## Risks & Downstream Integration Notes

- Downstream UI components should label the visualization clearly as an **in-browser static simulation** using **hashed TF-IDF lexical embeddings** and **extractive sentence selection (no LLM)**.
- Extensionless relative imports (`./types`, `./tokenize`, etc.) are used throughout `src/lib/algorithms/rag/` to match Astro/Vite (`moduleResolution: "bundler"`) and Vitest.
