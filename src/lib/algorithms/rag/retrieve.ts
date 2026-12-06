/**
 * Retrieval engine supporting three scoring modes:
 * - 'vector': cosine similarity over hashed TF-IDF embeddings
 * - 'bm25': Okapi BM25 normalised against theoretical query self-score
 * - 'hybrid': weighted convex combination of vector + normalised BM25
 *
 * Returns ranked chunks along with per-term score contributions for
 * transparent visual explainability.
 * Pure TypeScript — zero dependencies.
 */

import { computeQueryBM25Normalizer, scoreBM25 } from './bm25';
import { cosine, embedTokens } from './embed';
import { tokenizeDetailed } from './tokenize';
import type {
  EmbeddedVector,
  RagIndex,
  RetrievalMode,
  RetrieveOptions,
  RetrievedChunk,
  TermContribution,
  TokenizationResult,
} from './types';

export const DEFAULT_RETRIEVE_K = 4;
export const DEFAULT_RETRIEVE_MODE: RetrievalMode = 'hybrid';
export const DEFAULT_HYBRID_ALPHA = 0.55;
export const DEFAULT_MIN_SCORE = 0;

/**
 * Score every chunk in the index against pre-tokenized & pre-embedded query
 * representations, returning all candidates sorted descending by score.
 */
export function scoreCandidates(
  queryTokens: TokenizationResult,
  queryEmbedding: EmbeddedVector,
  index: RagIndex,
  opts?: Pick<RetrieveOptions, 'mode' | 'hybridAlpha'>,
): RetrievedChunk[] {
  const mode: RetrievalMode = opts?.mode ?? DEFAULT_RETRIEVE_MODE;
  const alpha = Math.min(1, Math.max(0, opts?.hybridAlpha ?? DEFAULT_HYBRID_ALPHA));
  const bm25Normalizer = computeQueryBM25Normalizer(
    queryTokens.unigrams,
    index.bm25,
  );

  const uniqueQueryFeatures = Array.from(new Set(queryTokens.features));
  const scored: RetrievedChunk[] = [];

  for (let i = 0; i < index.chunks.length; i++) {
    const chunk = index.chunks[i];
    const chunkEmb = index.embeddings[i];
    if (chunk === undefined || chunkEmb === undefined) {
      continue;
    }

    const rawCosine = cosine(queryEmbedding.vector, chunkEmb.vector);
    const vectorScore = Math.max(0, rawCosine);

    const bm25Res = scoreBM25(queryTokens.unigrams, index.bm25, i);
    const bm25Normalized = Math.min(1, bm25Res.score / bm25Normalizer);

    let combinedScore: number;
    if (mode === 'vector') {
      combinedScore = vectorScore;
    } else if (mode === 'bm25') {
      combinedScore = bm25Normalized;
    } else {
      combinedScore = alpha * vectorScore + (1 - alpha) * bm25Normalized;
    }

    const termContributions: TermContribution[] = [];
    const matchedTerms: string[] = [];

    for (const term of uniqueQueryFeatures) {
      const qWeight = queryEmbedding.termWeights.get(term) ?? 0;
      const cWeight = chunkEmb.termWeights.get(term) ?? 0;
      const termVectorScore = qWeight * cWeight;
      const termBm25Raw = bm25Res.termScores.get(term) ?? 0;
      const termBm25Norm = termBm25Raw / bm25Normalizer;

      if (termVectorScore <= 0 && termBm25Raw <= 0) {
        continue;
      }

      let termCombined: number;
      if (mode === 'vector') {
        termCombined = termVectorScore;
      } else if (mode === 'bm25') {
        termCombined = termBm25Norm;
      } else {
        termCombined = alpha * termVectorScore + (1 - alpha) * termBm25Norm;
      }

      matchedTerms.push(term);
      termContributions.push({
        term,
        score: termCombined,
        vectorScore: termVectorScore,
        bm25Score: termBm25Raw,
      });
    }

    termContributions.sort(
      (a, b) =>
        b.score - a.score || (a.term < b.term ? -1 : a.term > b.term ? 1 : 0),
    );

    scored.push({
      chunk,
      rank: 0,
      score: combinedScore,
      vectorScore,
      bm25Score: bm25Res.score,
      bm25Normalized,
      matchedTerms,
      termContributions,
    });
  }

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      b.bm25Score - a.bm25Score ||
      (a.chunk.id < b.chunk.id ? -1 : a.chunk.id > b.chunk.id ? 1 : 0),
  );

  return scored.map((item, idx) => ({
    ...item,
    rank: idx + 1,
  }));
}

/**
 * Retrieve top-k ranked chunks for a query string, applying optional minScore
 * filtering and mode selection ('vector' | 'bm25' | 'hybrid').
 */
export function retrieve(
  query: string,
  index: RagIndex,
  opts?: RetrieveOptions,
): RetrievedChunk[] {
  const k = Math.max(0, Math.floor(opts?.k ?? DEFAULT_RETRIEVE_K));
  const minScore = opts?.minScore ?? DEFAULT_MIN_SCORE;

  if (k === 0 || query.trim().length === 0 || index.chunks.length === 0) {
    return [];
  }

  const queryTokens = tokenizeDetailed(query, index.tokenizeOptions);
  if (queryTokens.features.length === 0) {
    return [];
  }

  const queryEmbedding = embedTokens(queryTokens, index.embeddingModel);
  const scoreOpts: Pick<RetrieveOptions, 'mode' | 'hybridAlpha'> = {
    mode: opts?.mode ?? DEFAULT_RETRIEVE_MODE,
    hybridAlpha: opts?.hybridAlpha ?? DEFAULT_HYBRID_ALPHA,
  };
  const allCandidates = scoreCandidates(
    queryTokens,
    queryEmbedding,
    index,
    scoreOpts,
  );

  const filtered = allCandidates
    .filter((item) => item.score >= minScore)
    .slice(0, k);

  return filtered.map((item, idx) => ({
    ...item,
    rank: idx + 1,
  }));
}
