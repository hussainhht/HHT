/**
 * Live Framework Lab running the vendored HHT.js source (commit fa2bcf3) unchanged.
 * Uses createElement(), render(), and state() directly, and instruments the rendered
 * <ul> with a MutationObserver whose records are classified by op-log.ts.
 */
import { createElement, render, state, unmount } from './vendor/index.js';
import { HJ_INITIAL_ITEMS, type LabItemSeed } from '@/lib/data/hht-js/fixtures';
import {
  classifyMutations,
  summarizeOps,
  type ClassifiedOp,
  type ObservedNodeInfo,
  type RawMutationRecord,
} from '@/lib/data/hht-js/op-log';

interface LabState {
  readonly items: readonly LabItemSeed[];
  readonly keyed: boolean;
  readonly lastAction: string;
  readonly nextSeq: number;
}

const EXTRA_MODULES = ['dom.js', 'events.js', 'store.js', 'router.js', 'index.js'] as const;

function makeInitialItems(): readonly LabItemSeed[] {
  return HJ_INITIAL_ITEMS.map((item) => ({ ...item }));
}

function rotateOrShuffle(items: readonly LabItemSeed[], stepSeed: number): readonly LabItemSeed[] {
  if (items.length <= 1) return items;
  if (items.length === 2) return [items[1]!, items[0]!];

  const copy = [...items];
  // Deterministic non-identity permutation that always moves every item when possible
  const shift = 1 + (stepSeed % (copy.length - 1));
  const rotated = [...copy.slice(shift), ...copy.slice(0, shift)];
  if (rotated.length >= 3) {
    const tmp = rotated[0]!;
    rotated[0] = rotated[1]!;
    rotated[1] = tmp;
  }
  return rotated;
}

export function mountFrameworkLab(root: HTMLElement): () => void {
  const listHost = root.querySelector<HTMLElement>('[data-hj-list-host]');
  const modeBadge = root.querySelector<HTMLElement>('[data-hj-mode-badge]');
  const keyedToggleBtn = root.querySelector<HTMLButtonElement>('[data-hj-keyed-toggle]');
  const shuffleBtn = root.querySelector<HTMLButtonElement>('[data-hj-shuffle]');
  const reverseBtn = root.querySelector<HTMLButtonElement>('[data-hj-reverse]');
  const addBtn = root.querySelector<HTMLButtonElement>('[data-hj-add]');
  const removeLastBtn = root.querySelector<HTMLButtonElement>('[data-hj-remove-last]');
  const focusDemoBtn = root.querySelector<HTMLButtonElement>('[data-hj-focus-demo]');
  const focusBanner = root.querySelector<HTMLElement>('[data-hj-focus-banner]');
  const opLogList = root.querySelector<HTMLElement>('[data-hj-op-log]');
  const liveEl = root.querySelector<HTMLElement>('[data-hj-live]');
  const statEls = {
    moved: root.querySelector<HTMLElement>('[data-hj-stat="moved"]'),
    inserted: root.querySelector<HTMLElement>('[data-hj-stat="inserted"]'),
    removed: root.querySelector<HTMLElement>('[data-hj-stat="removed"]'),
    updated: root.querySelector<HTMLElement>('[data-hj-stat="updated"]'),
    renders: root.querySelector<HTMLElement>('[data-hj-stat="renders"]'),
  };

  if (!listHost) return () => {};

  const domIds = new WeakMap<Node, number>();
  let nextDomId = 1;
  let renderCount = 0;
  let shuffleCount = 0;
  let observedUl: HTMLUListElement | null = null;
  let observer: MutationObserver | null = null;
  const recentLogs: ClassifiedOp[] = [];
  const totals = { moved: 0, inserted: 0, removed: 0, updated: 0 };

  const getOrAssignDomId = (node: Node): number => {
    const existing = domIds.get(node);
    if (existing !== undefined) return existing;
    const assigned = nextDomId++;
    domIds.set(node, assigned);
    return assigned;
  };

  const resolveLiFromNode = (node: object): ObservedNodeInfo | null => {
    if (!(node instanceof Node)) return null;
    const li =
      node instanceof HTMLLIElement
        ? node
        : node instanceof Element
          ? node.closest('li.hj-row')
          : node.parentElement?.closest('li.hj-row') ?? null;
    if (!li) return null;
    const key = li.getAttribute('data-item-key');
    const input = li.querySelector<HTMLInputElement>('input.hj-row__input');
    const label = input?.value ?? key ?? 'item';
    return {
      domId: getOrAssignDomId(li),
      key,
      label,
    };
  };

  const labStore = state<LabState>({
    items: makeInitialItems(),
    keyed: true,
    lastAction: 'Initial HHT.js mount',
    nextSeq: HJ_INITIAL_ITEMS.length + 1,
  });

  const syncDomBadgesAndHighlights = (ops: readonly ClassifiedOp[]): void => {
    if (!observedUl) return;
    const opByDomId = new Map<number, ClassifiedOp>();
    for (const op of ops) opByDomId.set(op.domId, op);

    for (const li of observedUl.querySelectorAll<HTMLLIElement>('li.hj-row')) {
      const domId = getOrAssignDomId(li);
      const badge = li.querySelector<HTMLElement>('[data-hj-dom-badge]');
      if (badge) badge.setAttribute('data-dom-label', `DOM #${domId}`);

      const op = opByDomId.get(domId);
      li.classList.toggle('is-moved', op?.kind === 'moved');
      li.classList.toggle('is-inserted', op?.kind === 'inserted');
      li.classList.toggle('is-updated', op?.kind === 'updated');
    }
    // Discard mutations caused by updating our visual DOM # badge / highlight classes
    observer?.takeRecords();
  };

  const updateOpLogUi = (ops: readonly ClassifiedOp[], action: string): void => {
    const batch = summarizeOps(ops);
    totals.moved += batch.moved;
    totals.inserted += batch.inserted;
    totals.removed += batch.removed;
    totals.updated += batch.updated;

    if (statEls.moved) statEls.moved.textContent = String(totals.moved);
    if (statEls.inserted) statEls.inserted.textContent = String(totals.inserted);
    if (statEls.removed) statEls.removed.textContent = String(totals.removed);
    if (statEls.updated) statEls.updated.textContent = String(totals.updated);
    if (statEls.renders) statEls.renders.textContent = String(renderCount);

    if (ops.length > 0) {
      for (let i = ops.length - 1; i >= 0; i--) {
        recentLogs.unshift(ops[i]!);
      }
      if (recentLogs.length > 18) recentLogs.length = 18;
    }

    if (opLogList) {
      opLogList.replaceChildren();
      if (recentLogs.length === 0) {
        const empty = document.createElement('li');
        empty.className = 'hj-op-entry';
        empty.textContent = 'Trigger Shuffle, Reverse, Add, or Remove to observe DOM ops.';
        opLogList.appendChild(empty);
      } else {
        for (const entry of recentLogs) {
          const li = document.createElement('li');
          li.className = 'hj-op-entry';
          const kindSpan = document.createElement('span');
          kindSpan.className = `hj-op-kind hj-op-kind--${entry.kind}`;
          kindSpan.textContent = entry.kind;
          const textSpan = document.createElement('span');
          textSpan.textContent = `${entry.label} (${entry.key ?? 'unkeyed'}) — ${entry.detail}`;
          li.append(kindSpan, textSpan);
          opLogList.appendChild(li);
        }
      }
    }

    if (liveEl) {
      liveEl.textContent = `${action}: ${batch.moved} moved, ${batch.inserted} inserted, ${batch.removed} removed, ${batch.updated} updated.`;
    }
  };

  const moveItemBy = (index: number, delta: -1 | 1): void => {
    const nextIdx = index + delta;
    labStore.set((prev) => {
      if (nextIdx < 0 || nextIdx >= prev.items.length) return prev;
      const copy = [...prev.items];
      const [item] = copy.splice(index, 1);
      if (!item) return prev;
      copy.splice(nextIdx, 0, item);
      return {
        ...prev,
        items: copy,
        lastAction: `Moved ${item.id} ${delta < 0 ? 'up' : 'down'}`,
      };
    });
  };

  const removeItemById = (id: string): void => {
    labStore.set((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.id !== id),
      lastAction: `Removed ${id}`,
    }));
  };

  const renameItem = (id: string, nextLabel: string): void => {
    labStore.set((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === id ? { ...item, label: nextLabel } : item)),
      lastAction: `Edited ${id}`,
    }));
  };

  const shuffleItems = (): void => {
    shuffleCount += 1;
    labStore.set((prev) => ({
      ...prev,
      items: rotateOrShuffle(prev.items, shuffleCount),
      lastAction: 'Shuffled list',
    }));
  };

  const renderLab = (current: LabState): void => {
    renderCount += 1;

    const activeInput =
      document.activeElement instanceof HTMLInputElement && observedUl?.contains(document.activeElement)
        ? document.activeElement
        : null;
    const focusedKeyBefore = activeInput?.closest('li.hj-row')?.getAttribute('data-item-key') ?? null;

    const vnode = createElement(
      'ul',
      { class: 'hj-list', 'aria-label': 'Live HHT.js reconciled items' },
      current.items.map((item, idx) =>
        createElement(
          'li',
          {
            ...(current.keyed ? { key: item.id } : {}),
            class: 'hj-row',
            'data-item-key': item.id,
          },
          [
            createElement('div', { class: 'hj-row__ids' }, [
              createElement(
                'span',
                { class: current.keyed ? 'hj-pill' : 'hj-pill hj-pill--unkeyed' },
                [current.keyed ? `key="${item.id}"` : 'unkeyed'],
              ),
              createElement('span', { class: 'hj-pill hj-pill--dom', 'data-hj-dom-badge': '1' }, []),
            ]),
            createElement('div', { class: 'hj-row__main' }, [
              createElement('input', {
                type: 'text',
                class: 'hj-row__input',
                value: item.label,
                'aria-label': `Item ${item.id} label`,
                'data-hj-row-input': item.id,
                onInput: (e: Event) => {
                  const target = e.target as HTMLInputElement;
                  renameItem(item.id, target.value);
                },
                onKeyDown: (e: Event) => {
                  const ke = e as KeyboardEvent;
                  if (ke.altKey && ke.key === 'ArrowUp') {
                    ke.preventDefault();
                    moveItemBy(idx, -1);
                  } else if (ke.altKey && ke.key === 'ArrowDown') {
                    ke.preventDefault();
                    moveItemBy(idx, 1);
                  } else if (ke.altKey && ke.key.toLowerCase() === 's') {
                    ke.preventDefault();
                    shuffleItems();
                  }
                },
              }),
              createElement('span', { class: 'hj-row__module' }, [`module: framework/${item.module}`]),
            ]),
            createElement('div', { class: 'hj-row__actions' }, [
              createElement(
                'button',
                {
                  type: 'button',
                  class: 'hj-icon-btn',
                  disabled: idx === 0,
                  'aria-label': `Move ${item.label} up`,
                  onClick: () => moveItemBy(idx, -1),
                },
                ['↑'],
              ),
              createElement(
                'button',
                {
                  type: 'button',
                  class: 'hj-icon-btn',
                  disabled: idx === current.items.length - 1,
                  'aria-label': `Move ${item.label} down`,
                  onClick: () => moveItemBy(idx, 1),
                },
                ['↓'],
              ),
              createElement(
                'button',
                {
                  type: 'button',
                  class: 'hj-icon-btn hj-icon-btn--del',
                  'aria-label': `Remove ${item.label}`,
                  onClick: () => removeItemById(item.id),
                },
                ['×'],
              ),
            ]),
          ],
        ),
      ),
    );

    // Run real HHT.js render()
    render(listHost, vnode);

    // Attach MutationObserver on the live <ul> once created
    const currentUl = listHost.querySelector<HTMLUListElement>('ul.hj-list');
    if (currentUl && currentUl !== observedUl) {
      observer?.disconnect();
      observedUl = currentUl;
      for (const li of observedUl.querySelectorAll<HTMLLIElement>('li.hj-row')) {
        getOrAssignDomId(li);
      }
      observer = new MutationObserver(() => {
        // Records are drained synchronously via takeRecords() right after render()
      });
      observer.observe(observedUl, {
        childList: true,
        attributes: true,
        attributeFilter: ['data-item-key', 'value'],
        characterData: true,
        subtree: true,
      });
    }

    const rawRecords = observer ? observer.takeRecords() : [];
    const normalized: RawMutationRecord[] = rawRecords.map((r) => ({
      type: r.type,
      target: r.target,
      addedNodes: Array.from(r.addedNodes),
      removedNodes: Array.from(r.removedNodes),
      attributeName: r.attributeName,
    }));

    const ops = observedUl ? classifyMutations(normalized, observedUl, resolveLiFromNode) : [];
    syncDomBadgesAndHighlights(ops);
    updateOpLogUi(ops, current.lastAction);

    // Check focus preservation across the live patch
    if (focusBanner && activeInput && focusedKeyBefore) {
      const afterActive = document.activeElement;
      const sameElement = afterActive === activeInput;
      const keyAfter =
        afterActive instanceof Element
          ? afterActive.closest('li.hj-row')?.getAttribute('data-item-key') ?? null
          : null;
      const domIdAfter =
        afterActive instanceof Element && afterActive.closest('li.hj-row')
          ? getOrAssignDomId(afterActive.closest('li.hj-row')!)
          : null;

      if (current.keyed && sameElement && keyAfter === focusedKeyBefore) {
        focusBanner.dataset.preserved = 'true';
        focusBanner.textContent = `Focus stayed on the moved DOM node: DOM #${domIdAfter} (key="${focusedKeyBefore}") remained document.activeElement across HHT.js patch.`;
      } else if (!current.keyed && sameElement && keyAfter !== focusedKeyBefore) {
        focusBanner.dataset.preserved = 'false';
        focusBanner.textContent = `Unkeyed drift: DOM #${domIdAfter} stayed at the same index and was overwritten from "${focusedKeyBefore}" to "${keyAfter}"!`;
      } else if (!sameElement) {
        focusBanner.dataset.preserved = 'false';
        focusBanner.textContent = `Browser moved focus off the element (moveBefore unsupported here; insertBefore fallback used). DOM node was still reused.`;
      }
    }

    // Sync control UI
    if (modeBadge) {
      modeBadge.textContent = current.keyed ? 'KEYED · moveBefore' : 'UNKEYED · positional';
      modeBadge.dataset.keyed = String(current.keyed);
    }
    if (keyedToggleBtn) {
      keyedToggleBtn.setAttribute('aria-pressed', String(current.keyed));
      keyedToggleBtn.textContent = current.keyed ? 'Keyed: ON' : 'Keyed: OFF';
    }
    if (removeLastBtn) {
      removeLastBtn.disabled = current.items.length === 0;
    }
  };

  const unsubscribe = labStore.subscribe(renderLab);

  // Initial render
  renderLab(labStore.get());

  const onShuffle = (): void => shuffleItems();
  const onReverse = (): void => {
    labStore.set((prev) => ({
      ...prev,
      items: [...prev.items].reverse(),
      lastAction: 'Reversed list',
    }));
  };
  const onAdd = (): void => {
    labStore.set((prev) => {
      const seq = prev.nextSeq;
      const mod = EXTRA_MODULES[(seq - 1) % EXTRA_MODULES.length] ?? 'dom.js';
      const newItem: LabItemSeed = {
        id: `k${seq}`,
        label: `Custom node #${seq}`,
        module: mod,
      };
      return {
        ...prev,
        items: [...prev.items, newItem],
        nextSeq: seq + 1,
        lastAction: `Added ${newItem.id}`,
      };
    });
  };
  const onRemoveLast = (): void => {
    labStore.set((prev) => {
      if (prev.items.length === 0) return prev;
      const removed = prev.items[prev.items.length - 1];
      return {
        ...prev,
        items: prev.items.slice(0, -1),
        lastAction: `Removed ${removed?.id ?? 'item'}`,
      };
    });
  };
  const onToggleKeyed = (): void => {
    labStore.set((prev) => ({
      ...prev,
      keyed: !prev.keyed,
      lastAction: !prev.keyed ? 'Switched to Keyed mode' : 'Switched to Unkeyed mode',
    }));
  };
  const onFocusDemo = (): void => {
    const current = labStore.get();
    if (current.items.length < 2) return;
    const targetInput = observedUl?.querySelectorAll<HTMLInputElement>('input.hj-row__input')[1];
    targetInput?.focus();
    shuffleItems();
  };

  const frame = root.closest<HTMLElement>('[data-demo-frame]');
  const onReset = (): void => {
    recentLogs.length = 0;
    totals.moved = 0;
    totals.inserted = 0;
    totals.removed = 0;
    totals.updated = 0;
    if (focusBanner) {
      delete focusBanner.dataset.preserved;
      focusBanner.textContent =
        'Focus any row input and press Alt+S (or click "Focus item #2 & Shuffle") to verify DOM node identity and focus retention.';
    }
    labStore.set({
      items: makeInitialItems(),
      keyed: true,
      lastAction: 'Reset lab',
      nextSeq: HJ_INITIAL_ITEMS.length + 1,
    });
  };

  shuffleBtn?.addEventListener('click', onShuffle);
  reverseBtn?.addEventListener('click', onReverse);
  addBtn?.addEventListener('click', onAdd);
  removeLastBtn?.addEventListener('click', onRemoveLast);
  keyedToggleBtn?.addEventListener('click', onToggleKeyed);
  focusDemoBtn?.addEventListener('click', onFocusDemo);
  frame?.addEventListener('demo:reset', onReset);

  return () => {
    unsubscribe();
    observer?.disconnect();
    observer = null;
    observedUl = null;
    shuffleBtn?.removeEventListener('click', onShuffle);
    reverseBtn?.removeEventListener('click', onReverse);
    addBtn?.removeEventListener('click', onAdd);
    removeLastBtn?.removeEventListener('click', onRemoveLast);
    keyedToggleBtn?.removeEventListener('click', onToggleKeyed);
    focusDemoBtn?.removeEventListener('click', onFocusDemo);
    frame?.removeEventListener('demo:reset', onReset);
    try {
      unmount(listHost);
    } catch {
      listHost.replaceChildren();
    }
  };
}
