/** Everything a visitor can use in the room. Labels double as button text and hover hints. */
export const interactionLabels = {
  laptop: 'Laptop: open the portfolio',
  monitor: 'Monitor: selected projects',
  tablet: 'Tablet: education',
  bookshelf: 'Bookshelf: skills and learning',
  ps5: 'PS5: games I built',
  controllers: 'Controllers: games I built',
  reboot: 'Reboot01 sticker',
  wain: 'Wain Garagna card',
  microphone: 'Microphone: contact',
  remote: 'Lighting remote',
  lamp: 'Bedside lamp',
  headphones: 'Headphones: ambient audio',
  desk: 'Desk height panel',
  chair: 'Gaming chair',
  artwork: 'Portgas D. Ace wall art',
  collectibles: 'Figures and trophy',
  musashi: 'Musashi volumes',
  calligraphy: 'Framed calligraphy',
  camera: 'Camera',
} as const;
export type InteractionId = keyof typeof interactionLabels;
export type Triple = [number, number, number];
type LOD = { file: string; bytes: number; triangles: number };
export type CameraPose = { position: Triple; target: Triple; fov: number };
export type ScreenId = 'monitor' | 'laptop' | 'tablet';
type Screen = { object: string; aspect: number; textures: Record<number, string> };
export const lightLayers = ['day', 'led', 'lamp'] as const;
export type LightLayer = (typeof lightLayers)[number];
export type LayerScale = Record<LightLayer, number>;
/** Baked light in textures (`sizes`, `lamp` caps that layer) or, with no sizes, on the vertices themselves. */
export type BakeGroup = { sizes: number[]; lamp: number; scale: LayerScale };
export type Box = { min: Triple; max: Triple };
export interface RoomManifest {
  lods: [LOD, LOD, LOD];
  bake: { pattern: string; groups: Record<string, BakeGroup> };
  surfaces: { pattern: string; sizes: Record<string, number[]> };
  screens: Partial<Record<ScreenId, Screen>>;
  cameras: Record<string, CameraPose>;
  exposure: number;
  probe: Box & { position: Triple };
  bounds: Box;
  rigs: { desk: { min: number; max: number }; chair: { pivot: Triple } };
  interactions: { id: InteractionId; objects: string[] }[];
  /** World boxes of the furniture, used for camera and walking collision checks. */
  assets: Record<string, Box>;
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

function box(value: unknown): Box {
  const data = record(value);
  const [min, max] = [triple(data.min), triple(data.max)];
  if (min.some((edge, index) => edge > (max[index] ?? -Infinity))) throw new Error('Invalid room bounds.');
  return { min, max };
}

function entries<T>(value: unknown, parse: (value: unknown, key: string) => T): Record<string, T> {
  return Object.fromEntries(Object.entries(record(value)).map(([key, item]) => [key, parse(item, key)]));
}

export function isInteraction(value: unknown): value is InteractionId {
  return typeof value === 'string' && Object.hasOwn(interactionLabels, value);
}

const textureSizes = [64, 256, 512, 1024, 2048, 4096];
const texturePath = /^textures\/room\/[\w-]+\.webp$/;
const bakePattern = 'textures/room/{group}-{layer}-{size}.webp';
const surfacePattern = 'textures/room/surface-{name}-{size}.webp';
const screenIds: readonly string[] = ['monitor', 'laptop', 'tablet'];

function sizeList(value: unknown, name: string): number[] {
  if (!/^\w+$/.test(name) || !Array.isArray(value) || !value.length || value.some((size) => !textureSizes.includes(size))) {
    throw new Error('Invalid room texture sizes.');
  }
  return value as number[];
}

export function parseManifest(input: unknown): RoomManifest {
  const data = record(input);
  if (data.version !== 2) throw new Error('Unsupported room manifest version.');
  const source = record(data.lods);
  const lod = (level: number): LOD => {
    const entry = record(source[level]);
    return { file: assetPath(entry.file, /^[\w-]+\.glb$/), bytes: number(entry.bytes, 0), triangles: number(entry.triangles, 0) };
  };
  const cameras = entries(data.cameras, (value): CameraPose => {
    const camera = record(value);
    return { position: triple(camera.position), target: triple(camera.target), fov: number(camera.fov, 10, 110) };
  });
  if (!cameras.cam_hero || !cameras.cam_monitor || !cameras.cam_laptop) throw new Error('Missing required room cameras.');

  const screens = entries(data.screens, (value, id): Screen => {
    if (!screenIds.includes(id)) throw new Error('Unknown room screen.');
    const screen = record(value);
    const textures = Object.fromEntries(Object.entries(record(screen.textures)).map(([size, path]) => {
      if (!textureSizes.includes(Number(size))) throw new Error('Invalid screen texture size.');
      return [size, assetPath(path, texturePath)];
    }));
    return { object: string(screen.object), aspect: number(screen.aspect, 0.5, 4), textures };
  });

  const bake = record(data.bake);
  const surfaces = record(data.surfaces);
  if (bake.pattern !== bakePattern || surfaces.pattern !== surfacePattern) throw new Error('Invalid room texture pattern.');
  const groups = entries(bake.groups, (value, name): BakeGroup => {
    const entry = record(value);
    const scale = record(entry.scale);
    return {
      sizes: entry.vertex === true ? [] : sizeList(entry.sizes, name), lamp: entry.vertex === true ? 0 : number(entry.lamp, 64, 4096),
      scale: { day: number(scale.day, 0), led: number(scale.led, 0), lamp: number(scale.lamp, 0) },
    };
  });
  if (!Object.keys(groups).length) throw new Error('Missing room lightmaps.');

  if (!Array.isArray(data.interactions)) throw new Error('Missing room interactions.');
  const interactions = data.interactions.flatMap((value: unknown) => {
    const entry = record(value);
    if (!isInteraction(entry.id)) return [];
    if (!Array.isArray(entry.objects)) throw new Error('Invalid room interaction objects.');
    return [{ id: entry.id, objects: entry.objects.map(string) }];
  });
  const tone = record(data.tone);
  if (tone.mapping !== 'cineon') throw new Error('Invalid room tone mapping.');
  const rigs = record(data.rigs);
  const desk = record(rigs.desk);
  return {
    lods: [lod(0), lod(1), lod(2)], cameras, screens, interactions,
    bake: { pattern: bakePattern, groups },
    surfaces: { pattern: surfacePattern, sizes: entries(surfaces.sizes, sizeList) },
    exposure: number(tone.exposure, 0.05, 8),
    probe: { ...box(data.probe), position: triple(record(data.probe).position) },
    bounds: box(data.bounds),
    rigs: { desk: { min: number(desk.min, -1, 1), max: number(desk.max, -1, 1) }, chair: { pivot: triple(record(rigs.chair).pivot) } },
    assets: entries(data.assets, box),
  };
}

export function pickSize(available: readonly number[], limit: number): number | undefined {
  return available.reduce<number | undefined>((best, size) => size <= limit && size > (best ?? 0) ? size : best, undefined);
}
