/**
 * Base-path aware URL helpers. EVERY internal link/asset in src/ goes through withBase()
 * so the site builds for "/" (root domain) and "/HHT/" (GitHub Pages project site).
 */

const EXTERNAL = /^(?:[a-z][a-z\d+\-.]*:|\/\/|#)/i;

function envBase(): string {
  try {
    return import.meta.env.BASE_URL ?? '/';
  } catch {
    return '/';
  }
}

/** Normalises a base to "/" or "/segment" (leading slash, no trailing slash). */
export function normalizeBase(base: string): string {
  const trimmed = base.trim().replace(/^\/+|\/+$/g, '');
  return trimmed ? `/${trimmed}` : '';
}

export function isExternal(href: string): boolean {
  return EXTERNAL.test(href);
}

/**
 * Prefix an internal path with the configured base.
 * - External URLs, `mailto:`, `#hash` are returned unchanged.
 * - Trailing slash, query and hash on `path` are preserved.
 * - Idempotent: a path that already carries the base is not double-prefixed.
 */
export function withBase(path: string, base: string = envBase()): string {
  if (isExternal(path)) return path;
  const b = normalizeBase(base);
  let p = path.trim();
  if (p === '' || p === '.') p = '/';
  if (!p.startsWith('/')) p = `/${p}`;
  p = p.replace(/\/{2,}/g, '/');
  if (b && (p === b || p.startsWith(`${b}/`) || p.startsWith(`${b}?`) || p.startsWith(`${b}#`))) return p;
  return `${b}${p}` || '/';
}

/** Removes the base prefix from a pathname (inverse of withBase for internal paths). */
export function stripBase(pathname: string, base: string = envBase()): string {
  const b = normalizeBase(base);
  if (b && (pathname === b || pathname.startsWith(`${b}/`))) {
    return pathname.slice(b.length) || '/';
  }
  return pathname || '/';
}

/** Canonical form for comparisons: no query/hash, single trailing slash, lower-case. */
export function normalizePath(path: string): string {
  const clean = (path.split(/[?#]/)[0] ?? '/').replace(/\/{2,}/g, '/').replace(/index\.html$/, '');
  const withLead = clean.startsWith('/') ? clean : `/${clean}`;
  return (withLead.endsWith('/') ? withLead : `${withLead}/`).toLowerCase();
}

/**
 * Whether a nav item pointing at `href` should be marked current for `current` pathname.
 * Home ("/" or base root) only matches exactly; sections match themselves and descendants.
 */
export function isActive(current: string, href: string, base: string = envBase()): boolean {
  if (isExternal(href)) return false;
  const cur = normalizePath(stripBase(current, base));
  const target = normalizePath(stripBase(href, base));
  if (target === '/') return cur === '/';
  return cur === target || cur.startsWith(target);
}

/** Absolute URL for canonical / OG tags. */
export function absoluteUrl(path: string, site: string | URL, base: string = envBase()): string {
  return new URL(withBase(path, base), site).toString();
}
