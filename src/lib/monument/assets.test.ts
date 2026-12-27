import { readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { ShaderMaterial } from 'three';
import { expect, it } from 'vitest';
import type { Facts } from './model';
import { replay } from './match';
import { createDocuments } from './props';
import strip from './strip.json';

// Check what is actually packed for the browser, including on a checkout without Blender.
const packed = gunzipSync(readFileSync('public/monument/monument.bin'));
const { facts } = JSON.parse(packed.toString('utf8', 4, 4 + packed.readUInt32LE(0))) as { facts: Facts };

it('matches the physical installations to the featured projects', () => {
  expect(facts.library.slots).toHaveLength(386);
  expect(facts.hall.shots).toBe(strip.shots);
  expect(strip.columns * strip.rows).toBeGreaterThanOrEqual(strip.shots);
  expect(strip.silenced.every(shot => shot < strip.shots)).toBe(true);
  expect(facts.board.cols * facts.board.rows).toBe(replay().owner.length);
});

it('includes a tower window for every second-tier project and the room', () => {
  const projects = readdirSync('src/content/projects')
    .filter(name => name.endsWith('.mdx') && /^tier: 2\s*$/m.test(readFileSync(`src/content/projects/${name}`, 'utf8')))
    .map(name => name.slice(0, -4));
  expect(facts.windows.map(w => w.id).sort()).toEqual(['room', ...projects].sort());
});

it('reveals three distinct Guidely documents even after repeated queries', () => {
  const wall = createDocuments(facts, {}, new ShaderMaterial());
  const glow = wall.props.glow;
  for (let query = 0; query < 40; query++) {
    wall.update(3, 1);
    const lit = facts.library.slots.filter((_, i) => glow.getX(i) > 0.5);
    expect(lit, `query ${query}`).toHaveLength(3);
    wall.update(3.5, 1);
  }
});
