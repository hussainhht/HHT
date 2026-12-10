import {
  AmbientLight, Group, HemisphereLight, MeshBasicMaterial, PointLight, SRGBColorSpace, TextureLoader,
  type Material, type Mesh, type MeshStandardMaterial, type Object3D, type Texture,
} from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { disposeObject3D } from '@/lib/three/dispose';
import { withBase } from '@/lib/url';
import { isInteraction, parseManifest, pickSize, type InteractionId, type RoomManifest } from './manifest';
import { bakedMaterial, glassMaterial, lampNames, ledNames, type Atlas, type Emitter, type Lighting, type RoomLight } from './materials';
import { isMesh, meta, nodeNames } from './nodes';
import type { Settings } from './settings';

const modelPath = '/models/room/';
export type Progress = (label: string, value?: number) => void;

export async function readManifest(signal: AbortSignal): Promise<RoomManifest> {
  const response = await fetch(withBase(`${modelPath}manifest.json`), { signal });
  if (!response.ok) throw new Error('The room index could not load. Try again or use the classic portfolio.');
  return parseManifest(await response.json());
}

async function modelBytes(url: string, bytes: number, signal: AbortSignal, progress: Progress): Promise<ArrayBuffer> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('The room model could not load. Try again or use the classic portfolio.');
  const total = Number(response.headers.get('content-length')) || bytes;
  const reader = response.body?.getReader();
  if (!reader || !total) return response.arrayBuffer();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      chunks.push(value);
      loaded += value.byteLength;
      progress('Downloading room geometry', Math.min(0.65, 0.08 + 0.57 * loaded / total));
    }
  } finally {
    reader.releaseLock();
  }
  const result = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return result.buffer;
}

/** A few crimson-night lights for surfaces that have no bake (blockout, or a failed texture). */
function fallbackLights(): RoomLight[] {
  const lights: RoomLight[] = [];
  const add = (light: RoomLight['light'], led = false) => lights.push({ light, intensity: light.intensity, led });
  const point = (color: string, intensity: number, position: [number, number, number], led = false) => {
    const light = new PointLight(color, intensity, 5, 2);
    light.position.set(...position);
    add(light, led);
  };
  add(new HemisphereLight('#c0d3ef', '#b06c53', 0.5));
  add(new AmbientLight('#a6b9ff', 0.13));
  point('#ff1630', 5, [0.75, 2.2, -1.2], true);
  point('#ff1630', 6, [2.85, 2.15, -2.75], true);
  point('#ff1630', 1.6, [2.85, 0.88, -3.05], true);
  point('#ffc18e', 1.8, [0.46, 1.2, -1.68]);
  point('#afcbff', 1.2, [2.79, 1.22, -2.94]);
  return lights;
}

export interface RoomAssets {
  model: Group;
  lights: RoomLight[];
  emitters: Emitter[];
  interactions: Map<InteractionId, Mesh[]>;
  raycast: Mesh[];
  monitor: Mesh | undefined;
  /** Every non-emissive, non-glass surface uses the baked atlases. */
  baked: boolean;
  /** A requested texture could not be used. */
  degraded: boolean;
  /** Largest lighting-atlas edge in use; 0 when the room is lit in real time. */
  textureSize: number;
  screenSize: number;
  atlases: number;
  glass: number;
  triangles: number;
  detail(level: number): number;
  dispose(): void;
}

export interface LoadOptions {
  settings: Pick<Settings, 'lod' | 'texture'>;
  /** LOW: baked colour straight to the surface, no specular layer. */
  unlit: boolean;
  maxTextureSize: number;
  anisotropy: number;
}

export async function loadAssets(
  manifest: RoomManifest, { settings, unlit, maxTextureSize, anisotropy }: LoadOptions, lighting: Lighting,
  signal: AbortSignal, progress: Progress,
): Promise<RoomAssets> {
  const lod = manifest.lods[settings.lod];
  const blob = await modelBytes(withBase(modelPath + lod.file), lod.bytes, signal, progress);
  signal.throwIfAborted();
  progress('Decoding room geometry', 0.67);
  const draco = new DRACOLoader().setDecoderPath(withBase('/draco/')).setWorkerLimit(2);
  const loader = new GLTFLoader().setDRACOLoader(draco);
  const model = await loader.parseAsync(blob, withBase(modelPath))
    .then((gltf) => gltf.scene)
    .finally(() => draco.dispose());

  const sources = new Set<Material>();
  const textures = new Set<Texture>();
  const detailNodes = new Map<Object3D, number>();
  const raycast: Mesh[] = [];
  const interactions = new Map<InteractionId, Mesh[]>();
  const emitters: Emitter[] = [];
  const atlases = new Map<string, Atlas>();
  const bake = manifest.bake;
  const limit = Math.min(settings.texture, maxTextureSize);
  const textureLoader = new TextureLoader();
  const named = new Map(manifest.interactions.flatMap(({ id, objects }) => objects.map((name) => [name, id] as const)));
  function dispose(): void {
    disposeObject3D(model);
    for (const material of sources) material.dispose();
    for (const texture of textures) texture.dispose();
  }
  const materialsOf = (mesh: Mesh) => Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  function swap(mesh: Mesh, make: (material: MeshStandardMaterial) => Material): void {
    const next = materialsOf(mesh).map((material) => {
      if (!(material as MeshStandardMaterial).isMeshStandardMaterial) return material;
      sources.add(material);
      return make(material as MeshStandardMaterial);
    });
    mesh.material = Array.isArray(mesh.material) ? next : next[0]!;
  }

  try {
    signal.throwIfAborted();
    model.updateMatrixWorld(true);
    const screenNames = new Set(['monitor_screen', 'laptop_screen', ...Object.values(manifest.screens).map(({ object }) => object)]);
    const screens = new Map<string, Mesh>();
    const groups = new Map<string, Mesh[]>();
    const emissive = new Map<string, MeshStandardMaterial>();
    const glassCache = new Map<Material, MeshStandardMaterial>();
    let unbakedSurfaces = 0;
    let glass = 0;
    let triangles = 0;
    model.traverse((object) => {
      if (typeof object.userData.detail === 'number') detailNodes.set(object, object.userData.detail);
      if (!isMesh(object)) return;
      raycast.push(object);
      const { geometry } = object;
      triangles += Math.floor((geometry.index?.count ?? geometry.getAttribute('position')?.count ?? 0) / 3);
      const names = nodeNames(object);
      const id = names.map((name) => named.get(name)).find(Boolean) ?? meta(object, 'interact');
      if (isInteraction(id)) {
        const hits = interactions.get(id) ?? [];
        hits.push(object);
        interactions.set(id, hits);
      }
      const screen = names.find((name) => screenNames.has(name));
      if (screen) {
        screens.set(screen, object);
        return;
      }
      const led = names.some((name) => ledNames.test(name));
      if (meta(object, 'glass') === true) {
        glass += 1;
        object.renderOrder = 1;
        swap(object, (material) => {
          const copy = glassCache.get(material) ?? glassMaterial(material);
          glassCache.set(material, copy);
          return copy;
        });
        return;
      }
      if (meta(object, 'emissive') === true) {
        const lamp = names.some((name) => lampNames.test(name));
        if (!led && !lamp) return;
        // Clone per drive group so a material shared with a non-driven mesh is left alone.
        swap(object, (material) => {
          const key = `${material.uuid}:${led}`;
          let copy = emissive.get(key);
          if (!copy) {
            copy = material.clone();
            emissive.set(key, copy);
            emitters.push({ material: copy, color: copy.emissive.clone(), intensity: copy.emissiveIntensity, group: led ? 'led' : 'ambient' });
          }
          return copy;
        });
        return;
      }
      const group = meta(object, 'bake_group');
      if (typeof group === 'string' && bake && Object.hasOwn(bake.groups, group) &&
        meta(object, 'baked') !== false && geometry.hasAttribute('uv1')) {
        const meshes = groups.get(group) ?? [];
        meshes.push(object);
        groups.set(group, meshes);
      } else {
        unbakedSurfaces += 1;
      }
    });

    const jobs: (() => Promise<void>)[] = [];
    let layerFailed = false;
    let screenFailed = false;
    let screenSize = 0;
    async function texture(path: string, channel: number): Promise<Texture> {
      const loaded = await textureLoader.loadAsync(withBase(path));
      textures.add(loaded);
      loaded.flipY = false;
      loaded.colorSpace = SRGBColorSpace;
      loaded.channel = channel;
      loaded.anisotropy = anisotropy;
      return loaded;
    }
    for (const group of groups.keys()) {
      if (!bake) break;
      const variants = bake.groups[group];
      const size = pickSize(variants?.sizes ?? [], limit);
      const baseSize = pickSize(variants?.baseSizes ?? [], limit);
      if (!size || !baseSize) {
        layerFailed = true;
        continue;
      }
      jobs.push(async () => {
        const path = (layer: string, px: number) => bake.pattern.replace('{group}', group).replace('{layer}', layer).replace('{size}', String(px));
        const [full, base] = await Promise.allSettled([texture(path('full', size), 1), texture(path('base', baseSize), 1)]);
        if (full.status === 'fulfilled' && base.status === 'fulfilled') atlases.set(group, { full: full.value, base: base.value, size });
        else layerFailed = true;
      });
    }

    for (const screen of Object.values(manifest.screens)) {
      const mesh = screens.get(screen.object);
      const available = Object.keys(screen.textures).map(Number);
      // Screen captures are content, so below the smallest variant the smallest one is still used.
      const size = pickSize(available, limit) ?? (available.length ? Math.min(...available) : undefined);
      const path = size ? screen.textures[size] : undefined;
      if (!mesh || !path || !size || size > maxTextureSize) continue;
      jobs.push(async () => {
        try {
          const map = await texture(path, 0);
          for (const material of materialsOf(mesh)) sources.add(material);
          mesh.material = new MeshBasicMaterial({ map, toneMapped: false });
          screenSize = Math.max(screenSize, size);
        } catch {
          screenFailed = true;
        }
      });
    }
    let complete = 0;
    await Promise.all(jobs.map(async (job) => {
      await job();
      complete += 1;
      progress('Loading selected room textures', 0.7 + 0.25 * complete / jobs.length);
    }));
    signal.throwIfAborted();

    // Lighting is all or nothing: mixing baked and unbaked groups would not match.
    const baked = !layerFailed && atlases.size > 0;
    let textureSize = 0;
    if (baked && bake) {
      const cache = new Map<string, Material>();
      for (const [group, atlas] of atlases) {
        for (const mesh of groups.get(group) ?? []) {
          swap(mesh, (material) => {
            const key = `${material.uuid}:${group}`;
            const next = cache.get(key) ?? bakedMaterial(material, atlas, bake.scale, unlit, lighting);
            cache.set(key, next);
            return next;
          });
        }
        textureSize = Math.max(textureSize, atlas.size);
      }
    } else {
      for (const { full, base } of atlases.values()) {
        for (const item of [full, base]) {
          item.dispose();
          textures.delete(item);
        }
      }
      atlases.clear();
    }
    const lights = !baked || unbakedSurfaces > 0 ? fallbackLights() : [];
    for (const { light } of lights) model.add(light);
    const assets: RoomAssets = {
      model, lights, emitters, interactions, raycast, baked, textureSize, screenSize, glass, triangles,
      atlases: atlases.size,
      monitor: screens.get(manifest.screens.monitor?.object ?? 'monitor_screen'),
      degraded: (!!bake && !baked) || screenFailed,
      detail(level) {
        let hidden = 0;
        for (const [object, detail] of detailNodes) {
          object.visible = detail <= level;
          if (!object.visible) hidden += 1;
        }
        return hidden;
      },
      dispose,
    };
    lighting.apply(assets);
    return assets;
  } catch (error) {
    dispose();
    throw error;
  }
}
