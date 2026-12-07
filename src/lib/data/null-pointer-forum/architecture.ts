import type { DiagramGraph } from '@/lib/diagram/layout';

export type ArchNodeId = 'http' | 'api' | 'svc' | 'query' | 'db' | 'tmpl' | 'demo';

export type ArchEdgeId =
  | 'http->api'
  | 'api->svc'
  | 'svc->query'
  | 'query->db'
  | 'api->tmpl'
  | 'demo->tmpl';

export interface ArchNodeMeta {
  id: ArchNodeId;
  shortLabel: string;
  label: string;
  layer: 'protocol' | 'domain' | 'data' | 'presentation';
  detail: string;
}

/**
 * Verified architecture graph from .project-memory/RESEARCH/projects/null-pointer-forum.md §3
 * and Internal/api/server.go + origin/live-demo:demo/src/original/template.js.
 */
export const NP_ARCH_NODES: readonly ArchNodeMeta[] = [
  {
    id: 'http',
    shortLabel: 'net/http ServeMux',
    label: 'net/http ServeMux (:7777)',
    layer: 'protocol',
    detail: 'Go 1.22+ method-aware router in Internal/api/server.go:34-153 listening on :7777.',
  },
  {
    id: 'api',
    shortLabel: 'Internal/api',
    label: 'Internal/api handlers & TempBlocks',
    layer: 'protocol',
    detail: 'Checks session_id cookies, stages block drafts in Server.TempBlocks, and builds PageData.',
  },
  {
    id: 'svc',
    shortLabel: 'Internal/service',
    label: 'Internal/service (bcrypt, Chroma)',
    layer: 'domain',
    detail: 'Verifies bcrypt hashes, manages UUID sessions, wraps post transactions, and highlights code with Chroma.',
  },
  {
    id: 'query',
    shortLabel: 'Internal/query',
    label: 'Internal/query SQLite queries',
    layer: 'data',
    detail: 'Parameterized SQL (? placeholders) for sessions, posts, junctions, reactions, and featured_score decay.',
  },
  {
    id: 'db',
    shortLabel: 'SQLite forum.db',
    label: 'SQLite forum.db (8 tables)',
    layer: 'data',
    detail: 'CGO go-sqlite3 schema (database/db.sql) with PRAGMA foreign_keys = ON and ON DELETE CASCADE.',
  },
  {
    id: 'tmpl',
    shortLabel: 'html/template',
    label: 'html/template + dynamic CSS vars',
    layer: 'presentation',
    detail: 'Renders web/templates/root.html + page blocks and injects CategoryTheme tokens into <style>.',
  },
  {
    id: 'demo',
    shortLabel: 'live-demo JS adapter',
    label: 'live-demo JS template interpreter',
    layer: 'presentation',
    detail: 'Zero-eval browser interpreter on GitHub Pages that executes the unmodified Go templates against localStorage.',
  },
] as const;

export const NP_ARCH_EDGES: readonly { id: ArchEdgeId; from: ArchNodeId; to: ArchNodeId; label: string }[] = [
  { id: 'http->api', from: 'http', to: 'api', label: 'routes & session_id cookie' },
  { id: 'api->svc', from: 'api', to: 'svc', label: 'auth, posts, reactions, highlight' },
  { id: 'svc->query', from: 'svc', to: 'query', label: 'parameterized SQL' },
  { id: 'query->db', from: 'query', to: 'db', label: 'go-sqlite3' },
  { id: 'api->tmpl', from: 'api', to: 'tmpl', label: 'PageData / CategoryTheme' },
  { id: 'demo->tmpl', from: 'demo', to: 'tmpl', label: 'reuses real templates + localStorage' },
] as const;

export const NP_ARCHITECTURE_GRAPH: DiagramGraph = {
  layers: ['protocol', 'domain', 'data', 'presentation'],
  nodes: NP_ARCH_NODES.map(({ id, label, layer, detail }) => ({ id, label, layer, detail })),
  edges: NP_ARCH_EDGES.map(({ from, to, label }) => ({ from, to, label })),
};
