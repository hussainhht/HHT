import { describe, expect, it } from 'vitest';
import { classifyMutations, summarizeOps, type ObservedNodeInfo, type RawMutationRecord } from './op-log';

describe('hht-js MutationObserver op-log classifier', () => {
  const container = { id: 'list' };
  const nodeA = { id: 'li-a' };
  const nodeB = { id: 'li-b' };
  const nodeC = { id: 'li-c' };
  const nodeD = { id: 'li-d' };

  const meta = new Map<object, ObservedNodeInfo>([
    [nodeA, { domId: 1, key: 'dom', label: 'dom.js' }],
    [nodeB, { domId: 2, key: 'events', label: 'events.js' }],
    [nodeC, { domId: 3, key: 'store', label: 'store.js' }],
    [nodeD, { domId: 4, key: 'router', label: 'router.js' }],
  ]);

  const resolve = (n: object): ObservedNodeInfo | null => meta.get(n) ?? null;

  it('classifies a node removed and re-added in the same batch as moved', () => {
    const records: RawMutationRecord[] = [
      { type: 'childList', target: container, removedNodes: [nodeB], addedNodes: [] },
      { type: 'childList', target: container, removedNodes: [], addedNodes: [nodeB] },
    ];

    const ops = classifyMutations(records, container, resolve);
    expect(ops).toHaveLength(1);
    expect(ops[0]?.kind).toBe('moved');
    expect(ops[0]?.domId).toBe(2);
    expect(ops[0]?.key).toBe('events');
    expect(summarizeOps(ops)).toEqual({ moved: 1, inserted: 0, removed: 0, updated: 0, total: 1 });
  });

  it('distinguishes moved, inserted, removed, and in-place updated nodes', () => {
    const records: RawMutationRecord[] = [
      { type: 'childList', target: container, removedNodes: [nodeA], addedNodes: [nodeA, nodeD] },
      { type: 'childList', target: container, removedNodes: [nodeC], addedNodes: [] },
      { type: 'attributes', target: nodeB, removedNodes: [], addedNodes: [], attributeName: 'data-item-key' },
    ];

    const ops = classifyMutations(records, container, resolve);
    const kinds = ops.map((o) => `${o.kind}:${o.domId}`);
    expect(kinds).toEqual(['moved:1', 'removed:3', 'inserted:4', 'updated:2']);
    expect(summarizeOps(ops)).toEqual({ moved: 1, inserted: 1, removed: 1, updated: 1, total: 4 });
  });

  it('ignores non-item nodes and deduplicates repeated attribute updates', () => {
    const unknown = { id: 'text' };
    const records: RawMutationRecord[] = [
      { type: 'childList', target: container, removedNodes: [unknown], addedNodes: [unknown] },
      { type: 'characterData', target: nodeA, removedNodes: [], addedNodes: [] },
      { type: 'attributes', target: nodeA, removedNodes: [], addedNodes: [], attributeName: 'data-label' },
    ];

    const ops = classifyMutations(records, container, resolve);
    expect(ops).toHaveLength(1);
    expect(ops[0]?.kind).toBe('updated');
    expect(ops[0]?.detail).toContain('text, data-label');
  });
});
