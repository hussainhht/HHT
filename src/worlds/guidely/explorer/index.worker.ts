/**
 * Builds the RAG index off the main thread so typing and dragging the chunk-size slider stay
 * responsive. The index is plain data (Maps and typed arrays), so it survives structured clone.
 */
import { buildIndex } from '../../../lib/algorithms/rag';
import { MERIDIAN_CORPUS } from '../../../lib/data/guidely/corpus';
import type { BuildReply, BuildRequest } from './useRagIndex';

self.addEventListener('message', (event: MessageEvent<BuildRequest>) => {
  const { id, targetChars } = event.data;
  const reply: BuildReply = { id, index: buildIndex(MERIDIAN_CORPUS, { chunk: { targetChars } }) };
  self.postMessage(reply);
});
