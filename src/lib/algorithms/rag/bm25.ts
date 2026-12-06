/**
 * Okapi BM25 lexical scoring (k1 = 1.2, b = 0.75) for pure BM25 and
 * hybrid retrieval modes, with per-term score attribution.
 * Pure TypeScript — zero dependencies.
 */

import type {
  BM25Index,
  BM25Options,
  BM25ScoreResult,
  TokenizationResult,
} from './types';

export const DEFAULT_BM25_K1 = 1.2;
export const DEFAULT_BM25_B = 0.75;

/**
 * Build a BM25 inverted-statistics index over chunk unigrams.
 */
export function buildBM25Index(
  tokenizedChunks: readonly TokenizationResult[],
  opts?: BM25Options,
): BM25Index {
  const k1 = opts?.k1 ?? DEFAULT_BM25_K1;
  const b = opts?.b ?? DEFAULT_BM25_B;
  const docCount = tokenizedChunks.length;

  const docLengths: number[] = [];
  const df = new Map<string, number>();
  const termFreqs: Map<string, number>[] = [];

  let totalLength = 0;

  for (const tokens of tokenizedChunks) {
    const unigrams = tokens.unigrams;
    const len = unigrams.length;
    docLengths.push(len);
    totalLength += len;

    const tf = new Map<string, number>();
    for (const term of unigrams) {
      tf.set(term, (tf.get(term) ?? 0) + 1);
    }
    termFreqs.push(tf);

    for (const term of tf.keys()) {
      df.set(term, (df.get(term) ?? 0) + 1);
    }
  }

  const avgDocLength = docCount > 0 ? totalLength / docCount : 0;

  // Lucene / Robertson non-negative smooth IDF
  const idf = new Map<string, number>();
  for (const [term, docFreq] of df.entries()) {
    const val = Math.log(1 + (docCount - docFreq + 0.5) / (docFreq + 0.5));
    idf.set(term, val);
  }

  return {
    k1,
    b,
    avgDocLength,
    docCount,
    docLengths,
    df,
    idf,
    termFreqs,
  };
}

/**
 * Compute BM25 score and per-term breakdown for a single chunk index.
 */
export function scoreBM25(
  queryUnigrams: readonly string[],
  index: BM25Index,
  chunkIndex: number,
): BM25ScoreResult {
  const termScores = new Map<string, number>();
  const docTf = index.termFreqs[chunkIndex];
  const docLen = index.docLengths[chunkIndex];

  if (
    docTf === undefined ||
    docLen === undefined ||
    index.docCount === 0 ||
    index.avgDocLength === 0
  ) {
    return { score: 0, termScores };
  }

  const uniqueQueryTerms = new Set(queryUnigrams);
  const lengthNorm = 1 - index.b + index.b * (docLen / index.avgDocLength);
  let total = 0;

  for (const term of uniqueQueryTerms) {
    const tf = docTf.get(term);
    if (tf === undefined || tf <= 0) {
      continue;
    }
    const idf = index.idf.get(term) ?? 0;
    const termScore =
      idf * ((tf * (index.k1 + 1)) / (tf + index.k1 * lengthNorm));
    if (termScore > 0) {
      termScores.set(term, termScore);
      total += termScore;
    }
  }

  return { score: total, termScores };
}

/**
 * Compute an upper-reference BM25 normalization denominator for a query so
 * BM25 scores map cleanly onto [0, 1] without artificially inflating weak or
 * out-of-domain queries.
 */
export function computeQueryBM25Normalizer(
  queryUnigrams: readonly string[],
  index: BM25Index,
): number {
  const uniqueQueryTerms = new Set(queryUnigrams);
  if (uniqueQueryTerms.size === 0) {
    return 1;
  }

  const oovIdf = Math.log(1 + (index.docCount + 0.5) / 0.5);
  let sumIdf = 0;
  for (const term of uniqueQueryTerms) {
    sumIdf += index.idf.get(term) ?? oovIdf;
  }

  // Corresponds to every unique query term appearing ~2x in an average-length chunk.
  const saturationMultiplier = (2 * (index.k1 + 1)) / (2 + index.k1);
  return Math.max(1e-6, sumIdf * saturationMultiplier);
}

/**
 * Score every chunk in the BM25 index against query unigrams.
 */
export function searchBM25(
  queryUnigrams: readonly string[],
  index: BM25Index,
): readonly { readonly chunkIndex: number; readonly result: BM25ScoreResult }[] {
  const scored: { readonly chunkIndex: number; readonly result: BM25ScoreResult }[] = [];
  for (let i = 0; i < index.docCount; i++) {
    scored.push({
      chunkIndex: i,
      result: scoreBM25(queryUnigrams, index, i),
    });
  }
  scored.sort((a, b) => b.result.score - a.result.score || a.chunkIndex - b.chunkIndex);
  return scored;
}
