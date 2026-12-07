#!/usr/bin/env node
/**
 * Base-aware internal link checker for the static build.
 * Crawls every HTML file in dist/ (or OUT_DIR), collects internal href/src/srcset/og:image URLs
 * and verifies each resolves to a file in the build. With BASE_PATH=/HHT every root-relative URL
 * must also carry the base (a base-less "/work/" would 404 on GitHub Pages).
 *
 *   node scripts/check-links.mjs                 # checks dist/ with BASE_PATH from env (default "/")
 *   BASE_PATH=/HHT node scripts/check-links.mjs  # after `npm run build:subpath`
 *   node scripts/check-links.mjs --subpath       # same, without env (Git Bash rewrites "/HHT")
 */
import { existsSync, statSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { join, posix, relative, resolve, sep } from 'node:path';

const root = resolve(process.env.OUT_DIR ?? 'dist');
const rawBase = process.argv.includes('--subpath') ? '/HHT' : (process.env.BASE_PATH ?? '/');
const base = `/${rawBase.replace(/^\/+|\/+$/g, '')}`.replace(/^\/$/, '');
const site = new URL(process.env.SITE_URL ?? 'https://hussainhht.github.io');

/**
 * Assets owned by another task that may legitimately be absent from this build.
 * Reported as warnings, never as failures. Remove entries once the asset lands.
 */
const PENDING = new Set([]); // the public CV now ships in public/cv/

if (!existsSync(root)) {
  console.error(`[links] ${root} does not exist — build first.`);
  process.exit(2);
}

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(p)));
    else if (entry.name.endsWith('.html')) out.push(p);
  }
  return out;
}

const ATTR = /\s(?:href|src|srcset|content|poster|data-src)\s*=\s*("([^"]*)"|'([^']*)')/gi;

function extract(html) {
  const urls = [];
  // ignore inline scripts / JSON-LD bodies
  const clean = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, (m) => m.replace(/>[\s\S]*<\/script>/i, '></script>'));
  for (const m of clean.matchAll(ATTR)) {
    const value = (m[2] ?? m[3] ?? '').trim();
    const attr = m[0].trim().split('=')[0].toLowerCase();
    if (!value) continue;
    if (attr === 'srcset') {
      for (const part of value.split(',')) {
        const u = part.trim().split(/\s+/)[0];
        if (u) urls.push(u);
      }
    } else if (attr === 'content') {
      if (/^https?:\/\//.test(value) || value.startsWith('/')) urls.push(value);
    } else {
      urls.push(value);
    }
  }
  return urls;
}

function toPathname(url, pageUrlPath) {
  if (/^(mailto:|tel:|javascript:|data:|#)/i.test(url)) return null;
  if (/^https?:\/\//i.test(url) || url.startsWith('//')) {
    const u = new URL(url, site);
    if (u.host !== site.host) return null; // external
    // Same host but outside this site = another GitHub Pages project (e.g. /Devil-Patrick/) → external.
    if (base) {
      if (u.pathname !== base && !u.pathname.startsWith(`${base}/`)) return null;
    } else {
      const first = decodeURIComponent(u.pathname.split('/')[1] ?? '');
      if (first && !existsSync(join(root, first))) return null;
    }
    return { path: u.pathname, absolute: true };
  }
  const u = new URL(url, `http://x${pageUrlPath}`);
  return { path: u.pathname, absolute: url.startsWith('/') };
}

function resolveFile(pathname) {
  let p = decodeURIComponent(pathname);
  if (base) {
    if (p !== base && !p.startsWith(`${base}/`)) return { ok: false, reason: `missing base "${base}"` };
    p = p.slice(base.length) || '/';
  }
  const rel = p.replace(/^\/+/, '');
  const candidates = p.endsWith('/') ? [join(rel, 'index.html')] : [rel, join(rel, 'index.html'), `${rel}.html`];
  for (const c of candidates) {
    const f = join(root, c);
    if (existsSync(f) && statSync(f).isFile()) return { ok: true };
  }
  return { ok: false, reason: 'no such file', stripped: p };
}

const files = await walk(root);
const errors = [];
const warnings = [];
let checked = 0;
for (const file of files) {
  const relPath = relative(root, file).split(sep).join('/');
  const pageUrlPath = `${base}/${relPath.replace(/index\.html$/, '')}`.replace(/\/{2,}/g, '/');
  const html = await readFile(file, 'utf8');
  for (const url of extract(html)) {
    const t = toPathname(url, pageUrlPath);
    if (!t) continue;
    checked++;
    const r = resolveFile(t.path);
    if (r.ok) continue;
    const stripped = base && t.path.startsWith(base) ? t.path.slice(base.length) : t.path;
    if (PENDING.has(posix.normalize(stripped))) {
      warnings.push(`${relPath}: ${url} (pending asset owned by another task)`);
      continue;
    }
    errors.push(`${relPath}: ${url} → ${r.reason}`);
  }
}

const uniq = (a) => [...new Set(a)];
for (const w of uniq(warnings)) console.warn(`[links] warn  ${w}`);
for (const e of uniq(errors)) console.error(`[links] ERROR ${e}`);
console.log(`[links] ${files.length} pages, ${checked} internal URLs checked, base="${base || '/'}", ${uniq(errors).length} broken, ${uniq(warnings).length} pending.`);
process.exit(errors.length ? 1 : 0);
