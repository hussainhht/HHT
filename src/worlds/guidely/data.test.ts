import { describe, expect, it } from 'vitest';
import {
  AI_MODELS,
  ALGORITHMS,
  ARCH_NODES,
  AUDIT_TARGETS,
  CHALLENGES,
  CORPUS_CLASSIFICATIONS,
  DEPARTMENTS,
  ENTERPRISE_RETRIEVAL_BENCHMARKS,
  EVAL_QUESTION_CATEGORIES,
  HERO_STATS,
  PIPELINE_STAGES,
  SYNTHETIC_PRODUCTS,
  TECH_STACK,
} from './data';

describe('Guidely case study verified data invariants', () => {
  it('matches the synthetic enterprise dataset headcount, classifications, and question sums', () => {
    expect(DEPARTMENTS).toHaveLength(16);
    expect(DEPARTMENTS.reduce((sum, d) => sum + d.headcount, 0)).toBe(120);

    expect(SYNTHETIC_PRODUCTS).toHaveLength(8);
    expect(CORPUS_CLASSIFICATIONS.reduce((sum, c) => sum + c.count, 0)).toBe(386);
    expect(EVAL_QUESTION_CATEGORIES.reduce((sum, c) => sum + c.count, 0)).toBe(200);
  });

  it('has complete architecture links, pipeline phases, models, benchmarks, and stack', () => {
    const nodeIds = new Set(ARCH_NODES.map((n) => n.id));
    for (const node of ARCH_NODES) {
      for (const target of node.connectsTo) {
        expect(nodeIds.has(target), `Unknown arch target ${target}`).toBe(true);
      }
    }

    expect(PIPELINE_STAGES.filter((s) => s.phase === 'indexing')).toHaveLength(7);
    expect(PIPELINE_STAGES.filter((s) => s.phase === 'retrieval')).toHaveLength(6);
    expect(HERO_STATS).toHaveLength(4);
    expect(ALGORITHMS.length).toBeGreaterThanOrEqual(6);
    expect(AI_MODELS).toHaveLength(6);
    expect(ENTERPRISE_RETRIEVAL_BENCHMARKS).toHaveLength(7);
    expect(AUDIT_TARGETS.some((t) => t.status === 'met')).toBe(true);
    expect(AUDIT_TARGETS.some((t) => t.status === 'missed')).toBe(true);
    expect(AUDIT_TARGETS.some((t) => t.status === 'unverified')).toBe(true);
    expect(CHALLENGES.length).toBeGreaterThanOrEqual(6);
    expect(TECH_STACK).toHaveLength(6);
  });

  it('contains no phone numbers or email addresses in serialized data', () => {
    const blob = JSON.stringify({
      HERO_STATS,
      DEPARTMENTS,
      EVAL_QUESTION_CATEGORIES,
      SYNTHETIC_PRODUCTS,
      ARCH_NODES,
      PIPELINE_STAGES,
      ALGORITHMS,
      AI_MODELS,
      ENTERPRISE_RETRIEVAL_BENCHMARKS,
      AUDIT_TARGETS,
      CHALLENGES,
      TECH_STACK,
    });
    expect(blob).not.toMatch(/\+973\s?\d/);
    expect(blob).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
  });
});
