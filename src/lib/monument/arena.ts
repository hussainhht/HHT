/**
 * Bombing Bad's desert arena. One complete match between four bots, exported from the game's own simulation
 * (arena.json), plays out among the 36 baked rocks; a van takes the road behind it as the visitor scrolls.
 */
import {
  AdditiveBlending, BoxGeometry, BufferGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, ShaderMaterial, SphereGeometry, Vector3, Vector4,
} from 'three';
import data from './arena.json';
import { clamp, monotone, smooth } from './curve';
import * as glsl from './glsl';
import { linear, type RGB } from './hours';
import type { Facts } from './model';
import { figureGeometry, Props, type Uniforms } from './props';

/**
 * Times in seconds. Cells count from the far left corner, row by row; positions are in cells. A bomb owned by nobody (-1)
 * is the game's bomb rain: it falls out of the sky and goes off as it lands.
 */
export interface Replay {
  length: number;
  flame: number;
  crates: [cell: number, gone: number][];
  bombs: [cell: number, placed: number, blows: number, owner: number, up: number, right: number, down: number, left: number][];
  players: { character: string; outAt: number; hits: number[]; path: [t: number, x: number, y: number][] }[];
}
export const REPLAY = data as unknown as Replay;

type Tint = readonly [string, number?];

/** Collects boxes, prisms and round parts, each with a colour of its own, into one geometry. */
class Model {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly tint: number[] = [];

  add(part: BufferGeometry, tint?: Tint): this {
    const g = part.index ? part.toNonIndexed() : part;
    const [r, gr, b] = tint ? linear(tint[0]) : [0, 0, 0];
    const p = g.getAttribute('position').array as Float32Array;
    this.position.push(...p);
    this.normal.push(...(g.getAttribute('normal').array as Float32Array));
    for (let i = 0; i < p.length; i += 3) this.tint.push(r, gr, b, tint ? (tint[1] ?? 1) : 0);
    if (g !== part) part.dispose();
    g.dispose();
    return this;
  }

  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, tint?: Tint): this {
    return this.add(new BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), tint);
  }

  /** A convex side view, counter-clockwise, pulled out to a width. */
  prism(side: readonly (readonly [number, number])[], half: number, tint: Tint): this {
    const position: number[] = [];
    const n = side.length;
    for (let i = 1; i < n - 1; i++) {
      const [a, b, c] = [side[0]!, side[i]!, side[i + 1]!];
      position.push(a[0], a[1], half, b[0], b[1], half, c[0], c[1], half);
      position.push(a[0], a[1], -half, c[0], c[1], -half, b[0], b[1], -half);
    }
    for (let i = 0; i < n; i++) {
      const [a, b] = [side[i]!, side[(i + 1) % n]!];
      position.push(a[0], a[1], half, a[0], a[1], -half, b[0], b[1], -half, a[0], a[1], half, b[0], b[1], -half, b[0], b[1], half);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(position, 3));
    g.computeVertexNormals();
    return this.add(g, tint);
  }

  build(): BufferGeometry {
    const out = new BufferGeometry();
    out.setAttribute('position', new Float32BufferAttribute(this.position, 3));
    out.setAttribute('normal', new Float32BufferAttribute(this.normal, 3));
    out.setAttribute('aTint', new Float32BufferAttribute(this.tint, 4));
    return out;
  }
}

/** One metre of crate: boards set back behind a frame, with a brace on every side, as drawn in the game. */
function crateGeometry(): BufferGeometry {
  const m = new Model();
  const dark: Tint = ['#6E431F', 0.62];
  m.box(-0.45, 0.45, 0.03, 0.95, -0.45, 0.45, dark);
  const w = 0.13;
  for (const [a, b] of [[-0.5, -0.5 + w], [0.5 - w, 0.5]] as const) {
    m.box(-0.5, 0.5, 0, w, a, b).box(-0.5, 0.5, 1 - w, 1, a, b);
    m.box(a, b, 0, w, -0.5, 0.5).box(a, b, 1 - w, 1, -0.5, 0.5);
    for (const [c, d] of [[-0.5, -0.5 + w], [0.5 - w, 0.5]] as const) m.box(a, b, w, 1 - w, c, d);
  }
  const brace = () => new BoxGeometry(1.08, 0.12, 0.05).rotateZ(Math.PI / 4);
  for (let i = 0; i < 4; i++) m.add(brace().translate(0, 0.5, 0.465).rotateY((i * Math.PI) / 2));
  m.add(brace().rotateX(-Math.PI / 2).translate(0, 0.965, 0));
  return m.build();
}

/** A pillow of fire, coloured like the game's: pale in the middle, orange, and red where it meets the sand. */
function flameGeometry(): BufferGeometry {
  const g = new SphereGeometry(1, 16, 9, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = g.getAttribute('position');
  const square = (v: number) => Math.sign(v) * Math.abs(v) ** 0.5;
  const [low, high] = [linear('#FF6A00'), linear('#FFE27A')];
  const tint: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    p.setXYZ(i, square(x) * 0.5, y ** 0.7, square(z) * 0.5);
    const k = 1 - smooth(0, 0.5, Math.hypot(x, z));
    tint.push(...low.map((c, j) => c + (high[j]! - c) * k), 1);
  }
  g.setAttribute('aTint', new Float32BufferAttribute(tint, 4));
  g.computeVertexNormals();
  return g;
}

function bombGeometry(): BufferGeometry {
  return new Model()
    .add(new SphereGeometry(0.5, 18, 14).translate(0, 0.5, 0), ['#15161B'])
    .add(new CylinderGeometry(0.505, 0.505, 0.09, 24, 1, true).translate(0, 0.46, 0), ['#F2C22E'])
    .add(new CylinderGeometry(0.13, 0.15, 0.14, 12).translate(0, 1.02, 0), ['#3A3C46'])
    .add(new CylinderGeometry(0.03, 0.03, 0.3, 6).rotateZ(-0.6).translate(0.09, 1.2, 0), ['#C9A36A'])
    .build();
}

/** The van from the game's desert, measured off its side view; it faces +x and is 7.6 m long. */
function vanGeometry(): BufferGeometry {
  const at = (px: number, py: number): [number, number] => [(px - 507) * 0.00796, (465 - py) * 0.00796];
  const side = (...points: [number, number][]) => points.map(([x, y]) => at(x, y));
  const W = 1.2;
  const [cream, olive, rust, glass, steel, black]: Tint[] = [['#CFB389'], ['#6B6A2E'], ['#8E3524'], ['#33566B'], ['#A79C95'], ['#1D1718']];
  const m = new Model()
    .prism(side([62, 420], [930, 420], [930, 338], [45, 338], [45, 402]), W, olive!)
    .prism(side([45, 340], [930, 340], [930, 304], [45, 304]), W + 0.01, rust!)
    .prism(side([45, 306], [860, 306], [860, 166], [50, 166]), W, cream!)
    .prism(side([858, 420], [972, 420], [978, 345], [974, 310], [950, 285], [858, 285]), W - 0.02, cream!)
    .prism(side([858, 290], [952, 290], [918, 166], [858, 166]), W - 0.04, glass!)
    .prism(side([45, 170], [918, 170], [910, 92], [884, 56], [78, 56], [52, 92]), W + 0.05, cream!)
    .prism(side([886, 422], [978, 422], [986, 398], [982, 374], [886, 376]), W + 0.03, steel!);
  const wide = (x0: number, x1: number, y0: number, y1: number, proud: number, tint: Tint) => {
    const [a, b] = [at(x0, y1), at(x1, y0)];
    m.box(a[0], b[0], a[1], b[1], -W - proud, W + proud, tint);
  };
  for (const [a, b] of [[93, 273], [343, 543], [691, 802]] as const) {
    wide(a, b, 198, 290, 0.02, black!);
    wide(a + 9, b - 9, 207, 281, 0.03, glass!);
  }
  wide(566, 667, 184, 416, 0.025, ['#DEC79F']);
  wide(586, 645, 208, 282, 0.035, glass!);
  for (const x of [268, 797]) wide(x - 62, x + 62, 352, 422, 0.012, black!);
  const lid = (x0: number, x1: number, h: number, half: number, tint: Tint) => {
    const [a, b] = [at(x0, 58), at(x1, 58)];
    m.box(a[0], b[0], a[1], a[1] + h, -half, half, tint);
  };
  lid(168, 292, 0.34, 0.5, ['#C9AE84']);
  lid(655, 793, 0.34, 0.5, ['#C9AE84']);
  lid(545, 602, 0.18, 0.28, steel!);
  m.add(new CylinderGeometry(0.17, 0.17, 0.5, 14).translate(at(408, 0)[0], at(0, 58)[1] + 0.2, 0.3), steel);
  m.add(new CylinderGeometry(0.17, 0.17, 0.62, 14).rotateZ(Math.PI / 2).translate(at(378, 0)[0], at(0, 58)[1] + 0.42, 0.3), steel);
  return m.build();
}

function wheelGeometry(): BufferGeometry {
  const m = new Model()
    .add(new CylinderGeometry(0.42, 0.42, 0.3, 24).rotateX(Math.PI / 2), ['#191517'])
    .add(new CylinderGeometry(0.21, 0.21, 0.33, 16).rotateX(Math.PI / 2), ['#B9ADA5']);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    m.add(new CylinderGeometry(0.035, 0.035, 0.35, 6).rotateX(Math.PI / 2).translate(Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0), ['#4A3A36']);
  }
  return m.build();
}

/** Four corners of a square: the target the game draws on the sand. */
function targetGeometry(): BufferGeometry {
  const m = new Model();
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      m.add(new BoxGeometry(0.3, 0.03, 0.06).translate(x * 0.33, 0, z * 0.45));
      m.add(new BoxGeometry(0.06, 0.03, 0.3).translate(x * 0.45, 0, z * 0.33));
    }
  }
  return m.build();
}

const COATS: Record<string, string> = { walter_white: '#F2BE22', jesse_s1: '#D3222A', hank: '#B7AE97', gus_fring: '#23262E' };
const SKIN: Record<string, string> = { walter_white: '#E2A885', jesse_s1: '#17161A', hank: '#D9A27F', gus_fring: '#6B4330' };
/** The road crossing, in section units: in from the left as the plate opens, gone behind the right wall as it closes. */
const ROUTE = monotone([6.72, 7.02, 7.5, 7.82], [-18.6, -8.6, 6.4, 18.6]);

/** The most cells on fire and the most bombs shown at once, the visitor's included. */
export const FIRES = 90;
export const BOMBS = 14;
/** Bombs that can be on their way down together. */
const RAIN = 4;

export function createArena(facts: Facts, shared: Uniforms, depth: ShaderMaterial, replay: Replay = REPLAY) {
  const { x: X, y: Y, tile: T, n: N, z: FLOOR, road } = facts.arena;
  const group = new Group();
  const shadows = new Group();
  const make = (geometry: BufferGeometry, count: number, ambient: [number, number, number], cast = true): Props => {
    const props = new Props(geometry, count, shared, ambient, depth);
    group.add(props.mesh);
    if (cast) shadows.add(props.shadow);
    return props;
  };
  const warm: [number, number, number] = [0.42, 0.24, 0.16];
  const crates = make(crateGeometry(), replay.crates.length, warm);
  const bombs = make(bombGeometry(), BOMBS, warm);
  const sparks = make(new SphereGeometry(0.5, 8, 6), BOMBS, warm, false);
  const flames = make(flameGeometry(), FIRES, warm, false);
  const people = replay.players.length;
  const body = figureGeometry();
  const bodies = make(body, people, warm);
  const heads = make(new SphereGeometry(0.15, 14, 10).scale(0.95, 1.12, 1).translate(0, 1.66, 0), people, warm);
  const van = make(vanGeometry(), 1, [0.16, 0.1, 0.07]);
  const wheels = make(wheelGeometry(), 4, warm);
  const lenses = make(new BoxGeometry(0.1, 0.3, 0.42), 4, warm, false);
  const target = make(targetGeometry(), 1 + RAIN, warm, false);

  const wood = linear('#CF9554');
  const beam = { value: 0 };
  const beams = new Mesh(new BufferGeometry(), new ShaderMaterial({
    vertexShader: glsl.beamVertex, fragmentShader: glsl.beamFragment, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { ...shared, uBeam: beam },
  }));
  const REACH = 13;
  beams.geometry.setAttribute('position', new Float32BufferAttribute([0, 0.16, 0, 0, -0.16, 0, REACH, 1.5, 0, REACH, -0.95, 0, 0, 0, 0.9, 0, 0, -0.9, REACH, -0.3, 2.8, REACH, -0.3, -2.8], 3));
  beams.geometry.setAttribute('uv', new Float32BufferAttribute([0, 1, 0, 0, 1, 1, 1, 0, 0, 1, 0, 0, 1, 1, 1, 0], 2));
  beams.geometry.setIndex([0, 1, 2, 2, 1, 3, 4, 5, 6, 6, 5, 7]);
  beams.frustumCulled = false;
  beams.renderOrder = 900;
  group.add(beams);

  const px = (column: number) => X + column * T;
  const pz = (row: number) => -(Y + (N - row) * T);
  const column = (cell: number) => cell % N;
  const row = (cell: number) => Math.floor(cell / N);
  const rock = (c: number, r: number) => c % 2 === 1 && r % 2 === 1;
  const inside = (c: number, r: number) => c >= 0 && r >= 0 && c < N && r < N;
  const crateAt = new Map(replay.crates.map(([cell], i) => [cell, i]));
  const jolt = new Float32Array(replay.crates.length);
  const turns = new Float32Array(people);

  const lit = replay.bombs.find((b) => b[3] >= 0)!;
  const FUSE = lit[2] - lit[1];
  const WARNING = 1.5; // how long the game marks the spot before a bomb rains on it
  const FALL = 0.62;
  const HOLD = 4;
  const RESET = 1.6;
  let clock = Math.min(9, replay.length / 3); // the visitor arrives in the middle of the match
  let now = 0;
  let aimed = -1;
  let ring = 0;
  /** Bombs the visitor drops. They light the court but leave the recorded match alone. */
  const mine: { cell: number; at: number; arms: number[] | null }[] = [];

  const light = { at: new Vector4(0, 2, 0, 12), color: new Vector3(1, 0.42, 0.13), level: 0 };
  const FIRE: RGB = [1, 0.42, 0.13];
  const LAMP: RGB = [1, 0.72, 0.4];

  const whereabouts = (path: Replay['players'][number]['path'], t: number): [number, number, number, number] => {
    let i = 0;
    while (i < path.length - 2 && t >= path[i + 1]![0]) i++;
    const a = path[i]!;
    const b = path[i + 1] ?? a;
    const k = b[0] > a[0] ? clamp((t - a[0]) / (b[0] - a[0])) : 1;
    return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, k < 1 ? b[1] - a[1] : 0, k < 1 ? b[2] - a[2] : 0];
  };

  function cellAt(x: number, z: number): number {
    const c = Math.floor((x - X) / T);
    const r = N - 1 - Math.floor((-z - Y) / T);
    return inside(c, r) && !rock(c, r) ? r * N + c : -1;
  }
  const standing = (cell: number): boolean => {
    const i = crateAt.get(cell);
    return i !== undefined && (replay.crates[i]![1] < 0 || clock < replay.crates[i]![1]);
  };
  /** The game's rule: a flame stops at a rock, and at the first crate it reaches. */
  function arms(cell: number): number[] {
    return [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([dc, dr]) => {
      let n = 0;
      while (n < 2) {
        const c = column(cell) + dc! * (n + 1);
        const r = row(cell) + dr! * (n + 1);
        if (!inside(c, r) || rock(c, r)) break;
        n++;
        const i = crateAt.get(r * N + c);
        if (i !== undefined && standing(r * N + c)) { jolt[i] = 1; break; }
      }
      return n;
    });
  }

  return {
    group, shadows, light,
    /** The cell under the pointer. */
    aim(p: { x: number; z: number } | null) { aimed = p ? cellAt(p.x, p.z) : -1; },
    drop(x: number, z: number) {
      const cell = cellAt(x, z);
      if (cell < 0 || standing(cell) || mine.length > 3 || mine.some((b) => b.cell === cell && !b.arms)) return;
      mine.push({ cell, at: now, arms: null });
    },
    update(dt: number, lamps: number, t: number) {
      now += dt;
      clock += dt;
      if (clock > replay.length + HOLD + RESET) clock = 0;
      const back = smooth(replay.length + HOLD, replay.length + HOLD + RESET, clock);
      const over = back > 0;

      /* crates */
      replay.crates.forEach(([cell, gone], i) => {
        const c = column(cell);
        const r = row(cell);
        const age = gone < 0 ? -1 : clock - gone;
        const lost = age < 0 ? 0 : smooth(0, 0.3, age) * (1 - smooth(0, 0.35, back * 1.35 - (c + r) / (2 * N)));
        const s = T * 0.9 * (1 - lost);
        jolt[i] = jolt[i]! * Math.exp(-dt * 6);
        const flash = (age >= 0 && age < 0.6 && !over ? Math.exp(-age * 9) : 0) + jolt[i]! * 0.5;
        crates.set(i, px(c + 0.5), FLOOR + jolt[i]! * 0.12, pz(r + 0.5), s || 1e-4, (s || 1e-4) * 0.86, s || 1e-4, Math.sin(cell * 7.7) * 0.03);
        crates.paint(i, wood[0] + flash, wood[1] + flash * 0.45, wood[2] + flash * 0.1, flash * 1.4, 1);
      });

      /* bombs and what they set off */
      let b = 0;
      let f = 0;
      let falling = 0;
      light.level = 0;
      const fuse = (cell: number, burnt: number, up = 0) => {
        if (b >= BOMBS) return;
        const grow = up ? 1.1 : smooth(0, 0.16, burnt) * (1 + 0.07 * Math.sin(burnt * (7 + burnt * 3)));
        const s = 1.16 * grow;
        const x = px(column(cell) + 0.5);
        const z = pz(row(cell) + 0.5);
        bombs.set(b, x, FLOOR + up, z, s, s, s, 0.5);
        const flick = 0.2 + 0.12 * Math.sin(now * 47 + cell);
        sparks.set(b, x + 0.17 * s, FLOOR + up + 1.36 * s, z - 0.09 * s, flick, flick, flick);
        sparks.paint(b, 1, 0.6, 0.16, 1.7, -1);
        b++;
      };
      const burn = (cell: number, reach: readonly number[], age: number) => {
        const glow = Math.exp(-age * 3) * smooth(replay.flame + 0.35, replay.flame, age);
        if (glow > light.level) {
          light.level = glow;
          light.at.set(px(column(cell) + 0.5), 1.9, pz(row(cell) + 0.5), 12);
        }
        const tongue = (c: number, r: number, d: number) => {
          if (f >= FIRES) return;
          const a = age - d * 0.035;
          const s = smooth(0, 0.09, a) * (1 - smooth(replay.flame - 0.16, replay.flame + 0.06, a));
          if (s <= 0) return;
          const lick = 0.9 + 0.1 * Math.sin(now * 23 + c * 5 + r * 3);
          flames.set(f, px(c + 0.5), FLOOR, pz(r + 0.5), T * (0.72 + 0.32 * s), (0.25 + 1.05 * s) * lick * (d ? 0.86 : 1.15), T * (0.72 + 0.32 * s));
          flames.paint(f, 1, 0.5, 0.1, 0.75 + 0.75 * s, -1);
          f++;
        };
        tongue(column(cell), row(cell), 0);
        [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([dc, dr], k) => {
          for (let d = 1; d <= reach[k]!; d++) tongue(column(cell) + dc! * d, row(cell) + dr! * d, d);
        });
      };
      for (const [cell, placed, blows, owner, ...reach] of replay.bombs) {
        const left = blows - clock;
        if (left < -replay.flame - 0.4 || over) continue;
        if (owner < 0 && left > 0) {
          if (left > WARNING || falling >= RAIN) continue;
          const pulse = 1 + 0.12 * Math.sin(clock * 14);
          target.set(++falling, px(column(cell) + 0.5), FLOOR + 0.05, pz(row(cell) + 0.5), T * pulse, 1, T * pulse);
          target.paint(falling, 1, 0.16, 0.08, 1.5, -1);
          if (left < FALL) fuse(cell, 0, 26 * (left / FALL) ** 1.2 + 0.001);
          continue;
        }
        if (clock < placed) continue;
        if (left > 0) fuse(cell, clock - placed);
        else burn(cell, reach, -left);
      }
      for (let i = falling; i < RAIN; i++) target.set(i + 1, 0, -50, 0, 1e-4, 1e-4, 1e-4);
      for (let i = mine.length - 1; i >= 0; i--) {
        const bomb = mine[i]!;
        const age = now - bomb.at - FUSE;
        if (age < 0) { fuse(bomb.cell, now - bomb.at); continue; }
        bomb.arms ??= arms(bomb.cell);
        if (age > replay.flame + 0.4) mine.splice(i, 1);
        else burn(bomb.cell, bomb.arms, age);
      }
      for (let i = b; i < BOMBS; i++) { bombs.set(i, 0, -50, 0, 1e-4, 1e-4, 1e-4); sparks.set(i, 0, -50, 0, 1e-4, 1e-4, 1e-4); }
      for (let i = f; i < FIRES; i++) flames.set(i, 0, -50, 0, 1e-4, 1e-4, 1e-4);

      /* the four players */
      replay.players.forEach((player, i) => {
        const [x, y, dx, dy] = whereabouts(player.path, over ? 0 : Math.min(clock, replay.length));
        const moving = Math.abs(dx) + Math.abs(dy) > 0.02;
        if (moving) {
          let d = Math.atan2(dx, dy) - turns[i]!;
          d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
          turns[i] = turns[i]! + d * (1 - Math.exp(-dt * 12));
        }
        const here = over ? back : player.outAt >= 0 ? 1 - smooth(player.outAt, player.outAt + 0.45, clock) : 1;
        const hurt = Math.max(0, ...player.hits.map((h) => (clock >= h && clock < h + 1 ? Math.exp(-(clock - h) * 4) : 0)));
        const k = Math.max(1e-4, here) * 0.98;
        const step = moving ? Math.abs(Math.sin(clock * 9 + i)) * 0.07 : 0;
        const coat = linear(COATS[player.character] ?? '#23262E');
        const skin = linear(SKIN[player.character] ?? '#E2A885');
        for (const [props, c] of [[bodies, coat], [heads, skin]] as const) {
          props.set(i, px(x), FLOOR + step, pz(y), k * 1.12, k, k * 1.12, turns[i]!);
          props.paint(i, c[0] + hurt, c[1] + hurt * 0.4, c[2] + hurt * 0.1, 0.05 + hurt);
        }
      });

      /* the van */
      const x = ROUTE(t);
      const z = -(road[0] + road[1]) / 2;
      const sway = Math.sin(x * 2.1) * 0.012;
      van.set(0, x, road[2] + 0.03 + sway, z, 1, 1, 1);
      const spin = -(x / 0.42) % (Math.PI * 2);
      [[-1.9, 1.09], [2.31, 1.09], [-1.9, -1.09], [2.31, -1.09]].forEach(([dx, dz], i) => {
        wheels.set(i, x + dx!, road[2] + 0.42, z + dz!, 1, 1, 1);
        wheels.roll(i, spin);
      });
      for (const [i, dz] of [-0.8, 0.8].entries()) {
        lenses.set(i, x + 3.72, road[2] + 0.98, z + dz, 1, 1, 1);
        lenses.paint(i, 1, 0.74, 0.36, 0.5 + 2.6 * lamps);
        lenses.set(i + 2, x - 3.69, road[2] + 1.1, z + dz * 1.2, 0.6, 0.9, 0.5);
        lenses.paint(i + 2, 0.85, 0.05, 0.04, 0.3 + 1.2 * lamps);
      }
      beams.position.set(x + 3.8, road[2] + 0.98, z);
      beam.value = clamp(lamps * 1.1 - 0.25) * 0.34;
      beams.visible = beam.value > 0.01;
      if (light.level > 0.03) light.color.set(...FIRE).multiplyScalar(3.4);
      else if (lamps > 0.05) {
        light.level = 0.55 * lamps;
        light.at.set(x + 6.4, 1.1, z, 6);
        light.color.set(...LAMP);
      }

      ring += ((aimed >= 0 ? 1 : 0) - ring) * (1 - Math.exp(-dt * 14));
      if (aimed >= 0) target.set(0, px(column(aimed) + 0.5), FLOOR + (standing(aimed) ? T * 0.8 : 0.05), pz(row(aimed) + 0.5), T, 1, T);
      else if (ring < 0.05) target.set(0, 0, -50, 0, 1e-4, 1e-4, 1e-4);
      target.paint(0, 1, 0.75, 0.2, 1.3 * ring, -1);

      for (const props of [crates, bombs, sparks, flames, bodies, heads, van, wheels, lenses, target]) props.flush();
    },
  };
}
