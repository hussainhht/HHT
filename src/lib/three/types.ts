export interface SceneContext {
  /** Element the scene appends its <canvas> to. */
  host: HTMLElement;
  width: number;
  height: number;
  dpr: number;
  reducedMotion: boolean;
}

export interface MountedScene {
  /** Begin the render loop (called when visible and motion is allowed). */
  start(): void;
  /** Pause the render loop (offscreen / tab hidden). */
  stop(): void;
  resize(width: number, height: number, dpr: number): void;
  /** Render a single still frame (reduced motion). */
  renderStill(): void;
  /** Free every GPU resource and remove the canvas. */
  dispose(): void;
}

export type SceneFactory = (ctx: SceneContext) => MountedScene | Promise<MountedScene>;
export type SceneLoader = () => Promise<{ default: SceneFactory }>;

export type SceneState = 'idle' | 'off' | 'loading' | 'ready' | 'fallback' | 'error';
