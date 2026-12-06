/**
 * Public entrypoint for the in-browser RAG retrieval pipeline.
 * Pure TypeScript — zero runtime dependencies, zero DOM assumptions.
 */

export * from './types';
export {
  DEFAULT_CHUNK_OPTIONS,
  resolveChunkOptions,
  chunkDocument,
  chunkCorpus,
} from './chunk';
export {
  DEFAULT_TOKENIZE_OPTIONS,
  ENGLISH_STOPWORDS,
  resolveTokenizeOptions,
  lightStem,
  tokenizeDetailed,
  tokenize,
} from './tokenize';
export {
  DEFAULT_EMBEDDING_DIMS,
  DEFAULT_BIGRAM_WEIGHT,
  EMBEDDING_STANDIN_NOTE,
  hashFeature,
  fitEmbeddingModel,
  embedTokens,
  cosine,
} from './embed';
export {
  DEFAULT_BM25_K1,
  DEFAULT_BM25_B,
  buildBM25Index,
  scoreBM25,
  computeQueryBM25Normalizer,
  searchBM25,
} from './bm25';
export {
  DEFAULT_PCA_SEED,
  DEFAULT_PCA_ITERATIONS,
  fitPCA2D,
  projectVector2D,
  projectAll2D,
} from './project';
export {
  DEFAULT_RETRIEVE_K,
  DEFAULT_RETRIEVE_MODE,
  DEFAULT_HYBRID_ALPHA,
  DEFAULT_MIN_SCORE,
  scoreCandidates,
  retrieve,
} from './retrieve';
export {
  DEFAULT_ANSWER_THRESHOLD,
  DEFAULT_MAX_SENTENCES,
  DEFAULT_MAX_CONTEXT_CHARS,
  EXTRACTIVE_ANSWER_DISCLAIMER,
  composeExtractiveAnswer,
} from './answer';
export { buildIndex, ask, evaluateRetrieval } from './pipeline';
