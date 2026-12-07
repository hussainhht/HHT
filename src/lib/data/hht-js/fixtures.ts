/**
 * Research-verified fixtures, architecture graph, and API reference data for HHT.js.
 * Sources: .project-memory/RESEARCH/projects/hht-js.md and HHT.js commit fa2bcf3.
 */
import type { DiagramGraph } from '@/lib/diagram/layout';
import type { WorldTheme } from '@/lib/world';

/** Editorial code-documentation palette derived from docs/documentation.css (dark mode) */
export const HJ_THEME: WorldTheme = {
  bg: '#0a121c',
  surface: '#0f1b29',
  fg: '#e8eff6',
  muted: '#94a8bd',
  accent: '#2cc4b3',
  accent2: '#5eead4',
  line: 'rgb(232 239 246 / 0.12)',
};

/** Architecture graph from .project-memory/RESEARCH/projects/hht-js.md §3 */
export const HJ_ARCHITECTURE_GRAPH: DiagramGraph = {
  nodes: [
    {
      id: 'api',
      label: 'Public barrel (7 named exports)',
      layer: 'protocol',
      detail: 'framework/index.js re-exports createElement, render, mount, unmount, state, createRouter, on.',
    },
    {
      id: 'vdom',
      label: 'createElement & normalizeChildren',
      layer: 'domain',
      detail: 'Validates refs, styles, and event handlers; flattens children and checks unique sibling keys.',
    },
    {
      id: 'diff',
      label: 'render / patchNode / keyed diff',
      layer: 'domain',
      detail: 'Tracks prior trees per root in a WeakMap, diffs keyed lists with moveBefore/insertBefore, flushes refs.',
    },
    {
      id: 'events',
      label: 'WeakMap listener pool & on()',
      layer: 'runtime',
      detail: 'handlersByElement stores one native listener per (element, event) and swaps record.handler in place.',
    },
    {
      id: 'store',
      label: 'state() pub-sub container',
      layer: 'state',
      detail: 'Holds value with get/set/subscribe; replaces the subscriptions array immutably on subscribe/unsubscribe.',
    },
    {
      id: 'router',
      label: 'Hash createRouter() + 404',
      layer: 'routing',
      detail: 'Registers routes, normalizes URL hashes, syncs hashchange into a state("/") store, renders built-in 404.',
    },
    {
      id: 'apps',
      label: 'TodoMVC & docs.html',
      layer: 'presentation',
      detail: 'Reference apps built on framework/index.js: TodoMVC with localStorage + dark theme, and docs portal.',
    },
  ],
  edges: [
    { from: 'api', to: 'vdom', label: 'createElement' },
    { from: 'api', to: 'diff', label: 'render, mount, unmount' },
    { from: 'api', to: 'events', label: 'on & on* attrs' },
    { from: 'api', to: 'store', label: 'state' },
    { from: 'api', to: 'router', label: 'createRouter' },
    { from: 'store', to: 'diff', label: 'explicit subscribe(renderApp)' },
    { from: 'router', to: 'store', label: 'hashchange updates route state' },
    { from: 'diff', to: 'events', label: 'setEventHandler' },
    { from: 'apps', to: 'api', label: 'imports framework/index.js' },
  ],
};

export interface LabItemSeed {
  readonly id: string;
  readonly label: string;
  readonly module: string;
}

export const HJ_INITIAL_ITEMS: readonly LabItemSeed[] = [
  { id: 'k1', label: 'createElement & normalizeChildren', module: 'dom.js' },
  { id: 'k2', label: 'patchKeyedChildren & moveBefore', module: 'dom.js' },
  { id: 'k3', label: 'WeakMap listener wrapper pool', module: 'events.js' },
  { id: 'k4', label: 'Immutable pub-sub state()', module: 'store.js' },
];

export interface ApiSnippet {
  readonly id: string;
  readonly symbol: string;
  readonly file: string;
  readonly summary: string;
  readonly code: string;
}

export const HJ_API_SNIPPETS: readonly ApiSnippet[] = [
  {
    id: 'createElement',
    symbol: 'createElement(tag, attrs, children)',
    file: 'framework/dom.js:162',
    summary: 'Builds a plain vnode object after checking ref, style, event handler types, and unique sibling keys.',
    code: `createElement(
  "li",
  { key: item.id, class: "hj-row", "data-item-key": item.id },
  [
    createElement("input", {
      type: "text",
      value: item.label,
      onInput: (e) => renameItem(item.id, e.target.value),
    }),
    createElement("button", { type: "button", onClick: () => removeItem(item.id) }, ["Remove"]),
  ]
)`,
  },
  {
    id: 'render',
    symbol: 'render(target, vnode)',
    file: 'framework/dom.js:374',
    summary: 'Diffs the new tree against mountedTrees.get(root) in place and flushes ref(null) cleanups before ref(el).',
    code: `const renderLab = () => {
  const { items, keyed } = labStore.get();
  render(listHost, createElement("ul", { class: "hj-list" },
    items.map((item) => renderRow(item, keyed))
  ));
};`,
  },
  {
    id: 'state',
    symbol: 'state(initialValue)',
    file: 'framework/store.js:1',
    summary: 'Creates a reactive container with get(), set(next | updater), and subscribe(listener) returning an unsubscribe fn.',
    code: `const labStore = state({ items: initialItems, keyed: true });
const unsubscribe = labStore.subscribe(renderLab);

// Updater form used by Shuffle / Reverse / Add / Remove:
labStore.set((prev) => ({
  ...prev,
  items: [...prev.items].reverse(),
}));`,
  },
  {
    id: 'createRouter',
    symbol: 'createRouter()',
    file: 'framework/router.js:18',
    summary: 'Hash-based SPA router backed by state("/"), supporting register(), navigate(), start(), and built-in 404.',
    code: `const router = createRouter()
  .register("/")
  .register("/active")
  .register("/completed");

router.subscribe(() => render("#app", router.getCurrentView(renderRoute)));
router.start();`,
  },
];

export interface ModuleFootprint {
  readonly file: string;
  readonly bytes: number;
  readonly role: string;
}

export const HJ_MODULE_FOOTPRINT: readonly ModuleFootprint[] = [
  { file: 'framework/dom.js', bytes: 13544, role: 'createElement, render, mount, unmount, patchKeyedChildren, refs' },
  { file: 'framework/events.js', bytes: 2451, role: 'handlersByElement WeakMap pool + global on() helper' },
  { file: 'framework/router.js', bytes: 1983, role: 'Hash router with route registration and built-in 404' },
  { file: 'framework/store.js', bytes: 1144, role: 'Pub-sub state() container with immutable listener list' },
  { file: 'framework/index.js', bytes: 259, role: 'Public barrel re-exporting 7 named functions' },
];
