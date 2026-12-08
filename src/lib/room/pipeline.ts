import {
  AgXToneMapping, HalfFloatType, PMREMGenerator, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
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
import { clampDpr } from '@/lib/three/dpr';
import { detectTier, type Settings } from './settings';

export class Pipeline {
  readonly renderer: WebGLRenderer;
  readonly detected;
  readonly coarse = window.matchMedia('(pointer: coarse)').matches;
  private composer: EffectComposer | undefined;
  private fxaa: ShaderPass | undefined;
  private reflections: WebGLRenderTarget | undefined;
  private settings: Settings | undefined;
  private width = 1;
  private height = 1;
  private pixelRatio = 1;

  constructor(private readonly scene: Scene, private readonly camera: PerspectiveCamera, host: HTMLElement) {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    const context = canvas.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'default' });
    if (!context) throw new Error('The 3D room requires WebGL 2. The classic portfolio is available.');
    this.renderer = new WebGLRenderer({ canvas, context, alpha: true });
    this.renderer.setClearColor('#100b12', 0);
    this.renderer.toneMapping = AgXToneMapping;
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
    const samples = settings.aa === 'msaa' ? Math.min(4, this.renderer.capabilities.maxSamples) : 0;
    const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples });
    const composer = new EffectComposer(this.renderer, target);
    this.composer = composer;
    composer.addPass(new RenderPass(this.scene, this.camera));
    if (settings.ao !== 'off') {
      const ao = new GTAOPass(this.scene, this.camera, 1, 1);
      const high = settings.ao === 'high' && settings.post === 'high';
      ao.updateGtaoMaterial({ radius: 0.22, thickness: 0.85, samples: high ? 16 : 8 });
      ao.updatePdMaterial({ radius: high ? 8 : 4, samples: high ? 16 : 8, rings: 2 });
      ao.blendIntensity = 0.65;
      composer.addPass(ao);
    }
    if (settings.bloom > 0) {
      composer.addPass(new UnrealBloomPass(new Vector2(1, 1), settings.bloom, settings.post === 'high' ? 0.6 : 0.28, 0.9));
    }
    composer.addPass(new OutputPass());
    if (settings.aa === 'fxaa') {
      this.fxaa = new ShaderPass(FXAAShader);
      composer.addPass(this.fxaa);
    } else if (settings.aa === 'smaa') {
      composer.addPass(new SMAAPass());
    }
    this.resize(this.width, this.height, this.pixelRatio);
  }

  capture(quality: Settings['reflections']): void {
    this.scene.environment = null;
    this.reflections?.dispose();
    this.reflections = undefined;
    if (quality === 'off') return;
    const pmrem = new PMREMGenerator(this.renderer);
    try {
      this.reflections = pmrem.fromScene(this.scene, 0.045, 0.08, 12, {
        size: quality === 'high' ? 256 : 128,
        position: new Vector3(2.2, 1.17, -1.65),
      });
      this.scene.environment = this.reflections.texture;
      this.scene.environmentIntensity = 0.5;
    } finally {
      pmrem.dispose();
    }
  }

  ratio(resolution: number, adaptation: number): number {
    const device = window.devicePixelRatio || 1;
    // Render scale may exceed 100%, within the shared coarse/fine DPR limit.
    return clampDpr(Math.max(0.35, device * resolution * adaptation), this.coarse);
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

  render(monitor: boolean): void {
    this.renderer.info.reset();
    if (this.composer && !monitor) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  private clearPost(): void {
    for (const pass of this.composer?.passes ?? []) pass.dispose();
    this.composer?.dispose();
    this.composer = undefined;
    this.fxaa = undefined;
  }

  dispose(): void {
    this.clearPost();
    this.scene.environment = null;
    this.reflections?.dispose();
    this.renderer.dispose();
    if (!this.renderer.getContext().isContextLost()) this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
