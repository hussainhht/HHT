export const interactionLabels = {
  monitor: 'Portfolio monitor',
  laptop: 'GitHub laptop',
  bookshelf: 'Education bookshelf',
  notebook: 'About notebook',
  resume: 'Download résumé',
  posters: 'Projects and achievements',
  remote: 'Lighting remote',
  headphones: 'Ambient audio',
  neon: 'HHT neon sign',
  lightcube: 'Light cube',
} as const;
export type InteractionId = keyof typeof interactionLabels;
export type Triple = [number, number, number];
type LOD = { file: string; bytes: number; triangles: number };
export type CameraPose = { position: Triple; target: Triple; fov: number };
type Screen = { object: string; aspect: number; textures: Record<number, string> };
type Bake = { scale: number; groups: Record<string, { sizes: number[]; baseSizes: number[] }>; pattern: string };
export type Tone = { mapping: 'neutral' | 'agx'; exposure: number };
export interface RoomManifest {
  lods: [LOD, LOD, LOD];
  bake?: Bake;
  screens: Record<string, Screen>;
  cameras: Record<string, CameraPose>;
  leds: { color: string };
  tone: Tone;
  bounds: { min: Triple; max: Triple };
  interactions: { id: InteractionId; label: string; objects: string[] }[];
}

function record(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid room manifest object.');
  return value as Record<string, unknown>;
}

function number(value: unknown, min: number, max = Infinity): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) throw new Error('Invalid room manifest number.');
  return value;
}

function string(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) throw new Error('Invalid room manifest text.');
  return value;
}

function assetPath(value: unknown, pattern: RegExp): string {
  const path = string(value);
  if (!pattern.test(path)) throw new Error('Invalid local room asset path.');
  return path;
}

function triple(value: unknown): Triple {
  if (!Array.isArray(value) || value.length !== 3) throw new Error('Invalid room coordinate.');
  return [number(value[0], -Infinity), number(value[1], -Infinity), number(value[2], -Infinity)];
}

export function isInteraction(value: unknown): value is InteractionId {
  return typeof value === 'string' && Object.hasOwn(interactionLabels, value);
}

const sizes = [512, 1024, 2048, 4096];
const texturePath = /^textures\/room\/[\w-]+\.webp$/;

export function parseManifest(input: unknown): RoomManifest {
  const data = record(input);
  if (data.version !== 1) throw new Error('Unsupported room manifest version.');
  const source = record(data.lods);
  const lod = (level: number): LOD => {
    const entry = record(source[level]);
    return { file: assetPath(entry.file, /^[\w-]+\.glb$/), bytes: number(entry.bytes, 0), triangles: number(entry.triangles, 0) };
  };
  const boundary = record(data.bounds);
  const min = triple(boundary.min);
  const max = triple(boundary.max);
  if (min.some((value, index) => value >= (max[index] ?? -Infinity))) throw new Error('Invalid room camera bounds.');
  const cameras = Object.fromEntries(Object.entries(record(data.cameras)).map(([id, value]) => {
    const camera = record(value);
    return [id, { position: triple(camera.position), target: triple(camera.target), fov: number(camera.fov, 10, 110) }];
  }));
  if (!cameras.cam_hero || !cameras.cam_monitor) throw new Error('Missing required room cameras.');

  const screens = Object.fromEntries(Object.entries(record(data.screens ?? {})).map(([id, value]) => {
    const screen = record(value);
    const textures = Object.fromEntries(Object.entries(record(screen.textures)).map(([size, path]) => {
      if (!sizes.includes(Number(size))) throw new Error('Invalid screen texture size.');
      return [size, assetPath(path, texturePath)];
    }));
    return [id, { object: string(screen.object), aspect: number(screen.aspect, 0.5, 4), textures }];
  }));

  if (!Array.isArray(data.interactions)) throw new Error('Missing room interactions.');
  const interactions = data.interactions.flatMap((value: unknown) => {
    const entry = record(value);
    if (!isInteraction(entry.id)) return [];
    if (!Array.isArray(entry.objects)) throw new Error('Invalid room interaction objects.');
    return [{ id: entry.id, label: string(entry.label), objects: entry.objects.map(string) }];
  });

  const color = string(record(data.leds).color);
  if (!/^#[a-f\d]{6}$/i.test(color)) throw new Error('Invalid room lighting color.');
  let tone: Tone = { mapping: 'neutral', exposure: 0.7071 };
  if (data.tone !== undefined && data.tone !== null) {
    const t = record(data.tone);
    const mapping = string(t.mapping);
    if (mapping !== 'neutral' && mapping !== 'agx') throw new Error('Invalid room tone mapping.');
    tone = { mapping, exposure: number(t.exposure, 0.05, 8) };
  }
  const manifest: RoomManifest = { lods: [lod(0), lod(1), lod(2)], bounds: { min, max }, cameras, screens, interactions, leds: { color }, tone };
  if (data.bake !== undefined && data.bake !== null) {
    const bake = record(data.bake);
    const groups = Object.fromEntries(Object.entries(record(bake.groups ?? {})).map(([group, value]) => {
      const entry = record(value);
      const available = entry.sizes;
      const base = entry.baseSizes ?? available;
      if (!/^[\w-]+$/.test(group) || !Array.isArray(available) || !Array.isArray(base) ||
        [...available, ...base].some((size) => !sizes.includes(size))) {
        throw new Error('Invalid room atlas sizes.');
      }
      return [group, { sizes: available as number[], baseSizes: base as number[] }];
    }));
    if (Object.keys(groups).length) {
      if (!Array.isArray(bake.layers) || !bake.layers.includes('full') || !bake.layers.includes('base') ||
        bake.pattern !== 'textures/room/{group}-{layer}-{size}.webp') throw new Error('Invalid room atlas layers or pattern.');
      manifest.bake = { scale: number(bake.scale, 0.001), groups, pattern: bake.pattern };
    }
  }
  return manifest;
}

export function pickSize(available: number[], limit: number): number | undefined {
  return available.reduce<number | undefined>((best, size) => size <= limit && size > (best ?? 0) ? size : best, undefined);
}
