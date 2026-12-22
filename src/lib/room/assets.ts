import {
  Box3, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, NoColorSpace, RedFormat, RepeatWrapping, SRGBColorSpace,
  DataTexture, TextureLoader, Vector3, type BufferGeometry, type Material, type MeshStandardMaterial, type Texture,
} from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { withBase } from '@/lib/url';
import {
  isInteraction, lightLayers, parseManifest, pickSize, type InteractionId, type RoomManifest, type ScreenId,
} from './manifest';
import { emitterFor, glassMaterial, litMaterial, screenMaterial, type Emitter, type Lighting, type Lightmaps } from './materials';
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
      progress('Downloading room geometry', Math.min(0.5, 0.05 + 0.45 * loaded / total));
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

export type RigId = 'desk' | 'chair';
export interface RoomAssets {
  model: Group;
  rigs: Record<RigId, Group>;
  emitters: Emitter[];
  interactions: Map<InteractionId, Mesh[]>;
  /** Meshes the pointer can hit; what is drawn is merged and has no identity. */
  raycast: Mesh[];
  screens: Partial<Record<ScreenId, Mesh>>;
  /** A requested texture could not be used. */
  degraded: boolean;
  /** Largest lightmap edge in use. */
  textureSize: number;
  screenSize: number;
  lightmaps: number;
  surfaces: number;
  glass: number;
  triangles: number;
  detail(level: number): number;
  dispose(): void;
}

export interface LoadOptions {
  settings: Pick<Settings, 'lod' | 'texture'>;
  /** LOW: baked light straight to the surface, no specular layer. */
  unlit: boolean;
  maxTextureSize: number;
  anisotropy: number;
  /** Sends a finished texture to the graphics card while the rest still downloads. */
  upload(texture: Texture): void;
}

/** Meshes that share a material, a moving part and a detail level are drawn in one call. */
interface Batch { material: Material; rig: RigId | undefined; detail: number; order: number; meshes: Mesh[] }

const attributes = ['position', 'normal', 'uv', 'uv1', 'color'] as const;

/** Bake the node transform in and keep only the attributes the materials read. */
function flatten(mesh: Mesh): BufferGeometry {
  const geometry = mesh.geometry.clone();
  for (const name of Object.keys(geometry.attributes)) {
    if (!(attributes as readonly string[]).includes(name)) geometry.deleteAttribute(name);
  }
  return geometry.applyMatrix4(mesh.matrixWorld);
}

export async function loadAssets(
  manifest: RoomManifest, { settings, unlit, maxTextureSize, anisotropy, upload }: LoadOptions, lighting: Lighting,
  signal: AbortSignal, progress: Progress,
): Promise<RoomAssets> {
  const lod = manifest.lods[settings.lod];
  const limit = Math.min(settings.texture, maxTextureSize);
  const textures = new Set<Texture>();
  const materials = new Set<Material>();
  const geometries = new Set<BufferGeometry>();
  const loader = new TextureLoader();
  let degraded = false;
  function dispose(): void {
    for (const item of [...textures, ...materials, ...geometries]) item.dispose();
  }
  async function texture(path: string): Promise<Texture> {
    const loaded = await loader.loadAsync(withBase(path));
    textures.add(loaded);
    loaded.flipY = false;
    loaded.anisotropy = anisotropy;
    loaded.minFilter = LinearMipmapLinearFilter;
    loaded.magFilter = LinearFilter;
    return loaded;
  }

  // Textures and geometry download side by side; nothing waits for the model to be parsed.
  const lightmaps = new Map<string, Lightmaps>();
  const surfaces = new Map<string, Texture>();
  const screens = new Map<ScreenId, { map: Texture; size: number }>();
  const optional = async (job: Promise<void>) => job.catch(() => { degraded = true; });
  const jobs: Promise<void>[] = [];
  for (const [group, { sizes, lamp, scale }] of Object.entries(manifest.bake.groups)) {
    if (!sizes.length) continue;
    const size = pickSize(sizes, limit) ?? Math.min(...sizes);
    jobs.push(Promise.all(lightLayers.map(async (layer) => {
      const edge = layer === 'lamp' ? Math.min(size, lamp) : size;
      const map = await texture(manifest.bake.pattern.replace('{group}', group).replace('{layer}', layer).replace('{size}', String(edge)));
      map.channel = 1;
      map.format = RedFormat;
      map.colorSpace = NoColorSpace;
      upload(map);
      return map;
    })).then(([day, led, lampMap]) => { lightmaps.set(group, { day: day!, led: led!, lamp: lampMap!, scale, size }); })
      .catch(() => {
        // Even light instead of a black room.
        degraded = true;
        const flat = (value: number) => {
          const map = new DataTexture(new Uint8Array([value]), 1, 1, RedFormat);
          map.needsUpdate = true;
          textures.add(map);
          return map;
        };
        lightmaps.set(group, { day: flat(150), led: flat(60), lamp: flat(60), scale, size: 1 });
      }));
  }
  for (const [name, sizes] of Object.entries(manifest.surfaces.sizes)) {
    const relief = name.endsWith('_n');
    if (relief && unlit) continue;
    const size = pickSize(sizes, name === 'atlas' ? limit * 2 : limit) ?? Math.min(...sizes);
    jobs.push(optional(texture(manifest.surfaces.pattern.replace('{name}', name).replace('{size}', String(size))).then((map) => {
      map.colorSpace = relief ? NoColorSpace : SRGBColorSpace;
      map.wrapS = map.wrapT = RepeatWrapping;
      if (name === 'palette') {
        // Flat colour swatches: mip levels would blend neighbours together.
        map.generateMipmaps = false;
        map.minFilter = LinearFilter;
      }
      upload(map);
      surfaces.set(name, map);
    })));
  }
  for (const [id, screen] of Object.entries(manifest.screens) as [ScreenId, NonNullable<RoomManifest['screens'][ScreenId]>][]) {
    const available = Object.keys(screen.textures).map(Number);
    const size = pickSize(available, limit) ?? Math.min(...available);
    jobs.push(optional(texture(screen.textures[size]!).then((map) => {
      map.colorSpace = SRGBColorSpace;
      upload(map);
      screens.set(id, { map, size });
    })));
  }
  let complete = 0;
  const loadingTextures = Promise.all(jobs.map(async (job) => {
    await job;
    complete += 1;
    progress('Loading room textures', 0.55 + 0.35 * complete / jobs.length);
  }));

  try {
    const decode = async () => {
      const blob = await modelBytes(withBase(modelPath + lod.file), lod.bytes, signal, progress);
      signal.throwIfAborted();
      const draco = new DRACOLoader().setDecoderPath(withBase('/draco/')).setWorkerLimit(2);
      return new GLTFLoader().setDRACOLoader(draco).parseAsync(blob, withBase(modelPath)).finally(() => draco.dispose());
    };
    const [gltf] = await Promise.all([decode(), loadingTextures]);
    signal.throwIfAborted();
    progress('Building the room', 0.94);
    const source = gltf.scene;
    source.updateMatrixWorld(true);

    const model = new Group();
    const rigs: Record<RigId, Group> = { desk: new Group(), chair: new Group() };
    rigs.chair.position.set(...manifest.rigs.chair.pivot);
    model.add(rigs.desk, rigs.chair);
    model.updateMatrixWorld(true);

    const named = new Map(manifest.interactions.flatMap(({ id, objects }) => objects.map((name) => [name, id] as const)));
    const screenObjects = new Map(Object.entries(manifest.screens).map(([id, screen]) => [screen.object, id as ScreenId]));
    const interactions = new Map<InteractionId, Mesh[]>();
    const raycast: Mesh[] = [];
    const screenMeshes: Partial<Record<ScreenId, Mesh>> = {};
    const emitters: Emitter[] = [];
    const batches = new Map<string, Batch>();
    const made = new Map<string, Material>();
    let glass = 0;
    let triangles = 0;
    let screenSize = 0;

    const surfaceFor = (material: MeshStandardMaterial) => {
      const { map, nrm } = material.userData as { map?: string; nrm?: string };
      return { map: map ? surfaces.get(map) : undefined, normalMap: nrm ? surfaces.get(nrm) : undefined };
    };
    function once(key: string, make: () => Material): Material {
      let material = made.get(key);
      if (!material) {
        material = make();
        made.set(key, material);
        materials.add(material);
      }
      return material;
    }

    const meshes: Mesh[] = [];
    source.traverse((object) => { if (isMesh(object)) meshes.push(object); });
    for (const mesh of meshes) {
      geometries.add(mesh.geometry);
      const original = mesh.material as MeshStandardMaterial;
      materials.add(original);
      const names = nodeNames(mesh);
      const rig = meta(mesh, 'rig') as RigId | undefined;
      const count = Math.floor((mesh.geometry.index?.count ?? mesh.geometry.getAttribute('position').count) / 3);
      triangles += count;
      const interaction = names.map((name) => named.get(name)).find(Boolean) ?? meta(mesh, 'interact');
      const screen = names.map((name) => screenObjects.get(name)).find(Boolean);
      const seeThrough = original.userData.glass !== undefined;
      const group = meta(mesh, 'bake_group') as string;
      const detail = Number(meta(mesh, 'detail') ?? 0);
      const parent = rig ? rigs[rig] : model;

      if (screen) {
        const loaded = screens.get(screen);
        if (loaded) {
          mesh.material = once(`screen:${screen}`, () => screenMaterial(loaded.map, lighting, manifest.exposure));
          screenSize = Math.max(screenSize, loaded.size);
        }
        screenMeshes[screen] = mesh;
        parent.attach(mesh);
      } else {
        let material: Material;
        let order = 0;
        const bake = manifest.bake.groups[group];
        const onVertices = mesh.geometry.hasAttribute('color');
        const lights = onVertices ? bake?.scale : mesh.geometry.hasAttribute('uv1') ? lightmaps.get(group) : undefined;
        if (seeThrough) {
          glass += 1;
          order = 2;
          material = once(`glass:${original.name}`, () => glassMaterial(original));
        } else if (meta(mesh, 'emissive') === true || !lights) {
          material = once(`emit:${original.name}`, () => {
            const emitter = emitterFor(original);
            emitters.push(emitter);
            return emitter.material;
          });
        } else {
          if (original.userData.cutout === 'blend') order = 1;
          material = once(`${group}:${original.name}`, () => litMaterial(original, lights, surfaceFor(original), unlit, lighting));
        }
        const key = `${rig ?? ''}:${detail}:${material.uuid}`;
        const batch = batches.get(key) ?? { material, rig, detail, order, meshes: [] };
        batch.meshes.push(mesh);
        batches.set(key, batch);
        // Picking uses the separate parts, which are never drawn (layer 1).
        mesh.layers.set(1);
        parent.attach(mesh);
      }
      if (!seeThrough || isInteraction(interaction)) raycast.push(mesh);
      if (isInteraction(interaction)) {
        const hits = interactions.get(interaction) ?? [];
        hits.push(mesh);
        interactions.set(interaction, hits);
      }
    }

    model.updateMatrixWorld(true);
    const drawn: { mesh: Mesh; detail: number }[] = [];
    for (const { material, rig, detail, order, meshes: parts } of batches.values()) {
      const pieces = parts.map(flatten);
      const shared = attributes.filter((name) => pieces.every((piece) => piece.hasAttribute(name)));
      for (const piece of pieces) {
        for (const name of attributes) if (!shared.includes(name)) piece.deleteAttribute(name);
      }
      const geometry = pieces.length > 1 ? mergeGeometries(pieces) : pieces[0]!;
      if (pieces.length > 1) for (const piece of pieces) piece.dispose();
      geometries.add(geometry);
      const mesh = new Mesh(geometry, material);
      mesh.renderOrder = order;
      mesh.name = `${rig ?? 'room'}:${material.name}`;
      model.add(mesh);
      if (rig) rigs[rig].attach(mesh);
      drawn.push({ mesh, detail });
    }
    lighting.apply(emitters);
    return {
      model, rigs, emitters, interactions, raycast, screens: screenMeshes, degraded, screenSize, glass, triangles, dispose,
      textureSize: Math.max(...[...lightmaps.values()].map(({ size }) => size)),
      lightmaps: lightmaps.size, surfaces: surfaces.size,
      detail(level) {
        let hidden = 0;
        for (const { mesh, detail } of drawn) {
          mesh.visible = detail <= level;
          if (!mesh.visible) hidden += 1;
        }
        return hidden;
      },
    };
  } catch (error) {
    await loadingTextures.catch(() => {});
    dispose();
    throw error;
  }
}

/** World box of a set of parts, for camera framing and highlights. */
export function boundsOf(meshes: Iterable<Mesh>, target = new Box3()): Box3 {
  target.makeEmpty();
  for (const mesh of meshes) target.expandByObject(mesh);
  return target;
}

export const boxOf = ({ min, max }: { min: readonly number[]; max: readonly number[] }): Box3 =>
  new Box3(new Vector3().fromArray(min), new Vector3().fromArray(max));
