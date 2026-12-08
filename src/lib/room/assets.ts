import {
  AmbientLight, Color, Group, HemisphereLight, MeshBasicMaterial, MeshStandardMaterial, PointLight,
  SRGBColorSpace, TextureLoader, type Mesh, type Object3D, type Texture,
} from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { disposeObject3D } from '@/lib/three/dispose';
import { withBase } from '@/lib/url';
import { isInteraction, parseManifest, pickSize, type InteractionId, type RoomManifest } from './manifest';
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

function isMesh(object: Object3D): object is Mesh {
  return (object as Mesh).isMesh === true;
}

export function visibleInRoom(mesh: Object3D): boolean {
  for (let object: Object3D | null = mesh; object; object = object.parent) {
    if (!object.visible) return false;
  }
  return true;
}

export class Lighting {
  private readonly initial: Color;
  private readonly lightColor: Color;
  private readonly normalized = new Color(1, 1, 1);
  readonly uniforms = {
    roomLedColor: { value: this.normalized },
    roomLedLevel: { value: 1 },
    roomAmbient: { value: 1 },
  };
  private color = 'crimson';
  private level = 1;
  private ambient = 1;

  constructor(color: string) {
    this.initial = new Color(color);
    this.lightColor = this.initial.clone();
  }

  update(color: string, level: number, ambient: number): void {
    this.color = color;
    this.level = level;
    this.ambient = ambient;
    this.lightColor.copy(this.initial);
    if (color !== 'crimson' && color !== 'off') this.lightColor.set(color);
    this.normalized.setRGB(1, 1, 1);
    if (color !== 'crimson' && color !== 'off') {
      this.normalized.setRGB(
        this.lightColor.r / Math.max(0.07, this.initial.r),
        this.lightColor.g / Math.max(0.07, this.initial.g),
        this.lightColor.b / Math.max(0.07, this.initial.b),
      );
    }
    this.uniforms.roomLedLevel.value = color === 'off' ? 0 : level;
    this.uniforms.roomAmbient.value = ambient;
  }

  apply(assets: RoomAssets): void {
    const led = this.color === 'off' ? 0 : this.level;
    for (const light of assets.lights) {
      light.light.intensity = light.intensity * (light.led ? led : this.ambient);
      if (light.led) light.light.color.copy(this.lightColor);
    }
    for (const material of assets.emitters) {
      material.emissive.copy(this.lightColor);
      material.emissiveIntensity = (assets.emission.get(material) ?? 1) * led;
    }
  }
}

interface Atlas {
  full: Texture;
  base: Texture;
  size: number;
}

function bakedMaterial(source: MeshStandardMaterial, atlas: Atlas, scale: number, low: boolean, lighting: Lighting) {
  const material = low
    ? new MeshBasicMaterial({ map: atlas.full, side: source.side })
    : new MeshStandardMaterial({
        color: 0, emissive: 0xffffff, emissiveMap: atlas.full, emissiveIntensity: scale,
        roughness: source.roughness, metalness: source.metalness, side: source.side,
      });
  // Black diffuse avoids lighting the baked albedo twice. Preserve a coloured F0 for metallic materials.
  const metalColor = source.color.clone();
  material.customProgramCacheKey = () => `room-bake-v1-${low}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, lighting.uniforms, {
      roomBase: { value: atlas.base },
      roomScale: { value: scale },
      roomMetalColor: { value: metalColor },
    });
    shader.fragmentShader = `
      uniform sampler2D roomBase;
      uniform vec3 roomLedColor;
      uniform float roomLedLevel;
      uniform float roomAmbient;
      uniform float roomScale;
      uniform vec3 roomMetalColor;
      vec3 roomLighting(vec3 full, vec3 base) {
        return max(vec3(0.0), base * roomAmbient + (full - base) * roomLedColor * roomLedLevel);
      }
    ` + shader.fragmentShader;
    if (low) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
        diffuseColor.rgb *= roomScale * roomLighting(texture2D(map, vMapUv).rgb, texture2D(roomBase, vMapUv).rgb);
      `);
    } else {
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <emissivemap_fragment>', `
          totalEmissiveRadiance *= roomLighting(texture2D(emissiveMap, vEmissiveMapUv).rgb, texture2D(roomBase, vEmissiveMapUv).rgb);
        `)
        .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( roomMetalColor, opacity );')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.diffuseColor = vec3(0.0);');
    }
  };
  return material;
}

function fallbackLights(): RoomAssets['lights'] {
  const lights: RoomAssets['lights'] = [];
  function point(color: string, intensity: number, position: [number, number, number], led = false) {
    const light = new PointLight(color, intensity, 5, 2);
    light.position.set(...position);
    lights.push({ light, intensity, led });
  }
  const sky = new HemisphereLight('#c0d3ef', '#b06c53', 0.5);
  lights.push({ light: sky, intensity: 0.5, led: false });
  const fill = new AmbientLight('#a6b9ff', 0.13);
  lights.push({ light: fill, intensity: 0.13, led: false });
  point('#ff1630', 17, [0.75, 2.48, -1.2], true);
  point('#ff1630', 22, [2.85, 2.40, -2.85], true);
  point('#ff1630', 6.4, [2.85, 0.88, -3.22], true);
  point('#ffc18e', 2.8, [0.46, 1.20, -1.68]);
  point('#afcbff', 2.9, [2.79, 1.22, -2.94]);
  return lights;
}

export interface RoomAssets {
  model: Group;
  lights: { light: PointLight | AmbientLight | HemisphereLight; intensity: number; led: boolean }[];
  interactions: Map<InteractionId, Mesh[]>;
  raycast: Mesh[];
  monitor: Mesh | undefined;
  emitters: Set<MeshStandardMaterial>;
  emission: Map<MeshStandardMaterial, number>;
  baked: boolean;
  degraded: boolean;
  textureSize: number;
  detail(level: number): number;
  dispose(): void;
}

export async function loadAssets(
  manifest: RoomManifest, settings: Settings, lighting: Lighting, maxTextureSize: number,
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

  const sources = new Set<MeshStandardMaterial>();
  const ownedTextures = new Set<Texture>();
  const detailNodes = new Map<Object3D, number>();
  const raycast: Mesh[] = [];
  const interactions = new Map<InteractionId, Mesh[]>();
  const emitters = new Set<MeshStandardMaterial>();
  const emission = new Map<MeshStandardMaterial, number>();
  const atlases = new Map<string, Atlas>();
  let textureSize = 0;
  const bake = manifest.bake;
  const limit = Math.min(settings.texture, maxTextureSize);
  const textureLoader = new TextureLoader();
  const named = new Map(manifest.interactions.flatMap(({ id, objects }) => objects.map((name) => [name, id] as const)));
  function dispose(): void {
    disposeObject3D(model);
    for (const material of sources) material.dispose();
    for (const texture of ownedTextures) texture.dispose();
  }

  try {
    signal.throwIfAborted();
    model.updateMatrixWorld(true);
    const screenObjects = new Map<string, Mesh>();
    const groups = new Map<string, Mesh[]>();
    model.traverse((object) => {
      if (typeof object.userData.detail === 'number') detailNodes.set(object, object.userData.detail);
      if (!isMesh(object)) return;
      raycast.push(object);
      for (let node: Object3D | null = object; node; node = node.parent) {
        const id = named.get(node.name) ?? node.userData.interact;
        if (!isInteraction(id)) continue;
        const hits = interactions.get(id) ?? [];
        hits.push(object);
        interactions.set(id, hits);
        break;
      }
      if (object.name === 'monitor_screen' || object.name === 'laptop_screen' ||
        Object.values(manifest.screens).some(({ object: name }) => name === object.name)) screenObjects.set(object.name, object);
      if (object.userData.emissive && /^(light_(cove|desk)_strip|led_|neon_|mouse_led|.*_neon)/i.test(object.name)) {
        const clone = (material: MeshStandardMaterial) => {
          if (!material.isMeshStandardMaterial) return material;
          sources.add(material);
          const copy = material.clone();
          emitters.add(copy);
          emission.set(copy, copy.emissiveIntensity);
          return copy;
        };
        object.material = Array.isArray(object.material) ? object.material.map(clone) : clone(object.material);
      }
      const group = object.userData.bake_group;
      if (typeof group === 'string' && Object.hasOwn(bake?.groups ?? {}, group) && !object.userData.emissive && object.geometry.hasAttribute('uv1')) {
        const meshes = groups.get(group) ?? [];
        meshes.push(object);
        groups.set(group, meshes);
      }
    });

    const jobs: (() => Promise<void>)[] = [];
    let layerFailed = !!bake && groups.size === 0;
    let screenFailed = false;
    async function texture(path: string, channel: number): Promise<Texture> {
      const loaded = await textureLoader.loadAsync(withBase(path));
      ownedTextures.add(loaded);
      loaded.flipY = false;
      loaded.colorSpace = SRGBColorSpace;
      loaded.channel = channel;
      loaded.anisotropy = settings.texture >= 2048 ? 4 : 1;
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
        const pair = await Promise.allSettled([texture(path('full', size), 1), texture(path('base', baseSize), 1)]);
        const [full, base] = pair;
        if (full.status === 'fulfilled' && base.status === 'fulfilled') {
          atlases.set(group, { full: full.value, base: base.value, size });
        } else {
          layerFailed = true;
        }
      });
    }

    for (const screen of Object.values(manifest.screens)) {
      const mesh = screenObjects.get(screen.object);
      const size = pickSize(Object.keys(screen.textures).map(Number), limit);
      const path = size ? screen.textures[size] : undefined;
      if (!mesh || !path || !size) continue;
      jobs.push(async () => {
        try {
          const map = await texture(path, 0);
          for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) sources.add(material);
          mesh.material = new MeshBasicMaterial({ map, toneMapped: false });
          textureSize = Math.max(textureSize, size);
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
    if (bake && !layerFailed) {
      for (const [group, atlas] of atlases) {
        for (const mesh of groups.get(group) ?? []) {
          const replace = (material: MeshStandardMaterial) => {
            if (!material.isMeshStandardMaterial) return material;
            sources.add(material);
            return bakedMaterial(material, atlas, bake.scale, settings.preset === 'low' || (settings.preset === 'auto' && settings.lod === 2 && settings.texture === 512), lighting);
          };
          mesh.material = Array.isArray(mesh.material) ? mesh.material.map(replace) : replace(mesh.material);
        }
        textureSize = Math.max(textureSize, atlas.size);
      }
    } else if (layerFailed) {
      // Some layers may have downloaded before another layer failed.
      const screenTextures = new Set([...screenObjects.values()].flatMap(({ material }) =>
        Array.isArray(material) ? [] : [(material as MeshBasicMaterial).map]));
      for (const item of ownedTextures) {
        if (!screenTextures.has(item)) {
          item.dispose();
          ownedTextures.delete(item);
        }
      }
    }
    const baked = atlases.size > 0 && !layerFailed;
    const lights = baked ? [] : fallbackLights();
    for (const { light } of lights) model.add(light);
    const assets: RoomAssets = {
      model, lights, interactions, raycast, monitor: screenObjects.get(manifest.screens.monitor?.object ?? 'monitor_screen'),
      emitters, emission, baked, degraded: layerFailed || screenFailed, textureSize,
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
