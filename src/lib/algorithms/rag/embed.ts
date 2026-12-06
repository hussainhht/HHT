/**
 * Deterministic hashed TF-IDF embeddings (feature hashing of unigrams + bigrams
 * into D=256 signed buckets, smooth corpus IDF, L2-normalised).
 *
 * HONEST LIMITATION: This is a pure-TypeScript lexical stand-in for neural
 * dense embeddings so the browser demo runs 100% statically with zero API calls
 * or model weights. It captures exact lexical, stemmed, and bigram overlap —
 * not learned neural semantics or cross-vocabulary paraphrase equivalence.
 */

import type {
  EmbeddedVector,
  EmbeddingModel,
  FeatureWeight,
  TokenizationResult,
} from './types';

export const DEFAULT_EMBEDDING_DIMS = 256;
export const DEFAULT_BIGRAM_WEIGHT = 0.85;

export const EMBEDDING_STANDIN_NOTE =
  'Deterministic feature-hashed TF-IDF stand-in (D=256, signed hashing, L2-normalised). Captures lexical and bigram similarity in-browser with zero ML weights or API calls — not neural semantic embeddings.';

/**
 * Deterministic 32-bit FNV-1a hash with configurable seed offset.
 */
function fnv1a32(input: string, seed: number): number {
  let hash = (0x811c9dc5 ^ seed) >>> 0;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  // Final avalanche mix for uniform bucket distribution
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b) >>> 0;
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35) >>> 0;
  hash ^= hash >>> 16;
  return hash >>> 0;
}

/**
 * Map a feature term deterministically to a dimension bucket and sign (+1 / -1)
 * using Weinberger signed feature hashing.
 */
export function hashFeature(
  term: string,
  dims: number = DEFAULT_EMBEDDING_DIMS,
): { readonly dim: number; readonly sign: 1 | -1 } {
  const safeDims = Math.max(1, Math.floor(dims));
  const hBucket = fnv1a32(term, 0x9e3779b9);
  const hSign = fnv1a32(term, 0x7f4a7c15);
  return {
    dim: hBucket % safeDims,
    sign: (hSign & 1) === 0 ? 1 : -1,
  };
}

/**
 * Fit smooth IDF statistics from tokenized corpus chunks.
 */
export function fitEmbeddingModel(
  tokenizedChunks: readonly TokenizationResult[],
  opts?: { readonly dims?: number; readonly bigramWeight?: number },
): EmbeddingModel {
  const dims = Math.max(8, Math.floor(opts?.dims ?? DEFAULT_EMBEDDING_DIMS));
  const bigramWeight = opts?.bigramWeight ?? DEFAULT_BIGRAM_WEIGHT;
  const chunkCount = tokenizedChunks.length;
  const df = new Map<string, number>();

  for (const tokens of tokenizedChunks) {
    const seen = new Set<string>(tokens.features);
    for (const term of seen) {
      df.set(term, (df.get(term) ?? 0) + 1);
    }
  }

  const idf = new Map<string, number>();
  for (const [term, docFreq] of df.entries()) {
    // Smooth IDF: strictly positive and well-behaved on small corpora
    idf.set(term, Math.log((chunkCount + 1) / (docFreq + 1)) + 1);
  }

  return {
    dims,
    idf,
    vocabSize: df.size,
    chunkCount,
    bigramWeight,
    method: 'hashed-tfidf-lexical-standin',
    note: EMBEDDING_STANDIN_NOTE,
  };
}

/**
 * Embed a TokenizationResult into a deterministic L2-normalised Float32Array
 * using signed feature hashing and sublinear TF-IDF weights.
 */
export function embedTokens(
  tokens: TokenizationResult,
  model: EmbeddingModel,
  topFeatureLimit = 12,
): EmbeddedVector {
  const vector = new Float32Array(model.dims);
  const counts = new Map<string, number>();

  for (const term of tokens.features) {
    counts.set(term, (counts.get(term) ?? 0) + 1);
  }

  const oovIdf = Math.log(model.chunkCount + 1) + 1;
  const rawFeatures: FeatureWeight[] = [];
  const rawWeights = new Map<string, number>();

  for (const [term, count] of counts.entries()) {
    const isBigram = term.includes('_');
    const tf = 1 + Math.log(count);
    const idfVal = model.idf.get(term) ?? oovIdf;
    const scale = isBigram ? model.bigramWeight : 1.0;
    const weight = tf * idfVal * scale;
    const { dim, sign } = hashFeature(term, model.dims);

    vector[dim] = (vector[dim] ?? 0) + sign * weight;
    rawWeights.set(term, weight);
    rawFeatures.push({
      term,
      dim,
      sign,
      tf,
      idf: idfVal,
      weight,
      isBigram,
    });
  }

  let sumSq = 0;
  let nonZeroDims = 0;
  for (let i = 0; i < vector.length; i++) {
    const v = vector[i] ?? 0;
    if (v !== 0) {
      nonZeroDims++;
      sumSq += v * v;
    }
  }

  const norm = Math.sqrt(sumSq);
  const termWeights = new Map<string, number>();

  if (norm > 0) {
    for (let i = 0; i < vector.length; i++) {
      vector[i] = (vector[i] ?? 0) / norm;
    }
    for (const [term, w] of rawWeights.entries()) {
      termWeights.set(term, w / norm);
    }
  }

  rawFeatures.sort(
    (a, b) =>
      b.weight - a.weight || (a.term < b.term ? -1 : a.term > b.term ? 1 : 0),
  );

  return {
    vector,
    norm: norm > 0 ? 1 : 0,
    nonZeroDims,
    topFeatures: rawFeatures.slice(0, topFeatureLimit),
    termWeights,
  };
}

/**
 * Cosine similarity between two equal-length vectors.
 * Returns a value bounded in [-1, 1] (or 0 if either vector has zero norm).
 */
export function cosine(a: Float32Array, b: Float32Array): number {
  if (a.length !== b.length) {
    throw new Error(
      `Vector dimension mismatch: ${String(a.length)} vs ${String(b.length)}`,
    );
  }

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    dot += av * bv;
    normA += av * av;
    normB += bv * bv;
  }

  if (normA === 0 || normB === 0) {
    return 0;
  }

  const raw = dot / (Math.sqrt(normA) * Math.sqrt(normB));
  if (raw > 1) return 1;
  if (raw < -1) return -1;
  return raw;
}
