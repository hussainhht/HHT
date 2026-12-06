/**
 * Shared types for the in-browser RAG retrieval pipeline and synthetic corpus.
 * Pure TypeScript — zero runtime dependencies, zero DOM assumptions.
 */

export type CorpusDocType =
  | 'policy'
  | 'guide'
  | 'product'
  | 'project'
  | 'ticket'
  | 'faq';

export interface CorpusDocument {
  readonly id: string;
  readonly title: string;
  readonly department: string;
  readonly type: CorpusDocType;
  readonly updated: string; // YYYY-MM-DD
  readonly body: string; // Markdown-lite with ## headings
}

export interface EvalQuestion {
  readonly id: string;
  readonly question: string;
  readonly expectedDocIds: readonly string[];
  readonly category: 'single-doc' | 'multi-doc' | 'unanswerable';
  readonly notes?: string;
}

export interface ChunkOptions {
  readonly targetChars?: number;
  readonly maxChars?: number;
  readonly overlapChars?: number;
  readonly minChunkChars?: number;
}

export interface ResolvedChunkOptions {
  readonly targetChars: number;
  readonly maxChars: number;
  readonly overlapChars: number;
  readonly minChunkChars: number;
}

export interface ChunkSpan {
  readonly start: number;
  readonly end: number;
}

export interface Chunk {
  readonly id: string;
  readonly docId: string;
  readonly docTitle: string;
  readonly docType: CorpusDocType;
  readonly department: string;
  readonly heading: string;
  readonly index: number;
  readonly text: string;
  readonly span: ChunkSpan;
  readonly wordCount: number;
  readonly charCount: number;
}

export interface TokenizeOptions {
  readonly removeStopwords?: boolean;
  readonly stem?: boolean;
  readonly bigrams?: boolean;
  readonly minLength?: number;
}

export interface ResolvedTokenizeOptions {
  readonly removeStopwords: boolean;
  readonly stem: boolean;
  readonly bigrams: boolean;
  readonly minLength: number;
}

export interface TokenizationResult {
  readonly rawTokens: readonly string[];
  readonly normalizedTokens: readonly string[];
  readonly unigrams: readonly string[];
  readonly bigrams: readonly string[];
  readonly features: readonly string[];
}

export interface FeatureWeight {
  readonly term: string;
  readonly dim: number;
  readonly sign: 1 | -1;
  readonly tf: number;
  readonly idf: number;
  readonly weight: number;
  readonly isBigram: boolean;
}

export interface EmbeddingModel {
  readonly dims: number;
  readonly idf: ReadonlyMap<string, number>;
  readonly vocabSize: number;
  readonly chunkCount: number;
  readonly bigramWeight: number;
  readonly method: 'hashed-tfidf-lexical-standin';
  readonly note: string;
}

export interface EmbeddedVector {
  readonly vector: Float32Array;
  readonly norm: number;
  readonly nonZeroDims: number;
  readonly topFeatures: readonly FeatureWeight[];
  readonly termWeights: ReadonlyMap<string, number>;
}

export interface ChunkEmbedding extends EmbeddedVector {
  readonly chunkId: string;
}

export interface BM25Options {
  readonly k1?: number;
  readonly b?: number;
}

export interface BM25Index {
  readonly k1: number;
  readonly b: number;
  readonly avgDocLength: number;
  readonly docCount: number;
  readonly docLengths: readonly number[];
  readonly df: ReadonlyMap<string, number>;
  readonly idf: ReadonlyMap<string, number>;
  readonly termFreqs: readonly ReadonlyMap<string, number>[];
}

export interface BM25ScoreResult {
  readonly score: number;
  readonly termScores: ReadonlyMap<string, number>;
}

export interface PCAOptions {
  readonly seed?: number;
  readonly iterations?: number;
}

export interface PCA2DModel {
  readonly dims: number;
  readonly mean: Float64Array;
  readonly components: readonly [Float64Array, Float64Array];
  readonly eigenvalues: readonly [number, number];
  readonly explainedVarianceRatio: readonly [number, number];
  readonly totalVariance: number;
  readonly seed: number;
}

export interface ProjectedPoint {
  readonly id: string;
  readonly x: number;
  readonly y: number;
}

export type RetrievalMode = 'vector' | 'bm25' | 'hybrid';

export interface RetrieveOptions {
  readonly k?: number;
  readonly mode?: RetrievalMode;
  readonly minScore?: number;
  readonly hybridAlpha?: number;
}

export interface TermContribution {
  readonly term: string;
  readonly score: number;
  readonly vectorScore: number;
  readonly bm25Score: number;
}

export interface RetrievedChunk {
  readonly chunk: Chunk;
  readonly rank: number;
  readonly score: number;
  readonly vectorScore: number;
  readonly bm25Score: number;
  readonly bm25Normalized: number;
  readonly matchedTerms: readonly string[];
  readonly termContributions: readonly TermContribution[];
}

export interface Citation {
  readonly index: number;
  readonly docId: string;
  readonly docTitle: string;
  readonly chunkId: string;
  readonly heading: string;
  readonly quote: string;
  readonly score: number;
}

export interface ContextWindowEntry {
  readonly citationIndex: number;
  readonly chunkId: string;
  readonly docId: string;
  readonly docTitle: string;
  readonly heading: string;
  readonly text: string;
  readonly score: number;
  readonly charCount: number;
}

export interface AnswerOptions {
  readonly threshold?: number;
  readonly maxSentences?: number;
  readonly maxContextChars?: number;
}

export interface AnswerResult {
  readonly status: 'answered' | 'insufficient-context';
  readonly mode: 'extractive';
  readonly disclaimer: string;
  readonly text: string;
  readonly citations: readonly Citation[];
  readonly contextWindow: readonly ContextWindowEntry[];
  readonly topScore: number;
  readonly threshold: number;
  readonly reason?: string;
}

export interface IndexStageTimings {
  readonly chunkMs: number;
  readonly tokenizeMs: number;
  readonly embedMs: number;
  readonly bm25Ms: number;
  readonly pcaMs: number;
  readonly totalMs: number;
}

export interface IndexStats {
  readonly documentCount: number;
  readonly chunkCount: number;
  readonly vocabularySize: number;
  readonly embeddingDims: number;
  readonly avgChunkChars: number;
  readonly avgChunkTokens: number;
  readonly pcaExplainedVarianceRatio: readonly [number, number];
}

export interface BuildIndexOptions {
  readonly chunk?: ChunkOptions;
  readonly tokenize?: TokenizeOptions;
  readonly dims?: number;
  readonly bigramWeight?: number;
  readonly bm25?: BM25Options;
  readonly pca?: PCAOptions;
}

export interface RagIndex {
  readonly documents: readonly CorpusDocument[];
  readonly docMap: ReadonlyMap<string, CorpusDocument>;
  readonly chunks: readonly Chunk[];
  readonly chunkMap: ReadonlyMap<string, Chunk>;
  readonly chunkTokens: readonly TokenizationResult[];
  readonly chunkOptions: ResolvedChunkOptions;
  readonly tokenizeOptions: ResolvedTokenizeOptions;
  readonly embeddingModel: EmbeddingModel;
  readonly embeddings: readonly ChunkEmbedding[];
  readonly embeddingMap: ReadonlyMap<string, ChunkEmbedding>;
  readonly bm25: BM25Index;
  readonly pca: PCA2DModel;
  readonly chunkPoints2D: readonly ProjectedPoint[];
  readonly timings: IndexStageTimings;
  readonly stats: IndexStats;
}

export interface QueryDimSummary {
  readonly dim: number;
  readonly value: number;
  readonly terms: readonly string[];
}

export interface QueryVectorSummary {
  readonly dims: number;
  readonly norm: number;
  readonly nonZeroDims: number;
  readonly topDims: readonly QueryDimSummary[];
  readonly topFeatures: readonly FeatureWeight[];
  readonly point2D: { readonly x: number; readonly y: number };
}

export interface AskOptions extends RetrieveOptions, AnswerOptions {
  readonly candidatePreviewLimit?: number;
}

export interface AskStageTimings {
  readonly tokenizeMs: number;
  readonly embedMs: number;
  readonly projectMs: number;
  readonly retrieveMs: number;
  readonly answerMs: number;
  readonly totalMs: number;
}

export interface AskResult {
  readonly question: string;
  readonly mode: RetrievalMode;
  readonly queryTokens: TokenizationResult;
  readonly queryVector: QueryVectorSummary;
  readonly candidates: readonly RetrievedChunk[];
  readonly retrieved: readonly RetrievedChunk[];
  readonly contextWindow: readonly ContextWindowEntry[];
  readonly answer: AnswerResult;
  readonly timings: AskStageTimings;
}

export interface EvalQuestionResult {
  readonly id: string;
  readonly question: string;
  readonly category: EvalQuestion['category'];
  readonly expectedDocIds: readonly string[];
  readonly retrievedDocIds: readonly string[];
  readonly recallAtK: number | null;
  readonly answerStatus: AnswerResult['status'];
  readonly topScore: number;
}

export interface EvalSummary {
  readonly mode: RetrievalMode;
  readonly k: number;
  readonly answerableCount: number;
  readonly unanswerableCount: number;
  readonly meanRecallAtK: number;
  readonly unanswerableRefusalRate: number;
  readonly results: readonly EvalQuestionResult[];
}
