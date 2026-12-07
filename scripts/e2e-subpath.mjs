#!/usr/bin/env node
// Runs Playwright against the /HHT/ (GitHub Pages) build. Extra args pass through:
//   npm run test:e2e:subpath -- base-path smoke
import { spawnSync } from 'node:child_process';

const res = spawnSync('npx', ['playwright', 'test', ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: { ...process.env, E2E_SUBPATH: '1' },
  shell: process.platform === 'win32',
});
process.exit(res.status ?? 1);
