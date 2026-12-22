import type { PerspectiveCamera } from 'three';
import { stepWalk, turnWalk, walkFrameTime, WALK_EYE_HEIGHT, WALK_SPAWN, type WalkPose } from './walk-physics';

export type FirstPersonState = 'idle' | 'requesting' | 'active' | 'unavailable';
export type WalkMode = 'lock' | 'touch';
type FirstPersonOptions = { onStateChange?: (state: FirstPersonState) => void };
type LockRequest = { legacy: boolean };

const walkKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const mouseLookSpeed = 0.002;
const keyboardLookSpeed = 1.65;
const walkFov = 60;

const touchLookSpeed = 0.0042;

/**
 * First-person walking on the existing room camera, with a locked mouse and WASD
 * or with a touch stick and drag-to-look. Call start() in a user gesture
 * and update() with elapsed seconds on the render loop. The room runtime owns
 * orbit controls, interactions, and restoring the authored camera on exit.
 */
export class FirstPersonController {
  private readonly document: Document;
  private readonly listeners = new AbortController();
  private readonly keys = new Set<string>();
  private currentState: FirstPersonState = 'idle';
  private currentPose: WalkPose | null = null;
  private mode: WalkMode = 'lock';
  private stick = { forward: 0, strafe: 0 };
  private lastPose = WALK_SPAWN;
  private request: LockRequest | undefined;
  private disposed = false;
  private sensitivity = 1;

  constructor(
    private readonly element: HTMLElement,
    private readonly camera: PerspectiveCamera,
    private readonly options: FirstPersonOptions = {},
  ) {
    this.document = element.ownerDocument;
    const listen = { signal: this.listeners.signal };
    const capture = { ...listen, capture: true };
    this.document.addEventListener('pointerlockchange', this.onLockChange, listen);
    this.document.addEventListener('pointerlockerror', this.onLockError, listen);
    this.document.addEventListener('mousemove', this.onMouseMove, listen);
    this.document.addEventListener('keydown', this.onKeyDown, capture);
    this.document.addEventListener('keyup', this.onKeyUp, capture);
    this.document.addEventListener('visibilitychange', this.onVisibilityChange, listen);
    this.document.defaultView?.addEventListener('blur', this.stop, listen);
  }

  get supported(): boolean {
    return typeof this.element.requestPointerLock === 'function' && typeof this.document.exitPointerLock === 'function';
  }

  get state(): FirstPersonState { return this.currentState; }

  get active(): boolean {
    return this.state === 'active' && (this.mode === 'touch' || this.document.pointerLockElement === this.element);
  }

  get touch(): boolean { return this.active && this.mode === 'touch'; }

  /** Null while idle, awaiting permission, or after pointer lock is lost. */
  get pose(): WalkPose | null { return this.active ? this.currentPose : null; }

  configure(sensitivity: number): void {
    if (Number.isFinite(sensitivity) && sensitivity > 0) this.sensitivity = sensitivity;
  }

  /** Returns whether a lock request was submitted. Activation arrives via onStateChange. */
  start(mode: WalkMode = 'lock'): boolean {
    if (this.disposed || this.request || this.active) return false;
    this.mode = mode;
    if (mode === 'touch') {
      this.begin();
      return true;
    }
    if (!this.supported || this.document.pointerLockElement) {
      this.transition('unavailable');
      return false;
    }
    const request: LockRequest = { legacy: false };
    this.request = request;
    this.transition('requesting');
    if (this.state !== 'requesting') {
      this.finishRequest();
      return false;
    }
    try {
      const result: Promise<void> | undefined = this.element.requestPointerLock();
      request.legacy = result === undefined;
      void result?.catch(() => this.failRequest(request));
      return true;
    } catch {
      this.failRequest(request);
      return false;
    }
  }

  private begin(): void {
    this.currentPose = this.lastPose;
    this.applyPose(this.currentPose);
    this.transition('active');
  }

  /** Touch stick deflection, each axis from -1 to 1. */
  move(forward: number, strafe: number): void { this.stick = { forward, strafe }; }

  /** Touch drag in CSS pixels; the view follows the finger. */
  look(dx: number, dy: number): void {
    const pose = this.pose;
    if (!pose) return;
    const scale = this.sensitivity * touchLookSpeed;
    this.currentPose = turnWalk(pose, dx * scale, dy * scale);
    this.applyPose(this.currentPose);
  }

  stop = (): void => {
    this.keys.clear();
    this.move(0, 0);
    if (this.currentPose) this.lastPose = this.currentPose;
    this.currentPose = null;
    if (this.document.pointerLockElement === this.element && this.state === 'active') {
      this.document.exitPointerLock();
    }
    this.transition('idle');
  };

  resetView(): void {
    this.lastPose = WALK_SPAWN;
  }

  update(seconds: number): void {
    let pose = this.pose;
    if (!pose) return;
    const duration = walkFrameTime(seconds);
    const look = duration * this.sensitivity * keyboardLookSpeed;
    const yaw = Number(this.keys.has('ArrowLeft')) - Number(this.keys.has('ArrowRight'));
    const pitch = Number(this.keys.has('ArrowUp')) - Number(this.keys.has('ArrowDown'));
    if (yaw || pitch) pose = turnWalk(pose, yaw * look, pitch * look);

    const forward = Number(this.keys.has('KeyW')) - Number(this.keys.has('KeyS')) + this.stick.forward;
    const strafe = Number(this.keys.has('KeyD')) - Number(this.keys.has('KeyA')) + this.stick.strafe;
    this.currentPose = stepWalk(pose, { forward, strafe }, duration);
    this.applyPose(this.currentPose);
  }

  dispose(): void {
    this.disposed = true;
    this.stop();
    // A previously submitted request can still grant lock. Keep its listener
    // until the event or rejection lets us release it and finish cleanup.
    if (!this.request) this.listeners.abort();
  }

  private transition(state: FirstPersonState): void {
    if (this.state === state) return;
    this.currentState = state;
    if (!this.disposed) this.options.onStateChange?.(state);
  }

  private finishRequest(): void {
    this.request = undefined;
    if (this.disposed) this.listeners.abort();
  }

  private failRequest(request: LockRequest): void {
    if (this.request !== request) return;
    this.finishRequest();
    if (this.state === 'requesting') this.transition('unavailable');
  }

  private onLockChange = (): void => {
    if (this.document.pointerLockElement !== this.element) {
      if (this.state === 'active' && this.mode === 'lock') this.stop();
      return;
    }
    if (!this.request) return;
    this.finishRequest();
    if (this.state === 'requesting') {
      this.begin();
    } else {
      this.document.exitPointerLock();
    }
  };

  private onLockError = (): void => {
    if (this.request?.legacy) this.failRequest(this.request);
  };

  private onVisibilityChange = (): void => {
    if (this.document.hidden) this.stop();
  };

  private onMouseMove = (event: MouseEvent): void => {
    const pose = this.pose;
    if (!pose || this.mode === 'touch') return;
    const scale = this.sensitivity * mouseLookSpeed;
    this.currentPose = turnWalk(pose, -event.movementX * scale, -event.movementY * scale);
    this.applyPose(this.currentPose);
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    if (!this.active || !walkKeys.has(event.code) || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    event.stopPropagation();
    this.keys.add(event.code);
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    if (!this.keys.delete(event.code)) return;
    event.preventDefault();
    event.stopPropagation();
  };

  private applyPose(pose: WalkPose): void {
    this.camera.position.set(pose.x, WALK_EYE_HEIGHT, pose.z);
    this.camera.rotation.set(pose.pitch, pose.yaw, 0, 'YXZ');
    if (this.camera.fov !== walkFov) {
      this.camera.fov = walkFov;
      this.camera.updateProjectionMatrix();
    }
    this.camera.updateMatrixWorld();
  }
}
