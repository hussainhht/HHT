/**
 * EXTRACTIVE answer composer (no LLM, no text generation).
 *
 * Selects the highest-scoring supporting sentences directly from retrieved
 * chunks, deduplicates overlapping spans, orders them coherently, and attaches
 * inline `[n]` citations pointing back to real document & chunk IDs.
 * Refuses with `status: 'insufficient-context'` when top retrieval score falls
 * below the configured relevance threshold.
 *
 * Pure TypeScript — zero dependencies.
 */

import { tokenizeDetailed } from './tokenize';
import type {
  AnswerOptions,
  AnswerResult,
  Citation,
  ContextWindowEntry,
  RagIndex,
  RetrievedChunk,
} from './types';

export const DEFAULT_ANSWER_THRESHOLD = 0.19;
export const DEFAULT_MAX_SENTENCES = 3;
export const DEFAULT_MAX_CONTEXT_CHARS = 2200;

export const EXTRACTIVE_ANSWER_DISCLAIMER =
  'Extractive answer only (no LLM or generative API): selects and orders verbatim supporting sentences from the highest-ranked retrieved chunks with [n] source citations.';

interface CandidateSentence {
  readonly text: string;
  readonly chunkId: string;
  readonly docId: string;
  readonly docTitle: string;
  readonly heading: string;
  readonly chunkRank: number;
  readonly chunkScore: number;
  readonly sentenceIndex: number;
  readonly baseScore: number;
  readonly tokenSet: ReadonlySet<string>;
}

/**
 * Split a chunk body into clean declarative sentences, removing markdown
 * heading markers so headings are not emitted as standalone sentences.
 */
function extractSentences(chunkText: string): string[] {
  const lines = chunkText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !/^#{1,3}\s+/.test(line));

  const sentences: string[] = [];

  for (const line of lines) {
    // Clean bullet markers and bold markdown while keeping prose readable
    const normalized = line
      .replace(/^[-*]\s+/, '')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .trim();

    if (normalized.length === 0) {
      continue;
    }

    const parts = normalized
      .split(/(?<=[.!?])\s+(?=[A-Z0-9"'(])/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 20);

    if (parts.length > 0) {
      sentences.push(...parts);
    } else if (normalized.length >= 20) {
      sentences.push(normalized);
    }
  }

  return sentences;
}

function jaccardSimilarity(
  a: ReadonlySet<string>,
  b: ReadonlySet<string>,
): number {
  if (a.size === 0 || b.size === 0) {
    return 0;
  }
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) {
      intersection++;
    }
  }
  const union = a.size + b.size - intersection;
  return union > 0 ? intersection / union : 0;
}

function ensureSentencePunctuation(sentence: string): string {
  const trimmed = sentence.trim();
  if (/[.!?]$/.test(trimmed)) {
    return trimmed;
  }
  return `${trimmed}.`;
}

/**
 * Compose an extractive, cited answer from retrieved chunks — or refuse cleanly
 * when context falls below the relevance threshold.
 */
export function composeExtractiveAnswer(
  question: string,
  retrieved: readonly RetrievedChunk[],
  index: RagIndex,
  opts?: AnswerOptions,
): AnswerResult {
  const threshold = opts?.threshold ?? DEFAULT_ANSWER_THRESHOLD;
  const maxSentences = Math.max(1, opts?.maxSentences ?? DEFAULT_MAX_SENTENCES);
  const maxContextChars = Math.max(
    200,
    opts?.maxContextChars ?? DEFAULT_MAX_CONTEXT_CHARS,
  );

  const topChunk = retrieved[0];
  const topScore = topChunk?.score ?? 0;

  if (retrieved.length === 0 || topScore < threshold) {
    const reason =
      retrieved.length === 0
        ? 'No chunks matched the query tokens.'
        : `Top retrieval score (${topScore.toFixed(3)}) fell below threshold (${threshold.toFixed(3)}).`;

    return {
      status: 'insufficient-context',
      mode: 'extractive',
      disclaimer: EXTRACTIVE_ANSWER_DISCLAIMER,
      text: 'Insufficient context in the synthetic Meridian Works knowledge base to answer this question reliably. No retrieved passage cleared the relevance threshold.',
      citations: [],
      contextWindow: [],
      topScore,
      threshold,
      reason,
    };
  }

  const queryTokens = tokenizeDetailed(question, index.tokenizeOptions);
  const queryUnigramSet = new Set(queryTokens.unigrams);
  const queryBigramSet = new Set(queryTokens.bigrams);
  const oovIdf = Math.log(index.embeddingModel.chunkCount + 1) + 1;

  let totalQueryIdf = 0;
  for (const term of queryUnigramSet) {
    totalQueryIdf += index.embeddingModel.idf.get(term) ?? oovIdf;
  }
  totalQueryIdf = Math.max(1e-6, totalQueryIdf);

  // Build context window budget from top retrieved chunks
  const contextChunks: RetrievedChunk[] = [];
  let usedChars = 0;
  for (const item of retrieved) {
    if (
      contextChunks.length > 0 &&
      usedChars + item.chunk.charCount > maxContextChars
    ) {
      break;
    }
    contextChunks.push(item);
    usedChars += item.chunk.charCount;
  }

  // Score every sentence inside the selected context chunks
  const candidates: CandidateSentence[] = [];
  for (const item of contextChunks) {
    const sentences = extractSentences(item.chunk.text);
    for (let sIdx = 0; sIdx < sentences.length; sIdx++) {
      const sentenceText = sentences[sIdx];
      if (sentenceText === undefined) {
        continue;
      }

      const sentTokens = tokenizeDetailed(sentenceText, index.tokenizeOptions);
      const sentUnigramSet = new Set(sentTokens.unigrams);
      const sentBigramSet = new Set(sentTokens.bigrams);

      let matchedIdf = 0;
      let numericMatchBonus = 0;
      for (const term of queryUnigramSet) {
        if (sentUnigramSet.has(term)) {
          matchedIdf += index.embeddingModel.idf.get(term) ?? oovIdf;
          if (/^\d+$/.test(term)) {
            numericMatchBonus += 0.08;
          }
        }
      }

      let bigramHits = 0;
      for (const bg of queryBigramSet) {
        if (sentBigramSet.has(bg)) {
          bigramHits++;
        }
      }

      const unigramCoverage = matchedIdf / totalQueryIdf;
      const bigramBoost =
        queryBigramSet.size > 0
          ? 0.15 * (bigramHits / queryBigramSet.size)
          : 0;

      // Combine sentence lexical relevance with parent chunk retrieval strength
      const baseScore =
        0.58 * unigramCoverage +
        bigramBoost +
        Math.min(0.16, numericMatchBonus) +
        0.38 * item.score;

      candidates.push({
        text: sentenceText,
        chunkId: item.chunk.id,
        docId: item.chunk.docId,
        docTitle: item.chunk.docTitle,
        heading: item.chunk.heading,
        chunkRank: item.rank,
        chunkScore: item.score,
        sentenceIndex: sIdx,
        baseScore,
        tokenSet: sentUnigramSet,
      });
    }
  }

  if (candidates.length === 0) {
    return {
      status: 'insufficient-context',
      mode: 'extractive',
      disclaimer: EXTRACTIVE_ANSWER_DISCLAIMER,
      text: 'Insufficient extractable prose in the retrieved passages to construct a cited answer.',
      citations: [],
      contextWindow: [],
      topScore,
      threshold,
      reason: 'Retrieved chunks contained no extractable declarative sentences.',
    };
  }

  // Greedy diversity-aware selection: avoid overlapping duplicates and encourage
  // multi-document coverage when multiple high-scoring documents are retrieved.
  const selected: CandidateSentence[] = [];
  const representedDocs = new Set<string>();

  while (selected.length < maxSentences) {
    let bestCandidate: CandidateSentence | null = null;
    let bestAdjustedScore = -1;

    for (const candidate of candidates) {
      if (selected.includes(candidate)) {
        continue;
      }

      let isNearDuplicate = false;
      for (const chosen of selected) {
        if (jaccardSimilarity(candidate.tokenSet, chosen.tokenSet) > 0.62) {
          isNearDuplicate = true;
          break;
        }
      }
      if (isNearDuplicate) {
        continue;
      }

      // Bonus for covering a second relevant document retrieved near the top
      const novelDocBonus =
        !representedDocs.has(candidate.docId) &&
        candidate.chunkScore >= topScore * 0.52
          ? 0.12
          : 0;

      const adjustedScore = candidate.baseScore + novelDocBonus;
      if (adjustedScore > bestAdjustedScore) {
        bestAdjustedScore = adjustedScore;
        bestCandidate = candidate;
      }
    }

    if (bestCandidate === null) {
      break;
    }

    // Stop adding low-value trailing sentences after we already have at least one
    if (selected.length > 0 && bestAdjustedScore < topScore * 0.45) {
      break;
    }

    selected.push(bestCandidate);
    representedDocs.add(bestCandidate.docId);
  }

  // Order selected sentences by chunk rank then natural document order
  selected.sort(
    (a, b) => a.chunkRank - b.chunkRank || a.sentenceIndex - b.sentenceIndex,
  );

  // Assign sequential [1..N] citation numbers per unique cited chunk
  const chunkCitationIndex = new Map<string, number>();
  const citations: Citation[] = [];

  const citedFragments: string[] = [];
  for (const sent of selected) {
    let citeIdx = chunkCitationIndex.get(sent.chunkId);
    if (citeIdx === undefined) {
      citeIdx = citations.length + 1;
      chunkCitationIndex.set(sent.chunkId, citeIdx);
      citations.push({
        index: citeIdx,
        docId: sent.docId,
        docTitle: sent.docTitle,
        chunkId: sent.chunkId,
        heading: sent.heading,
        quote: ensureSentencePunctuation(sent.text),
        score: sent.chunkScore,
      });
    }
    citedFragments.push(`${ensureSentencePunctuation(sent.text)} [${String(citeIdx)}]`);
  }

  const contextWindow: ContextWindowEntry[] = contextChunks.map((item) => ({
    citationIndex: chunkCitationIndex.get(item.chunk.id) ?? 0,
    chunkId: item.chunk.id,
    docId: item.chunk.docId,
    docTitle: item.chunk.docTitle,
    heading: item.chunk.heading,
    text: item.chunk.text,
    score: item.score,
    charCount: item.chunk.charCount,
  }));

  return {
    status: 'answered',
    mode: 'extractive',
    disclaimer: EXTRACTIVE_ANSWER_DISCLAIMER,
    text: citedFragments.join(' '),
    citations,
    contextWindow,
    topScore,
    threshold,
  };
}
