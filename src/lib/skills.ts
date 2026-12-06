/**
 * Derives a skill → project map from the projects' declared stacks (build-time, data-driven).
 * PLACEHOLDER grouping until the content agent ships profile/skills.json (SKILL_PROJECT_MAP).
 */
import { projectHref, type Project } from './projects';

const GROUPS: { name: string; match: RegExp }[] = [
  { name: 'Systems & backend', match: /^(go|rust|sqlite|docker|postgres|python|c|c\+\+)$/i },
  { name: 'Web & real-time', match: /^(typescript|javascript|next\.js|react|websockets|node\.js|astro|html|css)$/i },
  { name: '3D, motion & algorithms', match: /^(three\.js|gsap|webgl|wasm)$/i },
];

export function deriveSkillMap(projects: Project[]) {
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
