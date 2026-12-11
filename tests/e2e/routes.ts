/**
 * Route inventory for e2e, derived from SOURCE so new pages/projects are covered automatically:
 *  - every static `src/pages/**\/*.astro` (dynamic [param] files and 404 excluded)
 *  - every non-draft project with a page → /work/<slug>/
 * Paths are relative (no leading slash) so they resolve against the base-aware baseURL.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const ROOT = process.cwd();
const PAGES = join(ROOT, 'src/pages');
const PROJECTS = join(ROOT, 'src/content/projects');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

function staticRoutes(): string[] {
  return walk(PAGES)
    .filter((f) => f.endsWith('.astro') && !f.includes('['))
    .map((f) => relative(PAGES, f).split(sep).join('/').replace(/\.astro$/, ''))
    .filter((r) => r !== '404')
    .map((r) => (r === 'index' ? '' : `${r.replace(/\/index$/, '')}/`));
}

function frontmatter(file: string): string {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(readFileSync(file, 'utf8'));
  return m?.[1] ?? '';
}

function projectRoutes(): string[] {
  let files: string[] = [];
  try {
    files = walk(PROJECTS).filter((f) => /\.(md|mdx)$/.test(f) && !/[\\/]_/.test(relative(PROJECTS, f)));
  } catch {
    return [];
  }
  return files
    .filter((f) => {
      const fm = frontmatter(f);
      const tier = Number(/^tier:\s*(\d)/m.exec(fm)?.[1] ?? '0');
      const draft = /^draft:\s*true/m.test(fm);
      const slug = relative(PROJECTS, f).replace(/\.(md|mdx)$/, '');
      return !draft && (tier !== 3 || existsSync(join(ROOT, 'src/worlds', slug, 'World.astro')));
    })
    .map((f) => `work/${relative(PROJECTS, f).split(sep).join('/').replace(/\.(md|mdx)$/, '')}/`);
}

export const ROUTES: string[] = [...new Set([...staticRoutes(), ...projectRoutes()])].sort();

/** Readable label for test titles. */
export const label = (r: string) => `/${r}`;

/** Console messages that are not defects of the page under test. */
export const IGNORED_CONSOLE = [/Failed to load resource: the server responded with a status of 404.*\/cv\//i];

/** Configured base ("" for root, "/HHT" for the GitHub Pages build) — mirrors playwright.config.ts. */
const rawBase = process.env.E2E_SUBPATH === '1' ? '/HHT' : (process.env.BASE_PATH ?? '/');
export const BASE = `/${rawBase.replace(/^\/+|\/+$/g, '')}`.replace(/^\/$/, '');
