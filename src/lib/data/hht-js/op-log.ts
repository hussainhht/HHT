/**
 * Pure MutationObserver operation classifier for the HHT.js Framework Lab.
 * Converts raw DOM MutationRecords observed on the live HHT.js list container
 * into typed reconciliation operations: moved / inserted / removed / updated.
 */

export type DomOpKind = 'moved' | 'inserted' | 'removed' | 'updated';

export interface ObservedNodeInfo {
  readonly domId: number;
  readonly key: string | null;
  readonly label: string;
}

export interface RawMutationRecord {
  readonly type: 'childList' | 'attributes' | 'characterData';
  readonly target: object;
  readonly addedNodes: readonly object[];
  readonly removedNodes: readonly object[];
  readonly attributeName?: string | null;
}

export interface ClassifiedOp {
  readonly kind: DomOpKind;
  readonly domId: number;
  readonly key: string | null;
  readonly label: string;
  readonly detail: string;
}

export interface OpSummary {
  readonly moved: number;
  readonly inserted: number;
  readonly removed: number;
  readonly updated: number;
  readonly total: number;
}

export type ResolveNodeInfo = (node: object) => ObservedNodeInfo | null;

/**
 * Classifies a batch of MutationRecords from a single patch into deduplicated DOM operations.
 *
 * A node appearing in both `removedNodes` and `addedNodes` within the same container batch
 * was repositioned via `Element.moveBefore` or `Node.insertBefore` -> `moved`.
 * Nodes only in `addedNodes` are `inserted`; nodes only in `removedNodes` are `removed`.
 * Attribute or text mutations on existing items (common in unkeyed patching) are `updated`.
 */
export function classifyMutations(
  records: readonly RawMutationRecord[],
  container: object,
  resolveItemNode: ResolveNodeInfo,
): readonly ClassifiedOp[] {
  const added = new Map<object, ObservedNodeInfo>();
  const removed = new Map<object, ObservedNodeInfo>();
  const updated = new Map<object, { info: ObservedNodeInfo; fields: Set<string> }>();

  for (const rec of records) {
    if (rec.type === 'childList' && rec.target === container) {
      for (const node of rec.removedNodes) {
        const info = resolveItemNode(node);
        if (info) removed.set(node, info);
      }
      for (const node of rec.addedNodes) {
        const info = resolveItemNode(node);
        if (info) added.set(node, info);
      }
    } else if (rec.type === 'attributes' || rec.type === 'characterData') {
      const info = resolveItemNode(rec.target);
      if (info) {
        const existing = updated.get(rec.target) ?? { info, fields: new Set<string>() };
        existing.fields.add(rec.type === 'characterData' ? 'text' : rec.attributeName ?? 'attr');
        updated.set(rec.target, existing);
      }
    }
  }

  const ops: ClassifiedOp[] = [];

  for (const [node, info] of removed) {
    if (added.has(node)) {
      const latest = added.get(node) ?? info;
      ops.push({
        kind: 'moved',
        domId: latest.domId,
        key: latest.key,
        label: latest.label,
        detail: `Reused DOM #${latest.domId} moved in place`,
      });
    } else {
      ops.push({
        kind: 'removed',
        domId: info.domId,
        key: info.key,
        label: info.label,
        detail: `Detached DOM #${info.domId} from container`,
      });
    }
  }

  for (const [node, info] of added) {
    if (removed.has(node)) continue;
    ops.push({
      kind: 'inserted',
      domId: info.domId,
      key: info.key,
      label: info.label,
      detail: `Mounted new DOM #${info.domId}`,
    });
  }

  for (const [node, entry] of updated) {
    if (added.has(node) || removed.has(node)) continue;
    const fields = [...entry.fields].join(', ');
    ops.push({
      kind: 'updated',
      domId: entry.info.domId,
      key: entry.info.key,
      label: entry.info.label,
      detail: `Patched DOM #${entry.info.domId} (${fields})`,
    });
  }

  return ops;
}

export function summarizeOps(ops: readonly ClassifiedOp[]): OpSummary {
  let moved = 0;
  let inserted = 0;
  let removed = 0;
  let updated = 0;

  for (const op of ops) {
    if (op.kind === 'moved') moved += 1;
    else if (op.kind === 'inserted') inserted += 1;
    else if (op.kind === 'removed') removed += 1;
    else updated += 1;
  }

  return {
    moved,
    inserted,
    removed,
    updated,
    total: moved + inserted + removed + updated,
  };
}
