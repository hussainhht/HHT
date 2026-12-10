#!/usr/bin/env node
/**
 * GitHub Pages size gate for the static build.
 * GitHub documents a 1 GB cap for published Pages sites. The 100 MB per-file ceiling is this
 * project's own budget (git rejects files over 100 MB, and nothing this size belongs on a
 * portfolio page). Fails above either, warns well before the site cap, and prints the heaviest
 * files so growth stays visible in CI logs.
 *
 *   node scripts/check-pages-budget.mjs            # checks dist/ (or OUT_DIR)
 */
import { existsSync } from 'node:fs';
import { readdir, stat } from 'node:fs/promises';
import { join, relative, resolve, sep } from 'node:path';

const MB = 1024 * 1024;
const SITE_LIMIT = 1000 * MB; // GitHub Pages: published sites may be no larger than 1 GB.
const SITE_WARN = 500 * MB;
const FILE_LIMIT = 100 * MB; // project budget, not a Pages limit

const root = resolve(process.env.OUT_DIR ?? 'dist');
if (!existsSync(root)) {
  console.error(`[pages-budget] ${root} does not exist — build first.`);
  process.exit(2);
}

async function walk(dir) {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(path)));
    else if (entry.isFile()) files.push({ path, size: (await stat(path)).size });
  }
  return files;
}

const files = await walk(root);
const total = files.reduce((sum, file) => sum + file.size, 0);
const fmt = (bytes) => `${(bytes / MB).toFixed(2)} MB`;
const name = (path) => relative(root, path).split(sep).join('/');

console.log(`[pages-budget] ${files.length} files, ${fmt(total)} total (limit ${fmt(SITE_LIMIT)})`);
for (const file of [...files].sort((a, b) => b.size - a.size).slice(0, 10)) {
  console.log(`  ${fmt(file.size).padStart(10)}  ${name(file.path)}`);
}

const errors = [];
if (total > SITE_LIMIT) errors.push(`site is ${fmt(total)}; GitHub Pages allows at most ${fmt(SITE_LIMIT)}`);
for (const file of files) {
  if (file.size > FILE_LIMIT) errors.push(`${name(file.path)} is ${fmt(file.size)} (per-file budget ${fmt(FILE_LIMIT)})`);
}
if (!files.some((file) => name(file.path) === '404.html')) errors.push('404.html is missing (custom 404 page)');

if (total >= SITE_WARN && total <= SITE_LIMIT) console.warn(`[pages-budget] warning: over ${fmt(SITE_WARN)}; trim assets before the 1 GB limit.`);
if (errors.length) {
  for (const error of errors) console.error(`[pages-budget] ✗ ${error}`);
  process.exit(1);
}
console.log('[pages-budget] ✓ within GitHub Pages limits');
