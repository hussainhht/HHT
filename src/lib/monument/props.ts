/** What stands in each room. Every count and move comes from the project it represents. */
import {
  BoxGeometry, BufferGeometry, CylinderGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedMesh,
  LatheGeometry, Matrix4, Mesh, PlaneGeometry, Quaternion, ShaderMaterial, SphereGeometry, TorusGeometry, Vector2, Vector3,
  AdditiveBlending, type IUniform, type Texture,
} from 'three';
import * as glsl from './glsl';
import { clamp, smooth } from './curve';
import { linear } from './hours';
import type { Facts } from './model';

export type Uniforms = Record<string, IUniform>;
/** A finished Filler match: for every cell of the board, who took it and on which turn. */
export interface Match { turns: number; owner: number[]; turn: number[] }

const m4 = new Matrix4();
const m5 = new Matrix4();
const q0 = new Quaternion();
const v0 = new Vector3();
const s0 = new Vector3();
/** Deterministic jitter, so the building looks the same on every visit. */
const rnd = (i: number, salt = 0): number => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Instanced props share one program; each keeps its own albedo and glow. */
export class Props {
  readonly mesh: InstancedMesh;
  readonly shadow: InstancedMesh;
  readonly albedo: InstancedBufferAttribute;
  readonly glow: InstancedBufferAttribute;

  constructor(geometry: BufferGeometry, readonly count: number, shared: Uniforms, ambient: [number, number, number], depth: ShaderMaterial) {
    this.albedo = new InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
    this.glow = new InstancedBufferAttribute(new Float32Array(count * 2).fill(1), 2).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
    geometry.setAttribute('aAlbedo', this.albedo);
    geometry.setAttribute('aGlow', this.glow);
    const material = new ShaderMaterial({
      vertexShader: glsl.propVertex, fragmentShader: glsl.propFragment, side: DoubleSide, uniforms: { ...shared, uAmbient: { value: new Vector3(...ambient) } },
    });
    Object.assign(material.defaultAttributeValues, { aTint: [0, 0, 0, 0] }); // geometry without a colour of its own
    this.mesh = new InstancedMesh(geometry, material, count);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.shadow = new InstancedMesh(geometry, depth, count);
    this.shadow.instanceMatrix = this.mesh.instanceMatrix;
    this.shadow.frustumCulled = false;
  }

  set(i: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, turn = 0): void {
    q0.setFromAxisAngle(v0.set(0, 1, 0), turn);
    this.mesh.setMatrixAt(i, m4.compose(v0.set(x, y, z), q0, s0.set(sx, sy, sz)));
  }

  /** Turns an instance that is already placed about its own z axis: a wheel. */
  roll(i: number, angle: number): void {
    this.mesh.getMatrixAt(i, m4);
    this.mesh.setMatrixAt(i, m4.multiply(m5.makeRotationZ(angle)));
  }

  paint(i: number, r: number, g: number, b: number, glow = 0, sky = 1): void {
    this.albedo.setXYZ(i, r, g, b);
    this.glow.setXY(i, glow, sky);
  }

  flush(): void {
    this.mesh.instanceMatrix.needsUpdate = true;
    this.albedo.needsUpdate = true;
    this.glow.needsUpdate = true;
  }
}

function merge(parts: BufferGeometry[]): BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  for (const part of parts) {
    const g = part.index ? part.toNonIndexed() : part;
    position.push(...(g.getAttribute('position').array as Float32Array));
    normal.push(...(g.getAttribute('normal').array as Float32Array));
    part.dispose();
    if (g !== part) g.dispose();
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new Float32BufferAttribute(position, 3));
  out.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  return out;
}

/** One person in a long coat, 1.78 m. They give every room its size. */
export function figureGeometry(): BufferGeometry {
  const coat = new LatheGeometry(
    [[0, 0.5], [0.2, 0.5], [0.23, 0.56], [0.19, 0.95], [0.2, 1.2], [0.225, 1.38], [0.19, 1.47], [0.08, 1.52], [0.06, 1.58], [0, 1.58]].map(([x, y]) => new Vector2(x, y)),
    18,
  ).scale(1, 1, 0.68);
  const head = new SphereGeometry(0.105, 14, 12).scale(0.92, 1.18, 1).translate(0, 1.66, 0.01);
  const limb = (x: number, top: number, bottom: number, r0: number, r1: number, z: number, lean: number) =>
    new CylinderGeometry(r0, r1, top - bottom, 10).rotateX(lean).translate(x, (top + bottom) / 2, z);
  return merge([
    coat, head,
    limb(-0.085, 0.56, 0, 0.085, 0.06, 0.05, 0.07), limb(0.085, 0.56, 0, 0.085, 0.06, -0.05, -0.07),
    limb(-0.235, 1.42, 0.8, 0.06, 0.045, 0.02, -0.06), limb(0.235, 1.42, 0.8, 0.06, 0.045, -0.02, 0.06),
    new BoxGeometry(0.1, 0.07, 0.25).translate(-0.085, 0.035, -0.03), new BoxGeometry(0.1, 0.07, 0.25).translate(0.085, 0.035, -0.13),
  ]);
}

/** Where the visitor's companion stands: always a little ahead, looking at the work. (x, floor, y in plan, turn) */
const PEOPLE: [number, number, number, number][] = [
  [-4.4, 0.4, -24, 0], [-5.6, 0.42, 38.4, -1.2], [-10.6, 0.4, 62.5, -1.1], [-13.5, 9, 97, -1.6], [0.9, 0.4, 141.6, 0.2], [-3.9, 0.4, 187.4, 0], [-4.6, 0.4, 187.7, -0.12], [-6.4, 0.4, 220, -0.3], [0.8, 0.4, 287, 0],
];

export function createPeople(shared: Uniforms, depth: ShaderMaterial): Props {
  const props = new Props(figureGeometry(), PEOPLE.length, shared, [0.3, 0.2, 0.14], depth);
  PEOPLE.forEach(([x, y, fwd, turn], i) => {
    props.set(i, x, y, -fwd, 1, 1, 1, turn);
    props.paint(i, 0.013, 0.009, 0.01);
  });
  props.flush();
  return props;
}

/* ── Spatial Network: the eight planets that recolour its interface ── */
const PLANETS = [
  { a: '#69aef0', b: '#123a63', c: '#c3e2ff', kind: 2, r: 1.95, orbit: 0 }, // Earth
  { a: '#b7c0ca', b: '#59636f', c: '#d7dde4', kind: 0, r: 0.2, orbit: 3.2 }, // Mercury
  { a: '#dfb46a', b: '#876126', c: '#f0cd8c', kind: 1, r: 0.32, orbit: 3.8 }, // Venus
  { a: '#d8794e', b: '#883e26', c: '#ed9a72', kind: 0, r: 0.26, orbit: 4.4 }, // Mars
  { a: '#c7a27c', b: '#755334', c: '#dec19f', kind: 1, r: 0.66, orbit: 5.2 }, // Jupiter
  { a: '#d8c188', b: '#7b6735', c: '#ead9aa', kind: 1, r: 0.52, orbit: 6.1 }, // Saturn
  { a: '#6fcfd3', b: '#287780', c: '#99e3e4', kind: 1, r: 0.38, orbit: 6.9 }, // Uranus
  { a: '#e5a13c', b: '#925713', c: '#f2bd65', kind: 1, r: 0.4, orbit: 7.6 }, // the Sun is a theme too
] as const;

export function createPlanets(facts: Facts, shared: Uniforms) {
  const group = new Group();
  const tilt = new Group();
  tilt.rotation.set(0.36, 0, -0.2);
  group.position.set(...facts.planet);
  group.add(tilt);
  const sphere = new SphereGeometry(1, 56, 40);
  const small = new SphereGeometry(1, 28, 20);
  const self = { value: 1 };
  const vec = (hex: string) => new Vector3(...linear(hex));
  const bodies = PLANETS.map((p, i) => {
    const material = new ShaderMaterial({
      vertexShader: glsl.planetVertex, fragmentShader: glsl.planetFragment,
      uniforms: { ...shared, uA: { value: vec(p.a) }, uB: { value: vec(p.b) }, uC: { value: vec(p.c) }, uKind: { value: p.kind }, uSeed: { value: 3.1 + i * 7.7 }, uSelf: self },
    });
    const mesh = new Mesh(i === 0 ? sphere : small, material);
    mesh.scale.setScalar(p.r);
    mesh.frustumCulled = false;
    (i === 0 ? group : tilt).add(mesh);
    return mesh;
  });
  const wireMat = new ShaderMaterial({
    vertexShader: glsl.paneVertex, fragmentShader: glsl.paneFragment,
    uniforms: { ...shared, uColor: { value: new Vector3(0.62, 0.42, 0.33) }, uLevel: self, uPicture: { value: 0 }, uMap: { value: null } },
  });
  const wires = PLANETS.slice(1).map((p) => {
    const ring = new Mesh(new TorusGeometry(p.orbit, 0.009, 5, 160).rotateX(Math.PI / 2), wireMat);
    ring.frustumCulled = false;
    tilt.add(ring);
    return ring;
  });
  let spin = 0;
  let push = 0;
  return {
    group, bodies, wires,
    /** A pointer sweep spins the system; it always coasts back to its own pace. */
    nudge(v: number) { push = clamp(push + v, -3, 3); },
    update(dt: number, level: number) {
      push *= Math.exp(-dt * 1.4);
      spin += dt * (0.12 + push);
      self.value = level;
      PLANETS.forEach((p, i) => {
        const body = bodies[i]!;
        body.rotation.y = spin * (i === 0 ? 0.45 : 1.4);
        if (i === 0) return;
        const a = i * 2.399 + (spin * 3.4) / p.orbit ** 0.9;
        body.position.set(Math.cos(a) * p.orbit, 0, Math.sin(a) * p.orbit);
      });
    },
  };
}

/* ── GridDominion: a real match, replayed on the floor ── */
export function createBoard(facts: Facts, match: Match, shared: Uniforms, depth: ShaderMaterial) {
  const { x, y, tile, cols, rows, z } = facts.board;
  const geometry = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const props = new Props(geometry, cols * rows, shared, [0.34, 0.2, 0.15], depth);
  const tones = [linear('#8A4038'), linear('#3C92D6'), linear('#E27482')] as const;
  const fresh = [1, 1, 1] as const;
  const rise = new Float32Array(cols * rows);
  const bump = new Float32Array(cols * rows);
  let clock = 9; // the visitor arrives in the middle of the game
  const HOLD = 5;
  const PACE = 5.5; // turns a second
  const length = match.turns / PACE;
  return {
    props,
    hover(px: number, pz: number) {
      for (let i = 0; i < rise.length; i++) {
        const cx = x + ((i % cols) + 0.5) * tile;
        const cz = -(y + (rows - 1 - Math.floor(i / cols) + 0.5) * tile);
        const d2 = (cx - px) ** 2 + (cz - pz) ** 2;
        if (d2 < 9) bump[i] = Math.max(bump[i]!, Math.exp(-d2 / 2.4) * 0.5);
      }
    },
    update(dt: number, lamps: number) {
      clock += dt;
      if (clock > length + HOLD + 1.6) clock = 0;
      const now = clock * PACE;
      const reset = smooth(length + HOLD, length + HOLD + 1.4, clock);
      for (let i = 0; i < rise.length; i++) {
        const owner = match.owner[i]!;
        const col = i % cols;
        const row = Math.floor(i / cols);
        const age = owner ? now - match.turn[i]! : -1;
        const on = age >= 0 && reset < (col + row) / (cols + rows) + 0.02;
        rise[i] = rise[i]! + ((on ? 1 : 0) - rise[i]!) * (1 - Math.exp(-dt * 7));
        bump[i] = bump[i]! * Math.exp(-dt * 3);
        const k = rise[i]!;
        const h = 0.4 + k * 0.5 + bump[i]!;
        props.set(i, x + (col + 0.5) * tile, z, -(y + (rows - 1 - row + 0.5) * tile), tile * 0.955, h, tile * 0.955);
        const flash = on ? Math.exp(-age * 0.55) * 0.6 : 0;
        const a = tones[0];
        const b = tones[owner as 0 | 1 | 2] ?? tones[0];
        props.paint(
          i,
          a[0] + (b[0] - a[0]) * k + (fresh[0] - b[0]) * flash, a[1] + (b[1] - a[1]) * k + (fresh[1] - b[1]) * flash, a[2] + (b[2] - a[2]) * k + (fresh[2] - b[2]) * flash,
          k * (0.06 + 0.2 * lamps) + flash * 0.6, 0.9,
        );
      }
      props.flush();
    },
  };
}

/* ── Guidely: 386 documents; every question brings out the three best ── */
export function createDocuments(facts: Facts, shared: Uniforms, depth: ShaderMaterial) {
  const { slots, y, depth: deep } = facts.library;
  const geometry = new BoxGeometry(1, 1, 1).translate(0, 0, -0.5);
  const props = new Props(geometry, slots.length, shared, [0.62, 0.36, 0.2], depth);
  const pull = new Float32Array(slots.length);
  const hover = new Float32Array(slots.length);
  const paper = ['#EDE3D6', '#E2D3C2', '#F3ECE2', '#D9C6B4', '#EADCCB', '#C9A894', '#8E2A25', '#2A1C1D'].map(linear);
  const spec = slots.map((_, i) => {
    const r = rnd(i, 1);
    const tone: number = r < 0.8 ? Math.floor(rnd(i, 2) * 5) : r < 0.9 ? 5 : r < 0.96 ? 6 : 7;
    return { w: 0.5 + rnd(i, 3) * 0.3, h: 0.5 + rnd(i, 4) * 0.27, back: 0.16 + rnd(i, 5) * 0.2, tone: paper[tone]! };
  });
  let clock = 0;
  let round = 0;
  let chosen: number[] = [];
  const center = new Vector3();
  const visible = new Set(slots.flatMap(([x, z], i) => x < 1 && z > 4.4 && z < 14 ? [i] : []));
  const choose = () => {
    // Sample without replacement so all three results are distinct, including on long visits.
    const available = new Set(visible);
    for (const i of chosen) available.delete(i);
    chosen = [];
    center.set(0, 0, -y + 2.4);
    for (let k = 0; k < 3; k++) {
      let i = Math.floor(rnd(round * 3 + k, 11) * slots.length);
      for (let n = 1; n < 40 && !available.has(i); n++) {
        i = Math.floor(rnd(round * 3 + k, 11 + n) * slots.length);
      }
      if (!available.has(i)) i = available.values().next().value!;
      available.delete(i);
      chosen.push(i);
      const [sx, sz] = slots[i]!;
      center.x += sx / 3;
      center.y += sz / 3;
    }
    round++;
  };
  choose();
  return {
    props, center,
    hover(px: number, py: number) {
      slots.forEach(([sx, sz], i) => {
        const d2 = (sx - px) ** 2 + (sz - py) ** 2;
        if (d2 < 7) hover[i] = Math.max(hover[i]!, Math.exp(-d2 / 1.5) * 0.62);
      });
    },
    update(dt: number, lamps: number): number {
      clock += dt;
      if (clock > 6.4) { clock = 0; choose(); }
      const out = smooth(0.3, 1.5, clock) * (1 - smooth(5.2, 6.2, clock));
      slots.forEach(([sx, sz], i) => {
        const pick = chosen.indexOf(i);
        const want = pick >= 0 ? smooth(0.3 + pick * 0.28, 1.5 + pick * 0.28, clock) * (1 - smooth(5.2, 6.2, clock)) : 0;
        pull[i] = pull[i]! + (want - pull[i]!) * (1 - Math.exp(-dt * 9));
        hover[i] = hover[i]! * Math.exp(-dt * 2.6);
        const s = spec[i]!;
        const k = pull[i]!;
        const z = -y - s.back + k * 1.35 + hover[i]!;
        props.set(i, sx, sz - (0.83 - s.h) / 2 + 0.01, z, s.w, s.h, deep - 0.32);
        const [r, g, b] = s.tone;
        props.paint(i, r + (0.9 - r) * k, g + (0.62 - g) * k, b + (0.52 - b) * k, k * (0.35 + 0.95 * lamps), 0.55 + 0.45 * Math.min(1, k + hover[i]!));
      });
      props.flush();
      return out;
    },
  };
}

/* ── Devil Patrick: the lighthouse from the game's Coral Row, lit after dark ── */
export function createBeacon(facts: Facts, shared: Uniforms) {
  const group = new Group();
  group.position.set(...facts.beacon);
  const level = { value: 0 };
  const L = 46;
  const beamMat = new ShaderMaterial({
    vertexShader: glsl.beamVertex, fragmentShader: glsl.beamFragment, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { ...shared, uBeam: level },
  });
  for (const side of [0, Math.PI]) {
    // Two crossed fans read as a cone from any angle and cost eight triangles.
    for (const roll of [0, Math.PI / 2]) {
      const g = new BufferGeometry();
      g.setAttribute('position', new Float32BufferAttribute([0, 0.35, 0, 0, -0.35, 0, L, 4.6, 0, L, -4.6, 0], 3));
      g.setAttribute('uv', new Float32BufferAttribute([0, 1, 0, 0, 1, 1, 1, 0], 2));
      g.setIndex([0, 1, 2, 2, 1, 3]);
      g.rotateX(roll).rotateY(side);
      const mesh = new Mesh(g, beamMat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 900;
      group.add(mesh);
    }
  }
  return {
    group,
    update(time: number, lamps: number) {
      group.rotation.y = -time * 0.42;
      group.rotation.z = 0.05;
      level.value = clamp(lamps * 1.1 - 0.25) * 0.5;
      group.visible = level.value > 0.01;
    },
  };
}

/* ── The tower: a window for each of the nine other builds, and the room ── */
export function createWindows(facts: Facts, shared: Uniforms, picture: { value: Texture | null }) {
  const group = new Group();
  const lit = new Map<string, { level: IUniform; now: number; to: number; base: number }>();
  for (const w of facts.windows) {
    const room = w.id === 'room';
    const level = { value: 1 };
    const mesh = new Mesh(
      new PlaneGeometry(w.w, w.h),
      new ShaderMaterial({
        vertexShader: glsl.paneVertex, fragmentShader: glsl.paneFragment,
        uniforms: { ...shared, uColor: { value: new Vector3(...linear(w.color)) }, uLevel: level, uPicture: { value: room ? 1 : 0 }, uMap: room ? picture : { value: null } },
      }),
    );
    mesh.position.set(w.x, w.z, -w.y);
    mesh.frustumCulled = false;
    group.add(mesh);
    lit.set(w.id, { level, now: 1, to: 1, base: 1 });
  }
  let focus: string | null = null;
  return {
    group,
    focus(id: string | null) { focus = id; },
    update(dt: number, lamps: number) {
      for (const [id, w] of lit) {
        const want = focus === null ? 1 : focus === id ? 2.3 : 0.28;
        w.now += (want - w.now) * (1 - Math.exp(-dt * 7));
        w.level.value = w.now * (0.5 + 0.45 * clamp(lamps));
      }
    },
  };
}

