import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { unpackMesh, type MeshInfo } from './mesh';
import { toScreen } from './camera';
import { SETUP, viewFrom, type ShotName } from './shots';
import book from './shots.json';

const data = new Uint8Array(gunzipSync(readFileSync('public/about/rooms.bin')));

describe.each(Object.entries(book.shots))('mesh of %s', (name, shot) => {
  const info: MeshInfo = shot.mesh;
  const { corners, indices, torn } = unpackMesh(data, info, book.grid);

  it('has every corner and triangle the file promises', () => {
    expect(corners).toHaveLength(info.corners * 3);
    expect(indices.length / 3 + torn.length / 15).toBe(info.triangles);
  });

  it('reads its own part of the file and nothing of the next', () => {
    const next = Object.values(book.shots).map(({ mesh }) => mesh.at).filter((at) => at > info.at);
    expect(info.at + info.bits + info.corners * 2 + info.hem).toBe(next.length ? Math.min(...next) : data.length);
    const moved = new Set<string>();
    for (let i = 0; i < corners.length; i += 3) if ([0, 1].some((a) => Math.abs(corners[i + a]! * book.grid - Math.round(corners[i + a]! * book.grid)) > 0.01)) moved.add(`${corners[i]},${corners[i + 1]}`);
    expect(moved.size).toBeGreaterThan(info.hem * 0.5);
    expect(moved.size).toBeLessThanOrEqual(info.hem);
  });

  it('covers the whole picture once', () => {
    const area = (p: ArrayLike<number>, a: number, b: number, c: number): number =>
      Math.abs((p[b]! - p[a]!) * (p[c + 1]! - p[a + 1]!) - (p[c]! - p[a]!) * (p[b + 1]! - p[a + 1]!)) / 2;
    let sum = 0;
    for (let i = 0; i < indices.length; i += 3) sum += area(corners, indices[i]! * 3, indices[i + 1]! * 3, indices[i + 2]! * 3);
    for (let i = 0; i < torn.length; i += 15) sum += area(torn, i, i + 5, i + 10);
    expect(sum).toBeCloseTo(1, 5);
  });

  it('stays inside the room', () => {
    for (let i = 2; i < corners.length; i += 3) if (!(corners[i]! > 0.05 && corners[i]! < 8)) throw new Error(`corner ${i / 3} is ${corners[i]} m away`);
  });

  it('fills gaps with something on the far side', () => {
    for (let i = 0; i < torn.length; i += 15) {
      const far = Math.max(torn[i + 2]!, torn[i + 7]!, torn[i + 12]!);
      const close = Math.min(torn[i + 2]!, torn[i + 7]!, torn[i + 12]!);
      if (!(far / close > 1.07) || torn[i + 3]! < 0 || torn[i + 3]! > 1 || torn[i + 4]! < 0 || torn[i + 4]! > 1) throw new Error(`gap ${i / 15}`);
    }
  });

  it('reaches past every edge of the window wherever the camera leans', () => {
    const rim: number[][] = [];
    for (let i = 0; i < corners.length; i += 3) {
      const [u, v, z] = [corners[i]!, corners[i + 1]!, corners[i + 2]!];
      if (u && u < 1 && v && v < 1) continue;
      const x = (u - 0.5 + shot.shift[0]!) * 2 * shot.tan * z;
      const y = ((0.5 - v) / book.aspect + shot.shift[1]!) * 2 * shot.tan * z;
      rim.push([u, v, ...[0, 1, 2].map((a) => shot.pos[a]! + shot.right[a]! * x + shot.up[a]! * y - shot.back[a]! * z)]);
    }
    const open = SETUP[name as ShotName].framed ? 0.58 : 1;
    // Laptops, desktops, ultrawide, tablets; then phones, where the scene is a window above the text.
    const frames = [...[1.25, 1.5, 1.6, 1.78, 2.1, 2.4].map((a) => [a * open, false] as const), ...[0.75, 0.83, 1, 1.3].map((a) => [a, true] as const)];
    for (const [aspect, upright] of frames) for (const through of [0, 0.5, 1]) for (const [x, y] of [[-1, -1], [1, 1], [-1, 1], [1, -1]] as const) {
      const m = toScreen(viewFrom(name as ShotName, through, aspect, upright, { x, y }));
      for (const [u, v, px, py, pz] of rim) {
        const at = (r: number): number => m[r]! * px! + m[r + 4]! * py! + m[r + 8]! * pz! + m[r + 12]!;
        const [sx, sy] = [at(0) / at(3), at(1) / at(3)];
        const outside = (u === 0 && sx <= -1) || (u === 1 && sx >= 1) || (v === 0 && sy >= 1) || (v === 1 && sy <= -1);
        if (!outside) throw new Error(`(${u}, ${v}) shows at ${sx.toFixed(3)}, ${sy.toFixed(3)} in a ${aspect.toFixed(2)} window, through ${through}, lean ${x} ${y}`);
      }
    }
  });
});
