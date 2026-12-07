/**
 * Catalog filter logic (pure). Used by components/Filters.astro.
 * Semantics: OR within a dimension, AND across dimensions. State <-> URL query is lossless
 * for known dimensions/values; unknown keys and values are ignored.
 */

export type FilterState = Record<string, string[]>;

export interface FilterDimension {
  key: string;
  label: string;
  values: { value: string; label: string; count?: number }[];
}

/** Item facets: dimension key → value(s). Booleans become "yes"/"no". */
export type Facets = Record<string, string | string[] | boolean | undefined>;

export function slugValue(v: string): string {
  return v
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\+/g, 'plus')
    .replace(/#/g, 'sharp')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function emptyState(dims: readonly FilterDimension[]): FilterState {
  return Object.fromEntries(dims.map((d) => [d.key, []]));
}

export function parseQuery(search: string, dims: readonly FilterDimension[]): FilterState {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const state = emptyState(dims);
  for (const d of dims) {
    const allowed = new Set(d.values.map((v) => v.value));
    const raw = params.getAll(d.key).flatMap((v) => v.split(','));
    state[d.key] = [...new Set(raw.map((v) => v.trim()).filter((v) => allowed.has(v)))];
  }
  return state;
}

export function toQuery(state: FilterState, dims: readonly FilterDimension[]): string {
  const params = new URLSearchParams();
  for (const d of dims) {
    const values = state[d.key] ?? [];
    if (values.length) params.set(d.key, [...values].sort().join(','));
  }
  const s = params.toString().replace(/%2C/gi, ',');
  return s ? `?${s}` : '';
}

export function toggle(state: FilterState, key: string, value: string): FilterState {
  const cur = state[key] ?? [];
  const next = cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value].sort();
  return { ...state, [key]: next };
}

export function clearAll(state: FilterState): FilterState {
  return Object.fromEntries(Object.keys(state).map((k) => [k, []]));
}

export function activeCount(state: FilterState): number {
  return Object.values(state).reduce((n, v) => n + v.length, 0);
}

function facetValues(f: Facets[string]): string[] {
  if (f === undefined) return [];
  if (typeof f === 'boolean') return [f ? 'yes' : 'no'];
  return (Array.isArray(f) ? f : [f]).map(slugValue);
}

export function matches(facets: Facets, state: FilterState): boolean {
  return Object.entries(state).every(([key, selected]) => {
    if (!selected.length) return true;
    const have = facetValues(facets[key]);
    return selected.some((s) => have.includes(s));
  });
}

/** Serialises facets for data-attributes (`data-f-tech="go rust"`) and back. */
export function encodeFacet(f: Facets[string]): string {
  return facetValues(f).join(' ');
}

export function decodeFacet(attr: string | null | undefined): string[] {
  return (attr ?? '').split(/\s+/).filter(Boolean);
}

/** Builds dimensions (with counts) from a list of items' facets. */
export function buildDimensions(
  items: readonly Facets[],
  spec: readonly { key: string; label: string; labels?: Record<string, string> }[],
): FilterDimension[] {
  return spec.map(({ key, label, labels }) => {
    const counts = new Map<string, { label: string; count: number }>();
    for (const it of items) {
      const raw = it[key];
      const pairs: [string, string][] =
        typeof raw === 'boolean'
          ? [[raw ? 'yes' : 'no', raw ? 'Yes' : 'No']]
          : (Array.isArray(raw) ? raw : raw ? [raw] : []).map((r) => [slugValue(r), r]);
      for (const [value, display] of pairs) {
        const prev = counts.get(value);
        counts.set(value, { label: labels?.[value] ?? prev?.label ?? display, count: (prev?.count ?? 0) + 1 });
      }
    }
    const values = [...counts.entries()]
      .map(([value, v]) => ({ value, label: v.label, count: v.count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
    return { key, label, values };
  });
}
