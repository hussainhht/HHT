/**
 * Bespoke world registry. A world is a folder `src/worlds/<slug>/` with a `World.astro` default
 * export receiving `{ project }`. Discovery is automatic (import.meta.glob) — adding a world
 * never requires editing this file, so world owners don't collide.
 * Projects without a bespoke world render components/world/ProjectWorldTemplate.astro.
 */
import type { AstroComponentFactory } from 'astro/runtime/server/index.js';

const modules = import.meta.glob<{ default: AstroComponentFactory }>('./*/World.astro');

export function hasWorld(slug: string): boolean {
  return Object.hasOwn(modules, `./${slug}/World.astro`);
}

export function worldSlugs(): string[] {
  return Object.keys(modules)
    .map((k) => k.split('/')[1] ?? '')
    .filter(Boolean);
}

export async function getWorld(slug: string): Promise<AstroComponentFactory | null> {
  const load = modules[`./${slug}/World.astro`];
  if (!load) return null;
  const mod = await load();
  return mod.default;
}
