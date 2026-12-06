/**
 * End-to-end in-browser RAG pipeline orchestrator:
 *   Documents -> Chunks -> Tokenize -> Embeddings & BM25 & 2D PCA -> Retrieval -> Context -> Extractive Answer
 *
 * Exposes timed stages, index statistics, every intermediate query stage for
 * interactive UI visualisations, and an evaluation helper.
 * Pure TypeScript — zero runtime dependencies, zero DOM assumptions.
 */

import { composeExtractiveAnswer } from './answer';
import { buildBM25Index } from './bm25';
import { chunkCorpus, resolveChunkOptions } from './chunk';
import { embedTokens, fitEmbeddingModel, hashFeature } from './embed';
import { fitPCA2D, projectAll2D, projectVector2D } from './project';
import {
  DEFAULT_HYBRID_ALPHA,
  DEFAULT_MIN_SCORE,
  DEFAULT_RETRIEVE_K,
  DEFAULT_RETRIEVE_MODE,
  scoreCandidates,
} from './retrieve';
import { resolveTokenizeOptions, tokenizeDetailed } from './tokenize';
import type {
  AnswerOptions,
  AskOptions,
  AskResult,
  BuildIndexOptions,
  Chunk,
  ChunkEmbedding,
  CorpusDocument,
  EvalQuestion,
  EvalQuestionResult,
  EvalSummary,
  QueryDimSummary,
  RagIndex,
  RetrievalMode,
  RetrieveOptions,
} from './types';

function nowMs(): number {
  const perf = (globalThis as { performance?: { now: () => number } })
    .performance;
  return perf !== undefined ? perf.now() : Date.now();
}

function roundMs(ms: number): number {
  return Math.round(ms * 1000) / 1000;
}

/**
 * Construct the searchable text for a chunk by prefixing document title and
 * section heading metadata while keeping `chunk.text` strictly aligned to its
 * exact source span inside `doc.body`.
 */
function buildChunkIndexText(chunk: Chunk): string {
  return `${chunk.docTitle} — ${chunk.heading}\n${chunk.text}`;
}

/**
 * Build the complete in-browser RAG index from a corpus with stage timings
 * and summary stats.
 */
export function buildIndex(
  corpus: readonly CorpusDocument[],
  opts?: BuildIndexOptions,
): RagIndex {
  const totalStart = nowMs();

  const chunkOptions = resolveChunkOptions(opts?.chunk);
  const tokenizeOptions = resolveTokenizeOptions(opts?.tokenize);

  // Stage 1: Chunking
  const chunkStart = nowMs();
  const chunks = chunkCorpus(corpus, chunkOptions);
  const chunkMs = nowMs() - chunkStart;

  // Stage 2: Tokenization
  const tokStart = nowMs();
  const chunkTokens = chunks.map((chunk) =>
    tokenizeDetailed(buildChunkIndexText(chunk), tokenizeOptions),
  );
  const tokenizeMs = nowMs() - tokStart;

  // Stage 3: Hashed TF-IDF Embeddings
  const embedStart = nowMs();
  const embedModelOpts: { dims?: number; bigramWeight?: number } = {};
  if (opts?.dims !== undefined) {
    embedModelOpts.dims = opts.dims;
  }
  if (opts?.bigramWeight !== undefined) {
    embedModelOpts.bigramWeight = opts.bigramWeight;
  }
  const embeddingModel = fitEmbeddingModel(chunkTokens, embedModelOpts);
  const embeddings: ChunkEmbedding[] = chunks.map((chunk, i) => {
    const tokens = chunkTokens[i];
    if (tokens === undefined) {
      throw new Error(`Missing tokenized entry for chunk ${chunk.id}`);
    }
    return {
      chunkId: chunk.id,
      ...embedTokens(tokens, embeddingModel),
    };
  });
  const embedMs = nowMs() - embedStart;

  // Stage 4: BM25 Index
  const bm25Start = nowMs();
  const bm25 = buildBM25Index(chunkTokens, opts?.bm25);
  const bm25Ms = nowMs() - bm25Start;

  // Stage 5: 2D PCA Projection
  const pcaStart = nowMs();
  const vectors = embeddings.map((e) => e.vector);
  const chunkIds = chunks.map((c) => c.id);
  const pca = fitPCA2D(vectors, opts?.pca);
  const chunkPoints2D = projectAll2D(vectors, chunkIds, pca);
  const pcaMs = nowMs() - pcaStart;

  const totalMs = nowMs() - totalStart;

  const docMap = new Map<string, CorpusDocument>();
  for (const doc of corpus) {
    docMap.set(doc.id, doc);
  }

  const chunkMap = new Map<string, Chunk>();
  let totalChunkChars = 0;
  let totalChunkTokens = 0;
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const tokens = chunkTokens[i];
    if (chunk !== undefined) {
      chunkMap.set(chunk.id, chunk);
      totalChunkChars += chunk.charCount;
    }
    if (tokens !== undefined) {
      totalChunkTokens += tokens.unigrams.length;
    }
  }

  const embeddingMap = new Map<string, ChunkEmbedding>();
  for (const emb of embeddings) {
    embeddingMap.set(emb.chunkId, emb);
  }

  const chunkCount = chunks.length;

  return {
    documents: [...corpus],
    docMap,
    chunks,
    chunkMap,
    chunkTokens,
    chunkOptions,
    tokenizeOptions,
    embeddingModel,
    embeddings,
    embeddingMap,
    bm25,
    pca,
    chunkPoints2D,
    timings: {
      chunkMs: roundMs(chunkMs),
      tokenizeMs: roundMs(tokenizeMs),
      embedMs: roundMs(embedMs),
      bm25Ms: roundMs(bm25Ms),
      pcaMs: roundMs(pcaMs),
      totalMs: roundMs(totalMs),
    },
    stats: {
      documentCount: corpus.length,
      chunkCount,
      vocabularySize: embeddingModel.vocabSize,
      embeddingDims: embeddingModel.dims,
      avgChunkChars: chunkCount > 0 ? Math.round(totalChunkChars / chunkCount) : 0,
      avgChunkTokens: chunkCount > 0 ? Math.round(totalChunkTokens / chunkCount) : 0,
      pcaExplainedVarianceRatio: pca.explainedVarianceRatio,
    },
  };
}

/**
 * Summarize the strongest active dimensions of the embedded query vector
 * along with the query features that hashed into each dimension.
 */
function summarizeTopDims(
  vector: Float32Array,
  uniqueFeatures: readonly string[],
  dims: number,
  limit = 10,
): QueryDimSummary[] {
  const bucketTerms = new Map<number, string[]>();
  for (const term of uniqueFeatures) {
    const { dim } = hashFeature(term, dims);
    const list = bucketTerms.get(dim);
    if (list !== undefined) {
      list.push(term);
    } else {
      bucketTerms.set(dim, [term]);
    }
  }

  const active: QueryDimSummary[] = [];
  for (let d = 0; d < vector.length; d++) {
    const value = vector[d] ?? 0;
    if (value !== 0) {
      active.push({
        dim: d,
        value,
        terms: bucketTerms.get(d) ?? [],
      });
    }
  }

  active.sort((a, b) => Math.abs(b.value) - Math.abs(a.value) || a.dim - b.dim);
  return active.slice(0, limit);
}

/**
 * Execute a full query through the pipeline, returning every intermediate stage
 * (tokens, query vector + top dims + 2D point, candidates, retrieved chunks,
 * context window, and extractive answer) for interactive visualisation.
 */
export function ask(
  index: RagIndex,
  question: string,
  opts?: AskOptions,
): AskResult {
  const totalStart = nowMs();
  const mode: RetrievalMode = opts?.mode ?? DEFAULT_RETRIEVE_MODE;
  const k = Math.max(0, Math.floor(opts?.k ?? DEFAULT_RETRIEVE_K));
  const minScore = opts?.minScore ?? DEFAULT_MIN_SCORE;
  const hybridAlpha = opts?.hybridAlpha ?? DEFAULT_HYBRID_ALPHA;
  const candidatePreviewLimit = Math.max(
    k,
    opts?.candidatePreviewLimit ?? Math.max(8, k * 2),
  );

  // Stage 1: Tokenize query
  const tokStart = nowMs();
  const queryTokens = tokenizeDetailed(question, index.tokenizeOptions);
  const tokenizeMs = nowMs() - tokStart;

  // Stage 2: Embed query
  const embedStart = nowMs();
  const queryEmbedding = embedTokens(queryTokens, index.embeddingModel);
  const uniqueFeatures = Array.from(new Set(queryTokens.features));
  const topDims = summarizeTopDims(
    queryEmbedding.vector,
    uniqueFeatures,
    index.embeddingModel.dims,
  );
  const embedMs = nowMs() - embedStart;

  // Stage 3: Project query vector into 2D PCA space
  const projStart = nowMs();
  const point2D = projectVector2D(queryEmbedding.vector, index.pca);
  const projectMs = nowMs() - projStart;

  // Stage 4: Score candidates & retrieve top-k
  const retStart = nowMs();
  const allCandidates =
    queryTokens.features.length > 0
      ? scoreCandidates(queryTokens, queryEmbedding, index, {
          mode,
          hybridAlpha,
        })
      : [];

  const candidates = allCandidates.slice(0, candidatePreviewLimit);
  const retrieved = allCandidates
    .filter((item) => item.score >= minScore)
    .slice(0, k)
    .map((item, idx) => ({
      ...item,
      rank: idx + 1,
    }));
  const retrieveMs = nowMs() - retStart;

  // Stage 5: Extractive answer & context window
  const ansStart = nowMs();
  const answerOpts: AnswerOptions = {
    ...(opts?.threshold !== undefined ? { threshold: opts.threshold } : {}),
    ...(opts?.maxSentences !== undefined
      ? { maxSentences: opts.maxSentences }
      : {}),
    ...(opts?.maxContextChars !== undefined
      ? { maxContextChars: opts.maxContextChars }
      : {}),
  };
  const answer = composeExtractiveAnswer(question, retrieved, index, answerOpts);
  const answerMs = nowMs() - ansStart;

  const totalMs = nowMs() - totalStart;

  return {
    question,
    mode,
    queryTokens,
    queryVector: {
      dims: index.embeddingModel.dims,
      norm: queryEmbedding.norm,
      nonZeroDims: queryEmbedding.nonZeroDims,
      topDims,
      topFeatures: queryEmbedding.topFeatures,
      point2D,
    },
    candidates,
    retrieved,
    contextWindow: answer.contextWindow,
    answer,
    timings: {
      tokenizeMs: roundMs(tokenizeMs),
      embedMs: roundMs(embedMs),
      projectMs: roundMs(projectMs),
      retrieveMs: roundMs(retrieveMs),
      answerMs: roundMs(answerMs),
      totalMs: roundMs(totalMs),
    },
  };
}

/**
 * Evaluate recall@k across answerable questions and refusal accuracy across
 * unanswerable questions for a given retrieval mode.
 */
export function evaluateRetrieval(
  index: RagIndex,
  questions: readonly EvalQuestion[],
  opts?: RetrieveOptions & AnswerOptions,
): EvalSummary {
  const mode: RetrievalMode = opts?.mode ?? DEFAULT_RETRIEVE_MODE;
  const k = Math.max(1, Math.floor(opts?.k ?? DEFAULT_RETRIEVE_K));

  const results: EvalQuestionResult[] = [];
  let answerableCount = 0;
  let unanswerableCount = 0;
  let recallSum = 0;
  let refusedCount = 0;

  for (const q of questions) {
    const res = ask(index, q.question, {
      ...opts,
      mode,
      k,
    });

    const retrievedDocIds = Array.from(
      new Set(res.retrieved.map((r) => r.chunk.docId)),
    );

    if (q.expectedDocIds.length > 0) {
      answerableCount++;
      const retrievedSet = new Set(retrievedDocIds);
      let hits = 0;
      for (const expectedId of q.expectedDocIds) {
        if (retrievedSet.has(expectedId)) {
          hits++;
        }
      }
      const recall = hits / q.expectedDocIds.length;
      recallSum += recall;

      results.push({
        id: q.id,
        question: q.question,
        category: q.category,
        expectedDocIds: q.expectedDocIds,
        retrievedDocIds,
        recallAtK: recall,
        answerStatus: res.answer.status,
        topScore: res.answer.topScore,
      });
    } else {
      unanswerableCount++;
      if (res.answer.status === 'insufficient-context') {
        refusedCount++;
      }
      results.push({
        id: q.id,
        question: q.question,
        category: q.category,
        expectedDocIds: q.expectedDocIds,
        retrievedDocIds,
        recallAtK: null,
        answerStatus: res.answer.status,
        topScore: res.answer.topScore,
      });
    }
  }

  return {
    mode,
    k,
    answerableCount,
    unanswerableCount,
    meanRecallAtK: answerableCount > 0 ? recallSum / answerableCount : 0,
    unanswerableRefusalRate:
      unanswerableCount > 0 ? refusedCount / unanswerableCount : 1,
    results,
  };
}
