import { clampDpr } from '@/lib/three/dpr';

export const fields = [
  ['preset', 'Preset', ['auto', 'low', 'medium', 'high', 'ultra'], ['AUTO', 'LOW', 'MEDIUM', 'HIGH', 'ULTRA']],
  ['lod', 'Geometry detail', [2, 1, 0], ['Low', 'Medium', 'Full']],
  ['texture', 'Texture quality', [512, 1024, 2048, 4096], ['512 px', '1024 px', '2048 px', '4096 px']],
  ['resolution', 'Render resolution', [0.65, 0.8, 1, 1.15], ['65%', '80%', '100%', '115%']],
  ['reflections', 'Reflections', ['off', 'static', 'high'], ['Off', 'Static', 'High']],
  ['ao', 'Ambient occlusion', ['off', 'low', 'high'], ['Off', 'Low', 'High']],
  ['bloom', 'Bloom', [0, 0.15, 0.3, 0.5], ['Off', 'Low', 'Medium', 'High']],
  ['aa', 'Anti-aliasing', ['off', 'fxaa', 'smaa', 'msaa'], ['Off', 'FXAA', 'SMAA', 'MSAA']],
  ['post', 'Post-processing', ['off', 'low', 'high'], ['Off', 'Low', 'High']],
  ['detail', 'Environment detail', [0, 1, 2], ['Low', 'Medium', 'Full']],
  ['adaptive', 'Adaptive resolution', [true, false], ['On', 'Off']],
  ['fps', 'Target FPS', [30, 60, 0], ['30', '60', 'Uncapped']],
  ['motion', 'Motion effects', [true, false], ['On', 'Off']],
  ['sensitivity', 'Camera sensitivity', [0.5, 1, 1.5], ['Slow', 'Normal', 'Fast']],
  ['volume', 'Ambient volume', [0, 0.25, 0.5, 0.75, 1], ['Muted', '25%', '50%', '75%', '100%']],
  ['reduced', 'Reduced motion', ['system', 'on'], ['Use system preference', 'Always reduce']],
  ['overlay', 'Performance overlay', [true, false], ['On', 'Off']],
] as const;

type Field = (typeof fields)[number];
export type Settings = { [F in Field as F[0]]: F[2][number] };
export type Tier = Exclude<Settings['preset'], 'auto'>;
export const tiers = ['low', 'medium', 'high', 'ultra'] as const;
const storageKey = 'hht-room-settings-v1';
/** Keys that describe the visitor, not the graphics profile; every preset keeps them. */
export const preferenceKeys: readonly string[] = ['sensitivity', 'volume', 'reduced', 'overlay', 'motion'];
/** Composer effects: choosing one while post-processing is off needs post-processing on. */
export const postKeys: readonly string[] = ['ao', 'bloom', 'aa'];

const defaults = { sensitivity: 1, volume: 0.25, reduced: 'system', overlay: false, motion: true } as const;
const graphics: Record<Tier, Omit<Settings, 'preset' | keyof typeof defaults>> = {
  low: { lod: 2, texture: 512, resolution: 0.65, reflections: 'off', ao: 'off', bloom: 0, aa: 'off', post: 'off', detail: 0, adaptive: true, fps: 30 },
  medium: { lod: 1, texture: 1024, resolution: 0.8, reflections: 'static', ao: 'off', bloom: 0.15, aa: 'fxaa', post: 'low', detail: 1, adaptive: true, fps: 60 },
  high: { lod: 0, texture: 2048, resolution: 1, reflections: 'static', ao: 'low', bloom: 0.3, aa: 'smaa', post: 'high', detail: 2, adaptive: true, fps: 60 },
  ultra: { lod: 0, texture: 4096, resolution: 1.15, reflections: 'high', ao: 'high', bloom: 0.3, aa: 'msaa', post: 'high', detail: 2, adaptive: true, fps: 60 },
};

export function presetSettings(preset: Settings['preset'], tier: Tier, preferences: Settings | typeof defaults = defaults): Settings {
  const { sensitivity, volume, reduced, overlay, motion } = preferences;
  return { ...graphics[preset === 'auto' ? tier : preset], preset, sensitivity, volume, reduced, overlay, motion };
}

export function parseSettings(raw: unknown, tier: Tier): Settings {
  if (typeof raw !== 'object' || raw === null) return presetSettings('auto', tier);
  const data = raw as Record<string, unknown>;
  const preset = fields[0][2].find((value) => value === data.preset) ?? 'auto';
  const result = presetSettings(preset, tier);
  for (const [key, , choices] of fields) {
    const value = choices.find((choice) => choice === data[key]);
    // Auto resolves graphics on the current device. User overrides are retained on manual profiles.
    if (value !== undefined && (preset !== 'auto' || key in defaults)) Object.assign(result, { [key]: value });
  }
  return result;
}

export function loadSettings(tier: Tier, storage?: Pick<Storage, 'getItem'>): Settings {
  try {
    return parseSettings(JSON.parse((storage ?? localStorage).getItem(storageKey) ?? 'null'), tier);
  } catch {
    return presetSettings('auto', tier);
  }
}

export function saveSettings(settings: Settings, storage?: Pick<Storage, 'setItem'>): void {
  try {
    (storage ?? localStorage).setItem(storageKey, JSON.stringify(settings));
  } catch {
    // The room can still use preferences for this visit.
  }
}

export interface Capabilities {
  renderer: string;
  maxTextureSize: number;
  memory?: number | undefined;
  threads: number;
  coarse: boolean;
  saveData?: boolean | undefined;
}

export function detectTier({ renderer, maxTextureSize, memory, threads, coarse, saveData }: Capabilities): Tier {
  if (coarse || saveData || maxTextureSize < 4096 || (memory && memory <= 4) || threads <= 4 ||
    /swiftshader|llvmpipe|software renderer|microsoft basic/i.test(renderer)) return 'low';
  if (maxTextureSize >= 8192 && threads >= 8 && (memory ?? 0) >= 8 &&
    /geforce (?:rtx|gtx)|radeon rx|apple m[1-9]/i.test(renderer)) return 'high';
  return 'medium';
}

export class AdaptiveResolution {
  scale = 1;
  private slow = 0;
  private fast = 0;
  private cooldown = 0;

  sample(frameMs: number, targetFps: number): 'down' | 'up' | 'hold' {
    if (this.cooldown > 0) {
      this.cooldown -= 1;
      return 'hold';
    }
    const target = 1000 / (targetFps || 60);
    this.slow = frameMs > target * 1.18 ? this.slow + 1 : 0;
    this.fast = frameMs <= target * 1.04 ? this.fast + 1 : 0;
    if (this.slow >= 3) {
      this.slow = 0;
      this.cooldown = 5;
      if (this.scale <= 0.6) return 'down';
      this.scale = Math.max(0.6, this.scale - 0.15);
    } else if (this.fast >= 8 && this.scale < 1) {
      this.fast = 0;
      this.cooldown = 5;
      this.scale = Math.min(1, this.scale + 0.1);
      return 'up';
    }
    return 'hold';
  }
}

/** Canvas pixel ratio: the shared device clamp, then the visitor's scale and the adaptive scale. */
export function renderRatio(device: number, coarse: boolean, resolution: number, adaptation: number): number {
  return Math.min(2, Math.max(0.35, clampDpr(device, coarse) * resolution * adaptation));
}

/** LOW draws the bake straight to the surface unless the visitor asks for reflections. */
export function isUnlit(settings: Pick<Settings, 'preset' | 'reflections'>, tier: Tier): boolean {
  return (settings.preset === 'auto' ? tier : settings.preset) === 'low' && settings.reflections === 'off';
}

/** requestAnimationFrame gate that holds a target rate on any display refresh rate. */
export class FrameLimiter {
  private due = 0;

  /** `fps` 0 is uncapped. */
  accept(now: number, fps: number): boolean {
    if (!fps) return true;
    const interval = 1000 / fps;
    // Absorb VSync timestamp jitter (e.g. 60 Hz ticks arriving slightly before a 33.3 ms 30 FPS due time).
    const tolerance = Math.min(6, interval * 0.25);
    if (now < this.due - tolerance) return false;
    this.due = now - this.due > interval ? now + interval : this.due + interval;
    return true;
  }

  reset(): void { this.due = 0; }
}
