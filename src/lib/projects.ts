/** Helpers over the `projects` collection (build-time only). */
import { getCollection, type CollectionEntry } from 'astro:content';
import { encodeFacet, type Facets } from './filters';

export type Project = CollectionEntry<'projects'>;

export async function getProjects(): Promise<Project[]> {
  const all = await getCollection('projects', ({ data }) => !data.draft);
  return all.sort((a, b) => a.data.tier - b.data.tier || a.data.order - b.data.order || a.data.name.localeCompare(b.data.name));
}

/** T1/T2 get a page (world); T3 links straight to its repository. */
export function projectHref(p: Project): string {
  if (p.data.tier === 3 && p.data.repo) return p.data.repo.url;
  return `/work/${p.id}/`;
}

export const STATUS_LABEL: Record<Project['data']['status'], string> = {
  complete: 'Complete',
  'in-development': 'In development',
  prototype: 'Prototype',
  archived: 'Archived',
};

export const DOMAIN_LABEL: Record<Project['data']['domain'], string> = {
  'systems-backend': 'Systems & Backend',
  'web-realtime': 'Web & Real-time',
  algorithms: 'Algorithms',
  'games-3d': 'Games & 3D',
  'research-ai': 'Research & AI',
};

/** Facets used by the /work/ catalog filters. */
export function projectFacets(p: Project): Facets {
  return {
    tech: p.data.stack,
    category: p.data.categories,
    language: p.data.languages,
    status: STATUS_LABEL[p.data.status],
    team: p.data.team.kind === 'solo' ? 'Solo' : 'Team',
    demo: !!p.data.liveDemo || p.data.world.hasDemo,
  };
}

export function facetAttrs(p: Project): Record<string, string> {
  const f = projectFacets(p);
  return Object.fromEntries(Object.entries(f).map(([k, v]) => [`data-f-${k}`, encodeFacet(v)]));
}

export const FILTER_SPEC = [
  { key: 'tech', label: 'Technology' },
  { key: 'category', label: 'Category' },
  { key: 'language', label: 'Language' },
  { key: 'status', label: 'Status' },
  { key: 'team', label: 'Solo / team' },
  { key: 'demo', label: 'Live demo', labels: { yes: 'Has demo', no: 'No demo' } },
] as const;
