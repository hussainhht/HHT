/**
 * The shape of the room as one camera sees it. A square grid over the picture is halved into triangles again and again
 * where the surface is not flat; the file keeps only those yes/no answers and one distance per corner. Corners beside
 * the edge of a thing also say how far they moved, so that the edge is a clean line instead of the steps of the grid.
 * Written by 3d-source/about/pack.py, which splits in the same order.
 */
export interface MeshInfo { at: number; bits: number; corners: number; hem: number; triangles: number; near: number }

export interface Mesh {
  /** x and y across the picture (0–1), distance along the view. */
  corners: Float32Array;
  /** Triangles that lie on a surface. */
  indices: Uint16Array;
  /**
   * Triangles that bridge a gap between something near and something far, three corners each: x, y, distance, and the
   * spot on the far side whose colour belongs there once the camera has moved and the gap opens.
   */
  torn: Float32Array;
}

/** Corners further apart than this are not one surface. The same number as in pack.py. */
const TORN = 1.07;

export function unpackMesh(data: Uint8Array, { at, bits, corners: count, triangles: total, near }: MeshInfo, grid: number): Mesh {
  const side = grid + 1;
  const split = (n: number): boolean => ((data[at + (n >> 3)]! >> (7 - (n & 7))) & 1) === 1;
  const triangles = new Uint32Array(total * 3);
  const used = new Uint8Array(side * side);
  // Each entry: the two ends of the long side, then the right angle.
  const stack = [0, 0, grid, grid, grid, 0, grid, grid, 0, 0, 0, grid];
  let asked = 0;
  let made = 0;
  while (stack.length) {
    const cy = stack.pop()!, cx = stack.pop()!, by = stack.pop()!, bx = stack.pop()!, ay = stack.pop()!, ax = stack.pop()!;
    if (Math.abs(ax - cx) + Math.abs(ay - cy) > 1 && split(asked++)) {
      const mx = (ax + bx) >> 1, my = (ay + by) >> 1;
      stack.push(cx, cy, ax, ay, mx, my, bx, by, cx, cy, mx, my);
      continue;
    }
    for (const key of [ay * side + ax, by * side + bx, cy * side + cx]) {
      triangles[made++] = key;
      used[key] = 1;
    }
  }

  const corners = new Float32Array(count * 3);
  const order = new Uint16Array(side * side);
  let n = 0;
  let step = 0;
  for (let key = 0; key < used.length; key++) {
    if (!used[key]) continue;
    step = (step + data[at + bits + n]! + (data[at + bits + count + n]! << 8)) & 0xffff;
    corners[n * 3] = (key % side) / grid;
    corners[n * 3 + 1] = Math.floor(key / side) / grid;
    corners[n * 3 + 2] = 65535 / (Math.max(step, 1) * near);
    order[key] = n++;
  }

  const indices = new Uint16Array(made);
  const gaps: { three: number[]; x: number; y: number }[] = [];
  const hem = new Uint8Array(count);
  let whole = 0;
  type Three = [number, number, number];
  const place = (key: number): [number, number, number] => { const i = order[key]! * 3; return [corners[i]!, corners[i + 1]!, corners[i + 2]!]; };
  const isTorn = (three: Three): boolean => {
    const far = three.map((key) => place(key)[2]);
    return Math.max(...far) / Math.min(...far) > TORN;
  };
  const add = (three: Three, torn: boolean): void => {
    const [close, middle, away] = [...three].sort((a, b) => place(a)[2] - place(b)[2]) as Three;
    if (!torn) {
      indices.set([order[close]!, order[middle]!, order[away]!], whole);
      whole += 3;
      return;
    }
    // One step past the far corner, so the colour is clear of the edge of the thing in front.
    const [x, y] = [0, 1].map((axis) => Math.min(1, Math.max(0, 2 * place(away)[axis]! - place(close)[axis]!)));
    gaps.push({ three: [order[close]!, order[middle]!, order[away]!], x: x!, y: y! });
  };
  /** Torn halves of the smallest squares, waiting for the other half. */
  const halves = new Map<number, Three>();
  for (let i = 0; i < made; i += 3) {
    const [a, b, c] = triangles.subarray(i, i + 3) as unknown as Three;
    if (!isTorn([a, b, c])) { add([a, b, c], false); continue; }
    for (const key of [a, b, c]) hem[order[key]!] = 1;
    const square = Math.min(a, b, c) - (Math.min(a % side, b % side, c % side) < Math.min(a, b, c) % side ? 1 : 0);
    const other = halves.get(square);
    if (Math.abs(a - c) !== 1 && Math.abs(b - c) !== 1) add([a, b, c], true);
    else if (!other) halves.set(square, [a, b, c]);
    else {
      halves.delete(square);
      // Cut the square along its other diagonal if that leaves one half whole. Otherwise the edge of the thing gets a notch.
      const turned: Three[] = [[c, other[2], a], [c, other[2], b]];
      for (const three of turned.every(isTorn) ? [[a, b, c] as Three, other] : turned) add(three, isTorn(three));
    }
  }
  for (const three of halves.values()) add(three, true);
  let moved = at + bits + 2 * count;
  for (let i = 0; i < count; i++) {
    if (!hem[i]) continue;
    const move = data[moved++]!;
    corners[i * 3]! += ((move >> 4) - 7) / 7 / grid;
    corners[i * 3 + 1]! += ((move & 15) - 7) / 7 / grid;
  }
  const torn = gaps.flatMap(({ three, x, y }) => three.flatMap((i) => [corners[i * 3]!, corners[i * 3 + 1]!, corners[i * 3 + 2]!, x, y]));
  return { corners, indices: indices.slice(0, whole), torn: new Float32Array(torn) };
}
