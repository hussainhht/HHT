import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Matrix4, ShaderMaterial, Vector3, type InstancedMesh } from 'three';
import { describe, expect, it } from 'vitest';
import { BOMBS, createArena, FIRES, REPLAY } from './arena';
import type { Facts } from './model';

const packed = gunzipSync(readFileSync('public/monument/monument.bin'));
const { facts } = JSON.parse(packed.toString('utf8', 4, 4 + packed.readUInt32LE(0))) as { facts: Facts };
const N = facts.arena.n;
const at = (cell: number) => [cell % N, Math.floor(cell / N)] as const;
const rock = (c: number, r: number) => c % 2 === 1 && r % 2 === 1;
const covered = ([cell, , , , up, right, down, left]: (typeof REPLAY.bombs)[number]) => {
  const [c, r] = at(cell);
  const cells = [[c, r]];
  for (let i = 1; i <= up; i++) cells.push([c, r - i]);
  for (let i = 1; i <= right; i++) cells.push([c + i, r]);
  for (let i = 1; i <= down; i++) cells.push([c, r + i]);
  for (let i = 1; i <= left; i++) cells.push([c - i, r]);
  return cells as [number, number][];
};

describe('the recorded match', () => {
  it('fits the court: 13 by 13 cells, of which 36 are rocks', () => {
    expect(N).toBe(13);
    expect(Array.from({ length: N * N }, (_, i) => at(i)).filter(([c, r]) => rock(c, r))).toHaveLength(36);
    const crates = REPLAY.crates.map(([cell]) => cell);
    expect(new Set(crates).size).toBe(crates.length);
    for (const cell of crates) expect(rock(...at(cell))).toBe(false);
  });

  it('never burns a rock, and every lost crate was reached by a flame', () => {
    for (const bomb of REPLAY.bombs) {
      if (bomb[3] < 0) expect(bomb[2]).toBe(bomb[1]); // bomb rain goes off as it lands
      else expect(bomb[2] - bomb[1]).toBeGreaterThan(0);
      for (const [c, r] of covered(bomb)) {
        expect(c >= 0 && r >= 0 && c < N && r < N && !rock(c, r), `bomb at ${bomb[0]}, ${bomb[1]} s`).toBe(true);
      }
    }
    for (const [cell, gone] of REPLAY.crates) {
      if (gone < 0) continue;
      const [c, r] = at(cell);
      const near = REPLAY.bombs.filter((b) => gone >= b[2] - 0.05 && gone <= b[2] + REPLAY.flame + 0.05);
      expect(near.some((b) => covered(b).some(([x, y]) => x === c && y === r)), `crate ${cell} at ${gone} s`).toBe(true);
    }
  });

  it('follows four players who stay on the court', () => {
    expect(REPLAY.players).toHaveLength(4);
    for (const { path } of REPLAY.players) {
      path.forEach(([t, x, y], i) => {
        expect(t).toBeGreaterThanOrEqual(i ? path[i - 1]![0] : 0);
        expect(Math.min(x, y)).toBeGreaterThanOrEqual(0);
        expect(Math.max(x, y)).toBeLessThanOrEqual(N);
      });
    }
  });

  it('never needs more flames or bombs than are kept ready', () => {
    for (let t = 0; t < REPLAY.length + 2; t += 0.05) {
      const live = REPLAY.bombs.filter((b) => t >= (b[3] < 0 ? b[2] - 0.62 : b[1]) && t < b[2]).length;
      const fire = REPLAY.bombs.filter((b) => t >= b[2] && t < b[2] + REPLAY.flame + 0.1).reduce((n, b) => n + covered(b).length, 0);
      expect(live + 4, `bombs at ${t.toFixed(2)} s`).toBeLessThanOrEqual(BOMBS);
      expect(fire + 9, `flames at ${t.toFixed(2)} s`).toBeLessThanOrEqual(FIRES);
    }
  });
});

describe('the court', () => {
  const make = () => createArena(facts, {}, new ShaderMaterial());
  const meshes = (arena: ReturnType<typeof make>) => arena.group.children.filter((m) => (m as InstancedMesh).isInstancedMesh) as InstancedMesh[];
  const m = new Matrix4();
  /** Instances of a mesh that stand on the court rather than in storage under the sea. */
  const shown = (mesh: InstancedMesh) => Array.from({ length: mesh.count }, (_, i) => {
    mesh.getMatrixAt(i, m);
    return new Vector3().setFromMatrixPosition(m);
  }).filter((p) => p.y > -10);

  it('plays the whole match and starts it again without a broken matrix', () => {
    const arena = make();
    for (let t = 0; t < REPLAY.length + 12; t += 0.09) {
      arena.update(0.09, 1, 7.2);
      for (const mesh of meshes(arena)) expect(mesh.instanceMatrix.array.every(Number.isFinite)).toBe(true);
      expect(Number.isFinite(arena.light.level + arena.light.at.x)).toBe(true);
    }
  });

  it('lets a visitor drop a bomb on open sand but not on a rock', () => {
    const arena = make();
    const { x, y, tile } = facts.arena;
    const spot = (c: number, r: number) => [x + (c + 0.5) * tile, -(y + (N - r - 0.5) * tile)] as const;
    arena.update(0.01, 1, 7.2);
    const bombs = meshes(arena)[1]!;
    const before = shown(bombs).length;
    arena.drop(...spot(1, 1));
    arena.update(0.01, 1, 7.2);
    expect(shown(bombs)).toHaveLength(before);
    const open = Array.from({ length: N * N }, (_, i) => i).find((cell) => !rock(...at(cell)) && !REPLAY.crates.some(([c]) => c === cell))!;
    arena.drop(...spot(...at(open)));
    arena.drop(...spot(...at(open))); // one bomb to a cell
    arena.update(0.01, 1, 7.2);
    expect(shown(bombs)).toHaveLength(before + 1);
  });

  it('drives the van from left to right with the scroll', () => {
    const arena = make();
    const van = meshes(arena)[6]!;
    const xs = [6.5, 7.02, 7.2, 7.5, 7.9].map((t) => { arena.update(0.01, 1, t); return shown(van)[0]!.x; });
    expect(xs).toEqual([...xs].sort((a, b) => a - b));
    expect(xs[0]).toBeLessThan(-14);
    expect(xs.at(-1)).toBeGreaterThan(14);
  });
});
