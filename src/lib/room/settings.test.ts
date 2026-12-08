import { describe, expect, it } from 'vitest';
import { DPR_MAX_FINE } from '@/lib/three/dpr';
import {
  AdaptiveResolution, detectTier, loadSettings, parseSettings, presetRenderCap, presetSettings, renderRatio, saveSettings,
} from './settings';

describe('room graphics settings', () => {
  it('selects a tier from the current hardware and connection', () => {
    const fast = { renderer: 'NVIDIA GeForce RTX 3070', threads: 12, memory: 8, maxTextureSize: 16384, coarse: false };
    expect(detectTier(fast)).toBe('high');
    expect(detectTier({ ...fast, renderer: 'Intel UHD' })).toBe('medium');
    expect(detectTier({ ...fast, renderer: 'ANGLE SwiftShader Device' })).toBe('low');
    expect(detectTier({ ...fast, coarse: true })).toBe('low');
    expect(detectTier({ ...fast, saveData: true })).toBe('low');
  });

  it('applies preset differences while preserving preferences', () => {
    const low = presetSettings('low', 'high');
    const high = presetSettings('high', 'low', { ...low, volume: 0.75 });
    expect(low).toMatchObject({ lod: 2, texture: 512, post: 'off', fps: 30 });
    expect(high).toMatchObject({ lod: 0, texture: 2048, post: 'high', volume: 0.75 });
    expect(presetSettings('ultra', 'low')).toMatchObject({ texture: 4096, reflections: 'high', aa: 'msaa' });
  });

  it('validates stored fields and re-detects Auto graphics', () => {
    expect(parseSettings({ preset: 'high', lod: 99, texture: '512', sensitivity: 1.5 }, 'low'))
      .toMatchObject({ lod: 0, texture: 2048, sensitivity: 1.5 });
    expect(parseSettings({ preset: 'auto', texture: 4096, reduced: 'on' }, 'low'))
      .toMatchObject({ preset: 'auto', texture: 512, reduced: 'on' });
    let saved = '';
    const storage = { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; } };
    const settings = { ...presetSettings('medium', 'low'), overlay: true, volume: 0.5 } as const;
    saveSettings(settings, storage);
    expect(loadSettings('low', storage)).toEqual(settings);
    expect(loadSettings('low', { getItem: () => '{' })).toEqual(presetSettings('auto', 'low'));
    expect(() => saveSettings(settings, { setItem: () => { throw new Error('Storage blocked'); } })).not.toThrow();
  });
});

describe('adaptive room resolution', () => {
  it('uses a sustained load threshold, cooldown and slower recovery', () => {
    const controller = new AdaptiveResolution();
    controller.sample(42, 30);
    controller.sample(41, 30);
    expect(controller.scale).toBe(1);
    controller.sample(41, 30);
    expect(controller.scale).toBeCloseTo(0.85);
    for (let i = 0; i < 5 + 7; i += 1) controller.sample(33, 30);
    expect(controller.scale).toBeCloseTo(0.85);
    expect(controller.sample(33, 30)).toBe('up');
    expect(controller.scale).toBeCloseTo(0.95);
  });

  it('requests a lower preset only after sustained pressure at the resolution floor', () => {
    const controller = new AdaptiveResolution();
    let decision;
    for (let i = 0; i < 27; i += 1) decision = controller.sample(50, 60);
    expect(controller.scale).toBe(0.6);
    expect(decision).toBe('down');
  });
});

describe('preset DPR caps', () => {
  it('caps each preset at an absolute canvas ratio', () => {
    expect(presetRenderCap('low')).toBe(1);
    expect(presetRenderCap('medium')).toBe(1.25);
    expect(presetRenderCap('high')).toBe(DPR_MAX_FINE);
    expect(presetRenderCap('ultra')).toBe(DPR_MAX_FINE);
  });

  it('keeps the documented preset defaults and clamps overrides', () => {
    expect(renderRatio(1, false, 0.65, 1, presetRenderCap('low'))).toBeCloseTo(0.65);
    expect(renderRatio(1, false, 0.8, 1, presetRenderCap('medium'))).toBeCloseTo(0.8);
    expect(renderRatio(1, false, 1, 1, presetRenderCap('high'))).toBe(1);
    expect(renderRatio(1, false, 1.15, 1, presetRenderCap('ultra'))).toBeCloseTo(1.15);
    expect(renderRatio(2, false, 0.65, 1, presetRenderCap('low'))).toBe(1);
    expect(renderRatio(2, false, 0.8, 1, presetRenderCap('medium'))).toBe(1.25);
    expect(renderRatio(2, false, 1.15, 1, presetRenderCap('ultra'))).toBe(DPR_MAX_FINE);
    expect(renderRatio(3, false, 1.15, 1, presetRenderCap('high'))).toBe(DPR_MAX_FINE);
    expect(renderRatio(3, false, 1.15, 0.85, presetRenderCap('low'))).toBeCloseTo(0.85);
  });

  it('keeps the shared floor and the legacy default cap', () => {
    expect(renderRatio(1, false, 0.65, 0.6, presetRenderCap('low'))).toBeCloseTo(0.39);
    expect(renderRatio(1, false, 0.65, 0.01)).toBe(0.35);
    expect(renderRatio(2, false, 1.15, 1)).toBe(2);
  });
});
