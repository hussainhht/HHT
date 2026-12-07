/**
 * Skill → project map builders (build-time, data-driven).
 * Uses profile/skills.json when available; keeps deriveSkillMap for backward compatibility.
 */
import type { Evidence } from '@/content.config';
import { getProfileSection, projectHref, type Project } from './projects';

export interface SkillItem {
  name: string;
  projects: string[];
  status?: Evidence | undefined;
}

export interface SkillGroup {
  name: string;
  skills: SkillItem[];
}

export interface SkillProjectRef {
  slug: string;
  name: string;
  href: string;
}

export interface SkillMapData {
  groups: SkillGroup[];
  projects: SkillProjectRef[];
}

const GROUPS: { name: string; match: RegExp }[] = [
  { name: 'Systems & backend', match: /^(go|rust|sqlite|docker|postgres|python|c|c\+\+)$/i },
  { name: 'Web & real-time', match: /^(typescript|javascript|next\.js|react|websockets|node\.js|astro|html|css)$/i },
  { name: '3D, motion & algorithms', match: /^(three\.js|gsap|webgl|wasm)$/i },
];

export function deriveSkillMap(projects: Project[]): SkillMapData {
  const groups = GROUPS.map((g) => ({ name: g.name, skills: new Map<string, Set<string>>() }));
  const other = { name: 'Other', skills: new Map<string, Set<string>>() };
  for (const p of projects) {
    for (const tech of p.data.stack) {
      const g = groups.find((gr) => GROUPS.find((x) => x.name === gr.name)!.match.test(tech)) ?? other;
      if (!g.skills.has(tech)) g.skills.set(tech, new Set());
      g.skills.get(tech)!.add(p.id);
    }
  }
  const out = [...groups, other]
    .filter((g) => g.skills.size > 0)
    .map((g) => ({
      name: g.name,
      skills: [...g.skills.entries()]
        .map(([name, set]) => ({ name, projects: [...set] }))
        .sort((a, b) => b.projects.length - a.projects.length || a.name.localeCompare(b.name)),
    }));
  return {
    groups: out,
    projects: projects.map((p) => ({ slug: p.id, name: p.data.name, href: projectHref(p) })),
  };
}

/** Build the curated skill → project map directly from `src/content/profile/skills.json`. */
export async function getSkillMap(projects: Project[]): Promise<SkillMapData> {
  const profileSkills = await getProfileSection('skills');
  if (!profileSkills) return deriveSkillMap(projects);

  const validSlugs = new Set(projects.map((p) => p.id));
  const groups: SkillGroup[] = profileSkills.groups.map((g) => ({
    name: g.name,
    skills: g.skills.map((s) => ({
      name: s.name,
      projects: s.projects.filter((slug) => validSlugs.has(slug)),
      status: s.status,
    })),
  }));

  return {
    groups,
    projects: projects.map((p) => ({ slug: p.id, name: p.data.name, href: projectHref(p) })),
  };
}
