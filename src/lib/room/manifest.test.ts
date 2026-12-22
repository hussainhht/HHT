import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { captions, tour } from './captions';
import { interactionLabels, lightLayers, parseManifest, pickSize } from './manifest';
import { walkObstacles } from './walk-physics';

const lod = { file: 'room-lod0.glb', bytes: 100, triangles: 50 };
const pose = { position: [1, 2, -2], target: [1, 1, -3], fov: 32 };
const scale = { day: 1, led: 8, lamp: 2 };
const box = { min: [0.2, 0.15, -3.2], max: [3.1, 2.45, -0.2] };
const fixture = {
  version: 2, lods: { 0: lod, 1: lod, 2: lod }, bounds: box, probe: { ...box, position: [1.7, 1.2, -1.7] },
  cameras: { cam_hero: pose, cam_monitor: pose, cam_laptop: pose }, tone: { mapping: 'cineon', exposure: 1.3 },
  bake: {
    pattern: 'textures/room/{group}-{layer}-{size}.webp',
    groups: { desk: { sizes: [512, 1024], lamp: 512, scale }, chair: { vertex: true, scale } },
  },
  surfaces: { pattern: 'textures/room/surface-{name}-{size}.webp', sizes: { atlas: [1024, 2048], carbon_n: [512] } },
  screens: { monitor: { object: 'monitor_screen', aspect: 1.76, textures: { 1024: 'textures/room/screen-monitor-1024.webp' } } },
  rigs: { desk: { min: 0, max: 0.3 }, chair: { pivot: [0.56, 0, -2.4] } },
  interactions: [{ id: 'monitor', objects: ['monitor_screen'] }, { id: 'neon', objects: ['gone'] }], assets: { desk: box },
};

describe('room asset manifest', () => {
  it('reads texture and vertex lighting groups and ignores unknown interactions', () => {
    const manifest = parseManifest(fixture);
    expect(manifest.lods[2]).toEqual(lod);
    expect(manifest.bake.groups.desk).toEqual({ sizes: [512, 1024], lamp: 512, scale });
    expect(manifest.bake.groups.chair?.sizes).toEqual([]);
    expect(manifest.interactions).toEqual([{ id: 'monitor', objects: ['monitor_screen'] }]);
  });

  it('picks the largest texture within a limit', () => {
    expect(pickSize([4096, 512, 1024], 2048)).toBe(1024);
    expect(pickSize([1024], 512)).toBeUndefined();
  });

  it('rejects invalid versions, tone mapping, traversal paths, coordinates and screen URLs', () => {
    const reject = (change: object, message: RegExp) => expect(() => parseManifest({ ...fixture, ...change })).toThrow(message);
    reject({ version: 1 }, /version/);
    reject({ tone: { mapping: 'filmic', exposure: 1 } }, /tone mapping/);
    reject({ lods: { ...fixture.lods, 0: { ...lod, file: '../elsewhere.glb' } } }, /path/);
    reject({ bounds: { min: box.max, max: box.min } }, /bounds/);
    reject({ screens: { monitor: { object: 'monitor_screen', aspect: 1.7, textures: { 512: '//example.com/screen.webp' } } } }, /path/);
    reject({ bake: { ...fixture.bake, pattern: 'https://example.com/{group}.webp' } }, /pattern/);
    reject({ bake: { ...fixture.bake, groups: { '../desk': { sizes: [512], lamp: 512, scale } } } }, /sizes/);
    reject({ cameras: { cam_hero: pose } }, /cameras/);
  });
});

describe('shipped room', () => {
  const manifest = parseManifest(JSON.parse(readFileSync('public/models/room/manifest.json', 'utf8')));
  const file = (path: string) => existsSync(`public/${path}`);

  it('ships every file the manifest names', () => {
    const missing: string[] = [];
    const need = (path: string) => { if (!file(path)) missing.push(path); };
    for (const { file: name } of manifest.lods) need(`models/room/${name}`);
    for (const [group, { sizes, lamp }] of Object.entries(manifest.bake.groups)) {
      for (const size of sizes) for (const layer of lightLayers) need(`textures/room/${group}-${layer}-${layer === 'lamp' ? Math.min(size, lamp) : size}.webp`);
    }
    for (const [name, sizes] of Object.entries(manifest.surfaces.sizes)) for (const size of sizes) need(`textures/room/surface-${name}-${size}.webp`);
    for (const screen of Object.values(manifest.screens)) for (const path of Object.values(screen.textures)) need(path);
    expect(missing).toEqual([]);
  });

  it('gives every object something to do and a camera to see it from', () => {
    expect(manifest.interactions.map(({ id }) => id).sort()).toEqual(Object.keys(interactionLabels).sort());
    for (const id of Object.keys(interactionLabels)) expect(manifest.cameras, id).toHaveProperty(`cam_${id === 'desk' ? 'desk' : id}`);
    for (const stop of tour) expect(manifest.cameras).toHaveProperty(stop.camera);
    for (const id of Object.keys(captions)) expect(interactionLabels).toHaveProperty(id);
  });

  it('keeps walking visitors out of all the furniture', () => {
    for (const [name, area] of Object.entries(walkObstacles)) {
      const { min, max } = manifest.assets[name]!;
      expect(area.minX, name).toBeLessThanOrEqual(min[0]);
      expect(area.minZ, name).toBeLessThanOrEqual(min[2] + 0.02);
      expect(area.maxX, name).toBeGreaterThanOrEqual(max[0]);
      expect(area.maxZ, name).toBeGreaterThanOrEqual(max[2]);
    }
  });
});
