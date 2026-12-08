import {
  AgXToneMapping, HalfFloatType, NeutralToneMapping, PMREMGenerator, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
  type PerspectiveCamera, type Scene,
} from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import type { Tone } from './manifest';
import { detectTier, presetRenderCap, renderRatio, type Settings } from './settings';

export class Pipeline {
  readonly renderer: WebGLRenderer;
  readonly detected;
  readonly coarse = window.matchMedia('(pointer: coarse)').matches;
  /** Names of the passes the next frame runs, in order. `direct` means no composer. */
  passes: string[] = ['direct'];
  /** MSAA samples of the composer target. */
  samples = 0;
  /** Edge size of the active environment cube capture; 0 when reflections are off. */
  environmentSize = 0;
  private composer: EffectComposer | undefined;
  private fxaa: ShaderPass | undefined;
  private reflections: WebGLRenderTarget | undefined;
  private settings: Settings | undefined;
  private width = 1;
  private height = 1;
  private pixelRatio = 1;

  constructor(private readonly scene: Scene, private readonly camera: PerspectiveCamera, host: HTMLElement, tone?: Tone) {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    const context = canvas.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'default' });
    if (!context) throw new Error('The 3D room requires WebGL 2. The classic portfolio is available.');
    this.renderer = new WebGLRenderer({ canvas, context, alpha: true });
    this.renderer.setClearColor('#100b12', 0);
    this.renderer.toneMapping = tone?.mapping === 'agx' ? AgXToneMapping : NeutralToneMapping;
    this.renderer.toneMappingExposure = tone?.exposure ?? 0.7071;
    this.renderer.info.autoReset = false;
    const ext = context.getExtension('WEBGL_debug_renderer_info');
    const device = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    this.detected = detectTier({
      renderer: ext ? String(context.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '',
      maxTextureSize: this.renderer.capabilities.maxTextureSize,
      memory: device.deviceMemory,
      threads: navigator.hardwareConcurrency,
      coarse: this.coarse,
      saveData: device.connection?.saveData,
    });
    host.append(canvas);
  }

  configure(settings: Settings): void {
    const previous = this.settings;
    this.settings = settings;
    if (previous && previous.post === settings.post && previous.ao === settings.ao &&
      previous.aa === settings.aa && previous.bloom === settings.bloom) return;
    this.clearPost();
    if (settings.post === 'off') return;
    const high = settings.post === 'high';
    this.samples = settings.aa === 'msaa' ? Math.min(4, this.renderer.capabilities.maxSamples) : 0;
    const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: this.samples });
    const composer = new EffectComposer(this.renderer, target);
    this.composer = composer;
    this.passes = ['render'];
    composer.addPass(new RenderPass(this.scene, this.camera));
    if (settings.ao !== 'off') {
      const ao = new GTAOPass(this.scene, this.camera, 1, 1);
      const samples = settings.ao === 'high' ? (high ? 16 : 12) : 8;
      ao.updateGtaoMaterial({ radius: 0.22, thickness: 0.85, samples });
      ao.updatePdMaterial({ radius: high ? 8 : 4, samples: high ? 16 : 8, rings: 2 });
      ao.blendIntensity = settings.ao === 'high' ? 0.8 : 0.6;
      composer.addPass(ao);
      this.passes.push(`gtao-${samples}`);
    }
    if (settings.bloom > 0) {
      composer.addPass(new UnrealBloomPass(new Vector2(1, 1), settings.bloom * 0.65, high ? 0.42 : 0.24, 1.4));
      this.passes.push(`bloom-${settings.bloom}-${high ? 'wide' : 'tight'}`);
    }
    composer.addPass(new OutputPass());
    this.passes.push('output');
    if (settings.aa === 'fxaa') {
      this.fxaa = new ShaderPass(FXAAShader);
      composer.addPass(this.fxaa);
      this.passes.push('fxaa');
    } else if (settings.aa === 'smaa') {
      composer.addPass(new SMAAPass());
      this.passes.push('smaa');
    }
    this.resize(this.width, this.height, this.pixelRatio);
  }

  /** One static cube capture of the room itself, prefiltered for specular reflections. */
  capture(quality: Settings['reflections']): void {
    this.releaseEnvironment();
    if (quality === 'off') return;
    const size = quality === 'high' ? 256 : 128;
    const pmrem = new PMREMGenerator(this.renderer);
    try {
      this.reflections = pmrem.fromScene(this.scene, 0.045, 0.08, 12, { size, position: new Vector3(2.2, 1.17, -1.65) });
      this.scene.environment = this.reflections.texture;
      this.scene.environmentIntensity = 0.5;
      this.environmentSize = size;
    } finally {
      pmrem.dispose();
    }
  }

  ratio(resolution: number, adaptation: number): number {
    const preset = this.settings?.preset === 'auto' ? this.detected : this.settings?.preset;
    const cap = preset ? presetRenderCap(preset) : 2;
    return renderRatio(window.devicePixelRatio, this.coarse, resolution, adaptation, cap);
  }

  resize(width: number, height: number, ratio: number): void {
    this.width = width;
    this.height = height;
    this.pixelRatio = ratio;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height);
    this.composer?.setPixelRatio(ratio);
    this.composer?.setSize(width, height);
    this.fxaa?.uniforms.resolution?.value.set(1 / (width * ratio), 1 / (height * ratio));
  }

  /** The monitor view renders directly so the screen's transparent opening survives. */
  render(monitor: boolean): void {
    this.renderer.info.reset();
    if (this.composer && !monitor) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  private releaseEnvironment(): void {
    this.scene.environment = null;
    this.reflections?.dispose();
    this.reflections = undefined;
    this.environmentSize = 0;
  }

  private clearPost(): void {
    for (const pass of this.composer?.passes ?? []) pass.dispose();
    this.composer?.dispose();
    this.composer = undefined;
    this.fxaa = undefined;
    this.samples = 0;
    this.passes = ['direct'];
  }

  dispose(): void {
    this.clearPost();
    this.releaseEnvironment();
    this.renderer.dispose();
    if (!this.renderer.getContext().isContextLost()) this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
