import { describe, expect, it } from 'vitest';
import {
  MERIDIAN_CORPUS,
  MERIDIAN_CORPUS_METADATA,
  MERIDIAN_EVAL_QUESTIONS,
} from '../../data/guidely/corpus';
import {
  ask,
  buildBM25Index,
  buildIndex,
  chunkDocument,
  cosine,
  embedTokens,
  evaluateRetrieval,
  fitEmbeddingModel,
  fitPCA2D,
  lightStem,
  projectVector2D,
  retrieve,
  scoreBM25,
  searchBM25,
  tokenize,
  tokenizeDetailed,
  type CorpusDocument,
} from './index';

describe('Synthetic Meridian Works corpus', () => {
  it('contains 18-24 well-formed documents of 120-350 words each', () => {
    expect(MERIDIAN_CORPUS.length).toBeGreaterThanOrEqual(18);
    expect(MERIDIAN_CORPUS.length).toBeLessThanOrEqual(24);
    expect(MERIDIAN_CORPUS_METADATA.isFictional).toBe(true);

    const ids = new Set<string>();
    const types = new Set<string>();

    for (const doc of MERIDIAN_CORPUS) {
      expect(ids.has(doc.id)).toBe(false);
      ids.add(doc.id);
      types.add(doc.type);

      expect(doc.updated).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(doc.body).toContain('## ');

      const wordCount = doc.body.trim().split(/\s+/).length;
      expect(wordCount, `${doc.id} word count`).toBeGreaterThanOrEqual(120);
      expect(wordCount, `${doc.id} word count`).toBeLessThanOrEqual(350);
    }

    expect(types.has('policy')).toBe(true);
    expect(types.has('guide')).toBe(true);
    expect(types.has('product')).toBe(true);
    expect(types.has('project')).toBe(true);
    expect(types.has('ticket')).toBe(true);
    expect(types.has('faq')).toBe(true);
  });

  it('defines 12 evaluation questions (10 answerable + 2 unanswerable) referencing real docs', () => {
    expect(MERIDIAN_EVAL_QUESTIONS).toHaveLength(12);
    const docIds = new Set(MERIDIAN_CORPUS.map((d) => d.id));

    const answerable = MERIDIAN_EVAL_QUESTIONS.filter(
      (q) => q.expectedDocIds.length > 0,
    );
    const unanswerable = MERIDIAN_EVAL_QUESTIONS.filter(
      (q) => q.expectedDocIds.length === 0,
    );
    const multiDoc = answerable.filter((q) => q.expectedDocIds.length >= 2);

    expect(answerable).toHaveLength(10);
    expect(unanswerable).toHaveLength(2);
    expect(multiDoc.length).toBeGreaterThanOrEqual(3);

    for (const q of answerable) {
      for (const expectedId of q.expectedDocIds) {
        expect(docIds.has(expectedId), `${q.id} -> ${expectedId}`).toBe(true);
      }
    }
  });
});

describe('Chunker invariants', () => {
  it('produces exact source spans, full coverage, and stable deterministic chunk IDs', () => {
    for (const doc of MERIDIAN_CORPUS) {
      const chunksA = chunkDocument(doc, { targetChars: 360, overlapChars: 80 });
      const chunksB = chunkDocument(doc, { targetChars: 360, overlapChars: 80 });

      expect(chunksA.length).toBeGreaterThan(0);
      expect(chunksA.map((c) => c.id)).toEqual(chunksB.map((c) => c.id));

      // Verify exact span slicing and unique stable IDs
      const seenIds = new Set<string>();
      const covered = new Uint8Array(doc.body.length);

      for (let i = 0; i < chunksA.length; i++) {
        const chunk = chunksA[i]!;
        expect(seenIds.has(chunk.id)).toBe(false);
        seenIds.add(chunk.id);
        expect(chunk.id).toBe(`${doc.id}::c${String(i).padStart(2, '0')}`);

        expect(chunk.span.start).toBeGreaterThanOrEqual(0);
        expect(chunk.span.end).toBeLessThanOrEqual(doc.body.length);
        expect(chunk.span.start).toBeLessThan(chunk.span.end);
        expect(doc.body.slice(chunk.span.start, chunk.span.end)).toBe(
          chunk.text,
        );

        for (let pos = chunk.span.start; pos < chunk.span.end; pos++) {
          covered[pos] = 1;
        }
      }

      // Every non-whitespace character in doc.body is covered by at least one chunk
      for (let pos = 0; pos < doc.body.length; pos++) {
        if (!/\s/.test(doc.body.charAt(pos))) {
          expect(covered[pos], `uncovered char at ${pos} in ${doc.id}`).toBe(1);
        }
      }
    }
  });

  it('applies character overlap when a long section splits into multiple chunks', () => {
    const longDoc: CorpusDocument = {
      id: 'test-overlap',
      title: 'Overlap Test Document',
      department: 'Engineering',
      type: 'guide',
      updated: '2026-02-01',
      body: [
        '## Long Section',
        'Sentence one explains the primary ingestion collector pipeline with deterministic batching across regional queues.',
        '',
        'Sentence two describes the ClickHouse cold-storage rollup worker that writes Parquet archives to object storage nightly.',
        '',
        'Sentence three details the Redis query cache invalidation strategy whenever high-cardinality tags exceed tenant quotas.',
        '',
        'Sentence four outlines the PromQL translation layer and query timeout budgets enforced at the gateway edge.',
      ].join('\n'),
    };

    const chunks = chunkDocument(longDoc, {
      targetChars: 240,
      maxChars: 340,
      overlapChars: 110,
    });

    expect(chunks.length).toBeGreaterThanOrEqual(2);
    let overlapCount = 0;
    for (let i = 1; i < chunks.length; i++) {
      const prev = chunks[i - 1]!;
      const curr = chunks[i]!;
      expect(curr.span.start).toBeGreaterThan(prev.span.start);
      if (curr.span.start < prev.span.end) {
        overlapCount++;
      }
    }
    expect(overlapCount).toBeGreaterThan(0);
  });
});

describe('Tokenizer', () => {
  it('lowercases, strips punctuation, removes stopwords, stems lightly, and toggles bigrams', () => {
    expect(lightStem('policies')).toBe('policy');
    expect(lightStem('retries')).toBe('retry');
    expect(lightStem('webhooks')).toBe('webhook');
    expect(lightStem('approved')).toBe('approve');
    expect(lightStem('sso')).toBe('sso');
    expect(lightStem('mfa')).toBe('mfa');

    const withBigrams = tokenizeDetailed(
      "Meridian's Webhook Signatures & Retries (HMAC-SHA256)!",
      { bigrams: true },
    );
    expect(withBigrams.unigrams).toContain('meridian');
    expect(withBigrams.unigrams).toContain('webhook');
    expect(withBigrams.unigrams).toContain('signature');
    expect(withBigrams.unigrams).toContain('retry');
    expect(withBigrams.unigrams).toContain('hmac');
    expect(withBigrams.unigrams).toContain('sha256');
    expect(withBigrams.bigrams).toContain('webhook_signature');
    expect(withBigrams.features.length).toBe(
      withBigrams.unigrams.length + withBigrams.bigrams.length,
    );

    const noBigrams = tokenize('The quick retries for the webhook policies', {
      bigrams: false,
    });
    expect(noBigrams).not.toContain('the');
    expect(noBigrams).not.toContain('for');
    expect(noBigrams.some((t) => t.includes('_'))).toBe(false);
  });
});

describe('Hashed TF-IDF embeddings & cosine similarity', () => {
  it('is deterministic, L2-normalised, bounded, and explicitly marks itself as a lexical stand-in', () => {
    const t1 = tokenizeDetailed('PulseGrid telemetry metrics and ClickHouse shards');
    const t2 = tokenizeDetailed('LedgerFlow double-entry invoice reconciliation');
    const t3 = tokenizeDetailed('PulseGrid telemetry alerts and dashboards');

    const model = fitEmbeddingModel([t1, t2, t3], { dims: 256 });
    expect(model.dims).toBe(256);
    expect(model.method).toBe('hashed-tfidf-lexical-standin');
    expect(model.note.toLowerCase()).toContain('stand-in');

    const e1a = embedTokens(t1, model);
    const e1b = embedTokens(t1, model);
    const e2 = embedTokens(t2, model);
    const e3 = embedTokens(t3, model);

    // Determinism
    expect(Array.from(e1a.vector)).toEqual(Array.from(e1b.vector));

    // L2 unit norm
    const norm = Math.sqrt(
      e1a.vector.reduce((sum, v) => sum + v * v, 0),
    );
    expect(norm).toBeCloseTo(1, 5);
    expect(e1a.norm).toBe(1);

    // Cosine bounds & semantic/lexical ordering
    const selfSim = cosine(e1a.vector, e1b.vector);
    const relatedSim = cosine(e1a.vector, e3.vector);
    const unrelatedSim = cosine(e1a.vector, e2.vector);

    expect(selfSim).toBeCloseTo(1, 5);
    expect(relatedSim).toBeGreaterThanOrEqual(-1);
    expect(relatedSim).toBeLessThanOrEqual(1);
    expect(unrelatedSim).toBeGreaterThanOrEqual(-1);
    expect(unrelatedSim).toBeLessThanOrEqual(1);
    expect(relatedSim).toBeGreaterThan(unrelatedSim);

    // Zero vector returns 0; dimension mismatch throws
    expect(cosine(new Float32Array(256), e1a.vector)).toBe(0);
    expect(() => cosine(new Float32Array(128), e1a.vector)).toThrow();
  });
});

describe('BM25 scoring', () => {
  it('ranks relevant chunks above irrelevant chunks and attributes per-term scores', () => {
    const corpus = [
      tokenizeDetailed('YubiKey hardware FIDO2 MFA required for Okta production access'),
      tokenizeDetailed('Paid vacation carryover policy allows five unused days'),
      tokenizeDetailed('Okta SAML login loop for contractors missing role claim'),
    ];
    const bm25 = buildBM25Index(corpus);

    const query = tokenizeDetailed('YubiKey MFA production access').unigrams;
    const ranked = searchBM25(query, bm25);

    expect(ranked[0]?.chunkIndex).toBe(0);
    expect(ranked[0]!.result.score).toBeGreaterThan(ranked[1]!.result.score);
    expect(ranked[1]!.result.score).toBe(0);

    const detail = scoreBM25(query, bm25, 0);
    expect(detail.termScores.get('yubikey')).toBeGreaterThan(0);
    expect(detail.termScores.get('mfa')).toBeGreaterThan(0);
  });
});

describe('2D PCA projection', () => {
  it('is deterministic, orthogonal, and orders variance descending (PC1 >= PC2)', () => {
    // Construct synthetic 6D vectors with dominant variance along axis 0,
    // secondary variance along axis 1, and small noise along axis 2.
    const samples: Float32Array[] = [
      new Float32Array([4, 1, 0.1, 0, 0, 0]),
      new Float32Array([3, -1, -0.1, 0, 0, 0]),
      new Float32Array([2, 1.2, 0.2, 0, 0, 0]),
      new Float32Array([-2, -1.2, -0.2, 0, 0, 0]),
      new Float32Array([-3, 1, 0.1, 0, 0, 0]),
      new Float32Array([-4, -1, -0.1, 0, 0, 0]),
    ];

    const modelA = fitPCA2D(samples, { seed: 42, iterations: 80 });
    const modelB = fitPCA2D(samples, { seed: 42, iterations: 80 });

    expect(Array.from(modelA.components[0])).toEqual(
      Array.from(modelB.components[0]),
    );
    expect(Array.from(modelA.components[1])).toEqual(
      Array.from(modelB.components[1]),
    );
    expect(modelA.eigenvalues[0]).toBeGreaterThan(modelA.eigenvalues[1]);
    expect(modelA.explainedVarianceRatio[0]).toBeGreaterThan(
      modelA.explainedVarianceRatio[1],
    );
    expect(
      modelA.explainedVarianceRatio[0] + modelA.explainedVarianceRatio[1],
    ).toBeLessThanOrEqual(1.0001);

    // Orthogonality check
    let dot = 0;
    for (let i = 0; i < 6; i++) {
      dot += modelA.components[0][i]! * modelA.components[1][i]!;
    }
    expect(Math.abs(dot)).toBeLessThan(1e-6);

    const ptA = projectVector2D(samples[0]!, modelA);
    const ptB = projectVector2D(samples[0]!, modelB);
    expect(ptA).toEqual(ptB);

    // Degenerate single-vector case should not emit NaN
    const single = fitPCA2D([new Float32Array([1, 2, 3])]);
    const singlePt = projectVector2D(new Float32Array([1, 2, 3]), single);
    expect(Number.isFinite(singlePt.x)).toBe(true);
    expect(Number.isFinite(singlePt.y)).toBe(true);
  });
});

describe('End-to-end RAG pipeline quality, citations, refusal, and performance', () => {
  const index = buildIndex(MERIDIAN_CORPUS);

  // Wall-clock budgets are flaky under parallel load (other workers, CI). The strict 150 ms budget
  // runs with PERF=1; the default run only guards against pathological regressions.
  it('builds the corpus index within budget in Node with complete stats', () => {
    const measured = buildIndex(MERIDIAN_CORPUS);
    console.info(
      `[buildIndex] total=${measured.timings.totalMs}ms (chunk=${measured.timings.chunkMs}ms tok=${measured.timings.tokenizeMs}ms embed=${measured.timings.embedMs}ms bm25=${measured.timings.bm25Ms}ms pca=${measured.timings.pcaMs}ms) | docs=${measured.stats.documentCount} chunks=${measured.stats.chunkCount} vocab=${measured.stats.vocabularySize} dims=${measured.stats.embeddingDims} pcaVar=[${measured.stats.pcaExplainedVarianceRatio[0].toFixed(3)},${measured.stats.pcaExplainedVarianceRatio[1].toFixed(3)}]`,
    );
    expect(measured.timings.totalMs).toBeLessThan(process.env['PERF'] === '1' ? 150 : 2000);
    expect(measured.stats.documentCount).toBe(MERIDIAN_CORPUS.length);
    expect(measured.stats.chunkCount).toBeGreaterThan(MERIDIAN_CORPUS.length);
    expect(measured.stats.vocabularySize).toBeGreaterThan(200);
    expect(measured.stats.embeddingDims).toBe(256);
    expect(measured.chunkPoints2D).toHaveLength(measured.chunks.length);
  });

  it('achieves recall@4 >= 0.8 on the 10 answerable eval questions across all modes', () => {
    const modes = ['vector', 'bm25', 'hybrid'] as const;
    for (const mode of modes) {
      const r1 = evaluateRetrieval(index, MERIDIAN_EVAL_QUESTIONS, { mode, k: 1 });
      const r2 = evaluateRetrieval(index, MERIDIAN_EVAL_QUESTIONS, { mode, k: 2 });
      const r4 = evaluateRetrieval(index, MERIDIAN_EVAL_QUESTIONS, { mode, k: 4 });
      const ansScores = r4.results
        .filter((r) => r.category !== 'unanswerable')
        .map((r) => `${r.id}:${r.topScore.toFixed(3)}(${String(r.recallAtK)})`)
        .join(' ');
      const unansScores = r4.results
        .filter((r) => r.category === 'unanswerable')
        .map((r) => `${r.id}:${r.topScore.toFixed(3)}`)
        .join(' ');
      console.info(
        `[eval ${mode}] R@1=${r1.meanRecallAtK.toFixed(3)} R@2=${r2.meanRecallAtK.toFixed(3)} R@4=${r4.meanRecallAtK.toFixed(3)} | ans=[${ansScores}] | unans=[${unansScores}]`,
      );
      expect(r4.answerableCount).toBe(10);
      expect(r4.meanRecallAtK).toBeGreaterThanOrEqual(0.8);
    }
  });

  it('refuses unanswerable questions with status insufficient-context', () => {
    const unanswerables = MERIDIAN_EVAL_QUESTIONS.filter(
      (q) => q.expectedDocIds.length === 0,
    );
    expect(unanswerables).toHaveLength(2);

    for (const q of unanswerables) {
      for (const mode of ['vector', 'bm25', 'hybrid'] as const) {
        const result = ask(index, q.question, { mode, k: 4 });
        expect(
          result.answer.status,
          `${q.id} (${mode}) topScore=${result.answer.topScore.toFixed(3)}`,
        ).toBe('insufficient-context');
        expect(result.answer.citations).toHaveLength(0);
        expect(result.answer.mode).toBe('extractive');
      }
    }
  });

  it('returns valid extractive citations mapping to real chunks and exposes every intermediate stage', () => {
    const answerable = MERIDIAN_EVAL_QUESTIONS.filter(
      (q) => q.expectedDocIds.length > 0,
    );

    for (const q of answerable) {
      const res = ask(index, q.question, { mode: 'hybrid', k: 4 });

      expect(res.queryTokens.unigrams.length).toBeGreaterThan(0);
      expect(res.queryVector.dims).toBe(256);
      expect(res.queryVector.topDims.length).toBeGreaterThan(0);
      expect(Number.isFinite(res.queryVector.point2D.x)).toBe(true);
      expect(Number.isFinite(res.queryVector.point2D.y)).toBe(true);
      expect(res.candidates.length).toBeGreaterThanOrEqual(res.retrieved.length);
      expect(res.retrieved.length).toBeGreaterThan(0);
      expect(res.retrieved[0]!.termContributions.length).toBeGreaterThan(0);

      expect(res.answer.status, `${q.id} should be answered`).toBe('answered');
      expect(res.answer.mode).toBe('extractive');
      expect(res.answer.disclaimer.toLowerCase()).toContain('extractive');
      expect(res.answer.citations.length).toBeGreaterThan(0);
      expect(res.contextWindow.length).toBeGreaterThan(0);

      for (const citation of res.answer.citations) {
        const realChunk = index.chunkMap.get(citation.chunkId);
        const realDoc = index.docMap.get(citation.docId);
        expect(realChunk, `missing chunk ${citation.chunkId}`).toBeDefined();
        expect(realDoc, `missing doc ${citation.docId}`).toBeDefined();
        expect(realChunk?.docId).toBe(citation.docId);
        expect(res.answer.text).toContain(`[${String(citation.index)}]`);
      }
    }
  });

  it('supports standalone retrieve() with minScore filtering', () => {
    const hits = retrieve('Project Horizon RPO RTO failover', index, {
      k: 4,
      mode: 'hybrid',
      minScore: 0.2,
    });
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]?.chunk.docId).toBe('proj-horizon');
    for (const hit of hits) {
      expect(hit.score).toBeGreaterThanOrEqual(0.2);
    }

    const strictHits = retrieve('Project Horizon RPO RTO failover', index, {
      k: 4,
      mode: 'hybrid',
      minScore: 0.99,
    });
    expect(strictHits).toHaveLength(0);
  });
});
