/**
 * Dynamic render-scale controller for the Crimson Room.
 *
 * The scale is relative to the active preset's base resolution: 1 keeps the
 * preset's DPR, lower values trade pixels for frame time. The controller is
 * pure so the runtime can decide when a window is representative (visible, no
 * modal, camera moving) and the policy can be unit-tested without WebGL.
 *
 * Typical runtime call:
 *   adaptive.sample(frameMs, targetFps, { active, interacting, idle, ceiling })
 */

export type AdaptiveDecision = 'down' | 'up' | 'hold';

export interface AdaptiveOptions {
  /** Lowest scale. Defaults to 0.6. */
  floor?: number;
  /** Highest scale. Defaults to 1, the preset's own DPR cap. */
  ceiling?: number;
  /** Scale removed by one down-step. Defaults to 0.15. */
  downStep?: number;
  /** Scale added by one up-step. Defaults to 0.1. */
  upStep?: number;
  /** Sustained slow windows before a down-step. Defaults to 3. */
  slowWindows?: number;
  /** Sustained fast windows before an up-step. Defaults to 8. */
  fastWindows?: number;
  /** Windows to hold after any change. Defaults to 5. */
  cooldown?: number;
  /** Slow threshold over the target frame time. Defaults to 1.18. */
  slowFactor?: number;
  /** Fast threshold under the target frame time. Defaults to 1.04. */
  fastFactor?: number;
  /** Immediate down threshold while interacting. Defaults to 1.5. */
  spikeFactor?: number;
}

export interface AdaptiveContext {
  /** False while the room is paused, hidden, or a modal owns the frame. */
  active?: boolean;
  /** True while the visitor is orbiting, zooming, or otherwise interacting. */
  interacting?: boolean;
  /** True when the camera has settled and no interaction is expected. */
  idle?: boolean;
  /** Per-preset cap for this window (1 = the preset's base resolution). */
  ceiling?: number;
}

const defaults = {
  floor: 0.6,
  ceiling: 1,
  downStep: 0.15,
  upStep: 0.1,
  slowWindows: 3,
  fastWindows: 8,
  cooldown: 5,
  slowFactor: 1.18,
  fastFactor: 1.04,
  spikeFactor: 1.5,
} as const;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function finite(value: number | undefined, fallback: number): number {
  return value !== undefined && Number.isFinite(value) ? value : fallback;
}

export class AdaptiveResolution {
  /** Current render scale, always between `floor` and `ceiling`. */
  scale: number;
  /** Lowest render scale. */
  readonly floor: number;
  private cap: number;
  private readonly downStep: number;
  private readonly upStep: number;
  private readonly slowWindows: number;
  private readonly fastWindows: number;
  private readonly cooldownWindows: number;
  private readonly slowFactor: number;
  private readonly fastFactor: number;
  private readonly spikeFactor: number;
  private slow = 0;
  private fast = 0;
  private cooldown = 0;

  constructor(options: AdaptiveOptions = {}) {
    this.floor = clamp(finite(options.floor, defaults.floor), 0.1, 1);
    this.cap = Math.max(this.floor, finite(options.ceiling, defaults.ceiling));
    this.downStep = Math.max(0.01, finite(options.downStep, defaults.downStep));
    this.upStep = Math.max(0.01, finite(options.upStep, defaults.upStep));
    this.slowWindows = Math.max(1, Math.round(finite(options.slowWindows, defaults.slowWindows)));
    this.fastWindows = Math.max(1, Math.round(finite(options.fastWindows, defaults.fastWindows)));
    this.cooldownWindows = Math.max(0, Math.round(finite(options.cooldown, defaults.cooldown)));
    this.slowFactor = Math.max(1, finite(options.slowFactor, defaults.slowFactor));
    this.fastFactor = Math.max(0.1, finite(options.fastFactor, defaults.fastFactor));
    this.spikeFactor = Math.max(this.slowFactor, finite(options.spikeFactor, defaults.spikeFactor));
    this.scale = this.cap;
  }

  /** Highest scale this preset may reach. */
  get ceiling(): number { return this.cap; }

  /**
   * Forget accumulated evidence without changing the current scale. Call when
   * the room pauses, a modal opens, or a resize makes old windows stale.
   */
  pause(): void {
    this.slow = 0;
    this.fast = 0;
  }

  /** Start over at the preset ceiling (or a supplied scale). */
  reset(scale = this.cap): void {
    this.scale = clamp(scale, this.floor, this.cap);
    this.slow = 0;
    this.fast = 0;
    this.cooldown = 0;
  }

  /**
   * Apply a new preset cap. Returns true when the current scale had to drop,
   * which tells the caller to resize the canvas immediately.
   */
  setCeiling(ceiling: number): boolean {
    this.cap = Math.max(this.floor, finite(ceiling, this.cap));
    if (this.scale <= this.cap) return false;
    this.scale = this.cap;
    this.pause();
    return true;
  }

  /**
   * Feed one measured window. Returns the action the renderer should take:
   * `down`/`up` mean the scale changed (or the floor was reached and the caller
   * may lower the preset), `hold` means no change.
   */
  sample(frameMs: number, targetFps: number, context: AdaptiveContext = {}): AdaptiveDecision {
    const { active = true, interacting, idle = false } = context;
    // Hidden tabs, modals, and settled idle cameras are not representative.
    if (!active || idle) {
      this.pause();
      return 'hold';
    }
    if (context.ceiling !== undefined && this.setCeiling(context.ceiling)) {
      this.cooldown = this.cooldownWindows;
      return 'down';
    }
    if (this.cooldown > 0) {
      this.cooldown -= 1;
      return 'hold';
    }

    const target = 1000 / (targetFps || 60);
    const slow = frameMs > target * this.slowFactor;
    const fast = frameMs <= target * this.fastFactor;
    this.slow = slow ? this.slow + 1 : 0;
    // Interaction is a bad time to spend headroom on recovery; measure it,
    // but only recover once the visitor has stopped moving the camera.
    this.fast = fast && interacting !== true ? this.fast + 1 : 0;

    // A severe spike during interaction should not wait for three windows.
    if (interacting === true && frameMs > target * this.spikeFactor) {
      this.slow = 0;
      this.fast = 0;
      this.cooldown = this.cooldownWindows;
      if (this.scale <= this.floor) return 'down';
      this.scale = Math.max(this.floor, this.scale - this.downStep);
      return 'down';
    }

    const slowWindows = interacting === true ? Math.min(2, this.slowWindows) : this.slowWindows;
    if (this.slow >= slowWindows) {
      this.slow = 0;
      this.fast = 0;
      this.cooldown = this.cooldownWindows;
      // At the floor the caller can ask the preset controller for a lower tier.
      if (this.scale <= this.floor) return 'down';
      this.scale = Math.max(this.floor, this.scale - this.downStep);
    } else if (this.fast >= this.fastWindows && this.scale < this.cap && interacting !== true) {
      this.fast = 0;
      this.cooldown = this.cooldownWindows;
      this.scale = Math.min(this.cap, this.scale + this.upStep);
      return 'up';
    }
    return 'hold';
  }
}
