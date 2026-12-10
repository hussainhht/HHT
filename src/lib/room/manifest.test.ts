import { describe, expect, it } from 'vitest';
import { parseManifest, pickSize } from './manifest';

const lod = { file: 'room-lod0.glb', bytes: 100, triangles: 50 };
const pose = { position: [1, 2, -2], target: [1, 1, -3], fov: 32 };
const fixture = {
  version: 1, lods: { 0: lod, 1: lod, 2: lod },
  bounds: { min: [0.2, 0.15, -3.2], max: [3.4, 2.45, -0.2] },
  cameras: { cam_hero: pose, cam_monitor: pose }, leds: { color: '#ff1a2e' },
  interactions: [{ id: 'monitor', label: 'Portfolio monitor', objects: ['monitor_screen'] }],
};

describe('room asset manifest', () => {
  it('accepts a blockout without atlases', () => {
    const manifest = parseManifest(fixture);
    expect(manifest.bake).toBeUndefined();
    expect(manifest.lods[2]).toEqual(lod);
    expect(manifest.interactions[0]?.objects).toEqual(['monitor_screen']);
    expect(parseManifest({ ...fixture, bake: { groups: {} } }).bake).toBeUndefined();
  });

  it('selects compatible dimensions for each bake layer', () => {
    const manifest = parseManifest({
      ...fixture,
      bake: { scale: 4, layers: ['full', 'base'], pattern: 'textures/room/{group}-{layer}-{size}.webp',
        groups: { desk: { sizes: [4096, 512, 1024], baseSizes: [1024, 512] } } },
    });
    const desk = manifest.bake?.groups.desk;
    expect(pickSize(desk?.sizes ?? [], 2048)).toBe(1024);
    expect(pickSize(desk?.baseSizes ?? [], 512)).toBe(512);
    expect(pickSize([1024], 512)).toBeUndefined();
  });

  it('parses tone-mapping configuration and rejects unknown mappings', () => {
    expect(parseManifest(fixture).tone).toEqual({ mapping: 'neutral', exposure: 0.7071 });
    expect(parseManifest({ ...fixture, tone: { mapping: 'agx', exposure: 1.0 } }).tone).toEqual({ mapping: 'agx', exposure: 1.0 });
    expect(() => parseManifest({ ...fixture, tone: { mapping: 'filmic', exposure: 1 } })).toThrow(/tone mapping/);
  });

  it('rejects invalid versions, traversal paths, coordinates and screen URLs', () => {
    expect(() => parseManifest({ ...fixture, version: 2 })).toThrow(/version/);
    expect(() => parseManifest({ ...fixture, lods: { ...fixture.lods, 0: { ...lod, file: '../elsewhere.glb' } } })).toThrow(/path/);
    expect(() => parseManifest({ ...fixture, bounds: { min: [3.4, 0.15, -3.2], max: [0.2, 2.45, -0.2] } })).toThrow(/bounds/);
    expect(() => parseManifest({ ...fixture, screens: { monitor: { object: 'monitor_screen', aspect: 1.7, textures: { 512: '//example.com/screen.webp' } } } })).toThrow(/path/);
  });
});
