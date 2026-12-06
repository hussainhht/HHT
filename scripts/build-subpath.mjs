#!/usr/bin/env node
// Cross-platform: build with BASE_PATH=/HHT (GitHub Pages project site) without cross-env.
import { spawnSync } from 'node:child_process';

const env = { ...process.env, BASE_PATH: process.env.BASE_PATH ?? '/HHT' };
const outDir = process.env.OUT_DIR ?? 'dist';
console.log(`[build:subpath] BASE_PATH=${env.BASE_PATH} → ${outDir}/`);
const res = spawnSync('npx', ['astro', 'build', '--outDir', outDir], { stdio: 'inherit', env, shell: process.platform === 'win32' });
process.exit(res.status ?? 1);
