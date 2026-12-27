/** Reads public/monument/monument.bin (written by 3d-source/monument/pack.py). */
import { BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three';

export interface Facts {
  floor: number;
  planet: [number, number, number];
  beacon: [number, number, number];
  board: { x: number; y: number; tile: number; cols: number; rows: number; z: number };
  library: { y: number; depth: number; slots: [number, number][] };
  /**
   * The cinema: how many shots the strip carries, the rollers it runs round (half their distance across, near and far
   * end, radius), its lowest lap and what each lap rises, the screen and the lens above the gate.
   */
  hall: {
    shots: number;
    rollers: [number, number, number, number];
    strip: { z: number; rise: number; laps: number; high: number };
    screen: { x: number; y: number; z: number; w: number; h: number };
    lens: [number, number, number];
  };
  /** The desert arena: its near left corner, a cell, the sand, and the road behind it (near edge, far edge, height). */
  arena: { x: number; y: number; tile: number; n: number; z: number; road: [number, number, number] };
  windows: { id: string; x: number; y: number; z: number; w: number; h: number; color: string }[];
}

interface PartHeader {
  group: string;
  kind: 'lit' | 'soft';
  min: [number, number, number];
  max: [number, number, number];
  vertices: number;
  indices: number;
  position: number;
  normal: number;
  uv?: number;
  light?: number;
  index: number;
  wide: boolean;
}

export interface Part {
  group: string;
  lit: boolean;
  min: Vector3;
  span: Vector3;
  geometry: BufferGeometry;
}

export interface Model {
  palette: string[];
  scale: { sky: number; sun: number; lamp: number };
  facts: Facts;
  parts: Part[];
}

export async function loadModel(url: string, signal: AbortSignal): Promise<Model> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`monument: HTTP ${response.status}`);
  let data = await response.arrayBuffer();
  const magic = new Uint8Array(data, 0, 2);
  if (magic[0] === 0x1f && magic[1] === 0x8b) {
    data = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  const length = new DataView(data).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, length))) as Omit<Model, 'parts'> & { parts: PartHeader[] };
  const base = 4 + length;
  const parts = head.parts.map((p): Part => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Uint16Array(data, base + p.position, p.vertices * 4), 4, true));
    geometry.setAttribute('aNormal', new BufferAttribute(new Int8Array(data, base + p.normal, p.vertices * 4), 4, true));
    if (p.uv !== undefined) geometry.setAttribute('aUv', new BufferAttribute(new Uint16Array(data, base + p.uv, p.vertices * 2), 2, true));
    if (p.light !== undefined) {
      // Nine bytes of light and three of padding per vertex, split into three attributes.
      const packed = new Uint8Array(data, base + p.light, p.vertices * 12);
      for (const [i, name] of ['aSky', 'aBounce', 'aLamp'].entries()) {
        const out = new Uint8Array(p.vertices * 4);
        const offset = i * 3;
        for (let v = 0; v < p.vertices; v++) {
          const s = v * 12 + offset;
          const d = v * 4;
          out[d] = packed[s]!;
          out[d + 1] = packed[s + 1]!;
          out[d + 2] = packed[s + 2]!;
        }
        geometry.setAttribute(name, new BufferAttribute(out, 4, true));
      }
    }
    const index = p.wide ? new Uint32Array(data, base + p.index, p.indices) : new Uint16Array(data, base + p.index, p.indices);
    geometry.setIndex(new BufferAttribute(index, 1));
    const min = new Vector3(...p.min);
    const span = new Vector3(...p.max).sub(min);
    // Position is decoded in the shader. Bound both the real room and its reflection across y = 0.
    const half = span.clone().multiplyScalar(0.5);
    const center = min.clone().add(half);
    half.y += Math.abs(center.y);
    center.y = 0;
    geometry.boundingSphere = new Sphere(center, half.length());
    return { group: p.group, lit: p.kind === 'lit', min, span, geometry };
  });
  return { palette: head.palette, scale: head.scale, facts: head.facts, parts };
}
