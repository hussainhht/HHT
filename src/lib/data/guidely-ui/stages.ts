/**
 * Small, dependency-free formatting + stage helpers for the explorer UI.
 */
import type { AskResult, RagIndex, RetrievedChunk } from '@/lib/algorithms/rag';

export const STAGES = [
  { id: 'documents', label: 'Documents', panel: 'gx-corpus' },
  { id: 'chunks', label: 'Chunks', panel: 'gx-corpus' },
  { id: 'embeddings', label: 'Embeddings', panel: 'gx-map' },
  { id: 'retrieval', label: 'Retrieval', panel: 'gx-ranked' },
  { id: 'context', label: 'Context', panel: 'gx-context' },
  { id: 'answer', label: 'Answer', panel: 'gx-answer' },
] as const;

export type StageId = (typeof STAGES)[number]['id'];

export function formatScore(value: number): string {
  return Number.isFinite(value) ? value.toFixed(3) : '0.000';
}

export function formatMs(value: number): string {
  if (!Number.isFinite(value)) return '0 ms';
  return value < 10 ? `${value.toFixed(1)} ms` : `${Math.round(value)} ms`;
}

export function pluralise(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
}

/** Top contributing terms of a retrieved chunk, strongest first. */
export function topTerms(item: RetrievedChunk, limit = 4): string[] {
  return [...item.termContributions]
    .sort((a, b) => b.score - a.score || a.term.localeCompare(b.term))
    .slice(0, limit)
    .map((t) => t.term.replace(/_/g, ' '));
}

export function chunkPreview(text: string, max = 96): string {
  const flat = text
    .replace(/^#{1,3}\s+.*$/gm, ' ')
    .replace(/[*`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return flat.length <= max ? flat : `${flat.slice(0, max - 1).trimEnd()}…`;
}

export interface StageSummary {
  readonly headline: string;
  readonly detail: string;
}

/** One live caption per pipeline stage. */
export function stageSummaries(index: RagIndex, result: AskResult | null): Record<StageId, StageSummary> {
  const s = index.stats;
  const refused = result?.answer.status === 'insufficient-context';
  const top = result?.retrieved[0];
  const qTokens = result ? result.queryTokens.unigrams.length : 0;
  return {
    documents: { headline: pluralise(s.documentCount, 'document'), detail: 'fictional Meridian Works KB' },
    chunks: {
      headline: pluralise(s.chunkCount, 'chunk'),
      detail: `about ${s.avgChunkChars} characters each`,
    },
    embeddings: {
      headline: `${s.embeddingDims} dimensions`,
      detail: result ? `${pluralise(qTokens, 'query term')} hashed` : `${s.vocabularySize.toLocaleString('en-US')} features`,
    },
    retrieval: {
      headline: result ? `${pluralise(result.retrieved.length, 'hit')} kept` : 'waiting for a question',
      detail: top ? `top score ${formatScore(top.score)}` : result ? 'nothing above the floor' : 'no query yet',
    },
    context: {
      headline: result ? pluralise(result.contextWindow.length, 'passage') : '0 passages',
      detail: result
        ? `${result.contextWindow.reduce((n, c) => n + c.charCount, 0).toLocaleString('en-US')} characters`
        : 'no query yet',
    },
    answer: {
      headline: !result ? 'waiting for a question' : refused ? 'declined' : pluralise(result.answer.citations.length, 'citation'),
      detail: !result
        ? 'no query yet'
        : refused
          ? `${formatScore(result.answer.topScore)} < ${formatScore(result.answer.threshold)}`
          : 'extractive, no LLM',
    },
  };
}
