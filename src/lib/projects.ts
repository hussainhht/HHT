/** Helpers over the `projects` and `profile` collections (build-time only). */
import type { ImageMetadata } from 'astro';
import { getCollection, type CollectionEntry } from 'astro:content';
import type { Evidence } from '@/content.config';
import { hasWorld } from '@/worlds';
import { encodeFacet, normalizeText, type Facets } from './filters';

export type Project = CollectionEntry<'projects'>;
export type ProfileEntry = CollectionEntry<'profile'>;

export async function getProjects(): Promise<Project[]> {
  const all = await getCollection('projects', ({ data }) => !data.draft);
  return all.sort((a, b) => a.data.tier - b.data.tier || a.data.order - b.data.order || a.data.name.localeCompare(b.data.name));
}

export function hasProjectPage(p: Project): boolean {
  return p.data.tier !== 3 || hasWorld(p.id);
}

/** Archive entries without a world link directly to their original project. */
export function projectHref(p: Project): string {
  if (!hasProjectPage(p)) {
    if (p.data.repo && p.data.repo.visibility === 'public') return p.data.repo.url;
    if (p.data.liveDemo) return p.data.liveDemo.url;
  }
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

/** Real screenshot cover candidates from src/assets/projects/manifest.json. */
const ASSET_MODULES = import.meta.glob<{ default: ImageMetadata }>('../assets/projects/**/*.{jpg,jpeg,png,webp}', {
  eager: true,
});

interface CoverCandidate {
  file: string;
  alt: string;
  caption?: string;
}

const COVER_MAP: Record<string, CoverCandidate> = {
  'spatial-network': {
    file: 'spatial-network/home-feed-desktop.jpg',
    alt: 'Spatial Network home feed with posts over the planet background',
    caption: 'Authenticated home feed',
  },
  'devil-patrick': {
    file: 'devil-patrick/coral-row-gameplay.jpg',
    alt: 'Independent audit gameplay capture of the procedural Coral Row street in Devil Patrick',
    caption: 'Coral Row street, audit capture',
  },
  'grid-dominion': {
    file: 'grid-dominion/replay-visualiser.png',
    alt: 'GridDominion SDL2 replay viewer showing the territory grid from a recorded match',
    caption: 'SDL2 replay viewer (Rust original)',
  },
  guidely: {
    file: 'guidely/ask-live-evidence.png',
    alt: 'Guidely dark-mode Ask workspace showing a cited enterprise answer, effort and model selectors, and the highlighted Evidence drawer',
    caption: 'Ask interface & Evidence panel',
  },
  purecut: {
    file: 'purecut/studio-side-by-side.jpg',
    alt: 'PureCut Review Studio with The Kiss (1896) twice, untouched on the left and hidden behind large grey squares on the right, above a timeline of every edit',
    caption: 'Review Studio',
  },
  procurely: {
    file: 'procurely/dark.png',
    alt: 'Procurely dark-mode procurement intelligence workspace with the California Capitol mark, model selector, and suggested analytical questions',
    caption: 'Conversational procurement workspace',
  },
  'bombing-bad': {
    file: 'bombing-bad/shot-desert.jpg',
    alt: 'Bombing Bad in the desert arena: four players among wooden crates and red rocks as a bomb goes off',
    caption: 'Desert arena',
  },
  'the-other-me': {
    file: 'the-other-me/past-overview.jpg',
    alt: 'Intact Signal Laboratory in The Other Me, lit with the warm Past palette',
    caption: 'Past timeline: Signal Laboratory',
  },
  linearlab: {
    file: 'linearlab/rref-tool-dark.jpg',
    alt: 'LinearLab exact-fraction RREF tool captured live on a dark background',
    caption: 'Exact-fraction RREF tool',
  },
  'lem-in-3d': {
    file: 'lem-in-3d/colony-playground-desktop.jpg',
    alt: 'Lem-in 3D Colony Playground rendering the ant colony graph in WebGL',
    caption: 'WASM + R3F Colony Playground',
  },
  'null-pointer-forum': {
    file: 'null-pointer-forum/forum-home-desktop.png',
    alt: 'Null Pointer forum home with featured and latest window cards',
    caption: 'Static preview home view',
  },
  'hht-js': {
    file: 'hht-js/docs-portal-dark.jpg',
    alt: 'HHT.js documentation portal in its dark theme',
    caption: 'Documentation portal',
  },
  'reboot-guild-hall': {
    file: 'reboot-guild-hall/guild-hall-login-desktop.jpg',
    alt: 'Reboot Guild Hall sign-in screen rendered from the production build',
    caption: 'Guild Hall sign-in screen',
  },
  'real-time-forum': {
    file: 'real-time-forum/sign-in-desktop.jpg',
    alt: 'Real-Time Forum sign-in screen from the static SPA build',
    caption: 'Static SPA sign-in',
  },
  'learn-gsap': {
    file: 'learn-gsap/landing-page-desktop.jpg',
    alt: 'GSAP Studies landing page rendered from the local production build',
    caption: 'GSAP landing page study',
  },
};

export interface ProjectCover {
  src: ImageMetadata;
  alt: string;
  caption?: string | undefined;
}

/** Resolve cover image: prefers MDX frontmatter `cover`, else manifest candidate via astro:assets. */
export function getProjectCover(p: Project): ProjectCover | undefined {
  if (p.data.cover) {
    return { src: p.data.cover.src, alt: p.data.cover.alt };
  }
  const candidate = COVER_MAP[p.id];
  if (!candidate) return undefined;
  const mod = ASSET_MODULES[`../assets/projects/${candidate.file}`];
  if (!mod?.default) return undefined;
  return {
    src: mod.default,
    alt: candidate.alt,
    caption: candidate.caption,
  };
}

export function isTeamLead(p: Project): boolean {
  return /lead/i.test(p.data.role);
}

/** Distinguish fully AI-generated work from human-led AI-assisted work. */
export function getAiProvenance(p: Project): 'ai' | 'ai-assisted' | undefined {
  if (
    p.id === 'devil-patrick' ||
    p.id === 'ai-gaming' ||
    p.data.categories.some((c) => /ai-generated/i.test(c))
  ) {
    return 'ai';
  }
  if (p.data.contribution.ai.length > 0 || p.data.categories.some((c) => /ai-assisted/i.test(c))) {
    return 'ai-assisted';
  }
  return undefined;
}

export interface ProjectOutcome {
  value: string;
  unit?: string | undefined;
  label: string;
  status: Evidence;
}

/** Primary verified (or first available) outcome metric for flagship cards. */
export function getPrimaryOutcome(p: Project): ProjectOutcome | undefined {
  const verified = p.data.metrics.find((m) => m.status === 'verified');
  const m = verified ?? p.data.metrics[0];
  if (!m) return undefined;
  return {
    value: m.value,
    unit: m.unit,
    label: m.label,
    status: m.status,
  };
}

/**
 * One quiet credit line for catalog cards: who built it, AI involvement, and status only when it
 * still changes (in development). Plain language; the case study carries the detail.
 */
export function creditParts(p: Project): string[] {
  const d = p.data;
  const parts: string[] = [];
  if (d.team.kind === 'team') parts.push(isTeamLead(p) ? `Led a team of ${d.team.size}` : `Team of ${d.team.size}`);
  else parts.push('Solo');
  const ai = getAiProvenance(p);
  if (ai === 'ai') parts.push('AI-generated');
  else if (ai === 'ai-assisted') parts.push('AI-assisted');
  if (d.status === 'in-development') parts.push('In development');
  return parts;
}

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
  const d = p.data;
  const search = normalizeText([d.name, d.tagline, d.year, ...d.stack, ...d.categories, ...d.languages].join(' '));
  return {
    ...Object.fromEntries(Object.entries(f).map(([k, v]) => [`data-f-${k}`, encodeFacet(v)])),
    'data-search': search,
  };
}

export const FILTER_SPEC = [
  { key: 'tech', label: 'Technology' },
  { key: 'category', label: 'Category' },
  { key: 'language', label: 'Language' },
  { key: 'status', label: 'Status' },
  { key: 'team', label: 'Solo / team' },
  { key: 'demo', label: 'Live demo', labels: { yes: 'Has demo', no: 'No demo' } },
] as const;

/* ───────────── profile collection helpers ───────────── */

export type ProfileSection<S extends ProfileEntry['data']['section']> = Extract<ProfileEntry['data'], { section: S }>;

export async function getProfileSection<S extends ProfileEntry['data']['section']>(
  section: S,
): Promise<ProfileSection<S> | undefined> {
  const all = await getCollection('profile');
  const found = all.find((entry) => entry.data.section === section);
  return found ? (found.data as ProfileSection<S>) : undefined;
}
