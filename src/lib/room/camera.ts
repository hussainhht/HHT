import { Box3, PerspectiveCamera, Spherical, Vector3 } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import gsap from 'gsap';
import { boxOf } from './assets';
import type { CameraPose, RoomManifest, Triple } from './manifest';

const solid = ['desk', 'chair', 'bookshelf', 'side_table', 'curtain'] as const;

export class RoomCamera {
  readonly camera = new PerspectiveCamera(52, 1, 0.03, 12);
  readonly controls: OrbitControls;
  private readonly safe: Box3;
  private readonly obstacles = new Map<string, Box3>();
  /** Obstacle boxes an authored pose already sits in; they must not push the camera out of it. */
  private readonly exempt = new Set<Box3>();
  private readonly last = new Vector3();
  private tween: gsap.core.Tween | undefined;
  private shiftTween: gsap.core.Tween | undefined;
  private readonly shift = { x: 0, y: 0 };
  private dragging = false;
  private reduced = false;
  private motion = true;
  private fov = 52;
  private width = 1;
  private height = 1;
  private screenFrame: { width: number; height: number } | undefined;

  constructor(private readonly manifest: RoomManifest, element: HTMLElement) {
    this.safe = boxOf(manifest.bounds);
    for (const name of solid) {
      const box = manifest.assets[name];
      if (box) this.obstacles.set(name, boxOf(box).expandByScalar(0.04));
    }
    this.controls = new OrbitControls(this.camera, element);
    this.controls.enablePan = false;
    this.controls.minDistance = 0.2;
    this.controls.maxDistance = 3.3;
    this.controls.minPolarAngle = 0.37;
    this.controls.maxPolarAngle = Math.PI * 0.68;
    this.controls.minAzimuthAngle = -Math.PI * 0.72;
    this.controls.maxAzimuthAngle = Math.PI * 0.72;
    this.controls.dampingFactor = 0.1;
    this.controls.enabled = false;
    this.controls.addEventListener('start', () => { this.dragging = true; });
    this.controls.addEventListener('end', () => { this.dragging = false; });
  }

  configure(reduced: boolean, motion: boolean, sensitivity: number): void {
    this.reduced = reduced;
    this.motion = motion;
    this.controls.enableDamping = motion && !reduced;
    this.controls.rotateSpeed = 0.67 * sensitivity;
    this.controls.zoomSpeed = 0.85 * sensitivity;
    if (reduced || !motion) this.finish();
  }

  /** The desk is motorised: its collision box grows with it. */
  setDeskHeight(offset: number): void {
    const box = this.manifest.assets.desk;
    if (box) this.obstacles.get('desk')!.max.y = box.max[1] + offset + 0.04;
  }

  private settle(): void {
    this.exempt.clear();
    for (const obstacle of this.obstacles.values()) {
      if (obstacle.containsPoint(this.camera.position)) this.exempt.add(obstacle);
    }
    this.last.copy(this.camera.position);
  }

  private position(next: Vector3, allowSlide: boolean): void {
    next.clamp(this.safe.min, this.safe.max);
    for (const obstacle of this.obstacles.values()) {
      if (this.exempt.has(obstacle) || !obstacle.containsPoint(next)) continue;
      if (!allowSlide && !obstacle.containsPoint(this.last) && this.safe.containsPoint(this.last)) {
        next.copy(this.last);
        break;
      }
      const sides = [
        { axis: 'x', value: obstacle.min.x - 0.001 }, { axis: 'x', value: obstacle.max.x + 0.001 },
        { axis: 'y', value: obstacle.max.y + 0.001 },
        { axis: 'z', value: obstacle.min.z - 0.001 }, { axis: 'z', value: obstacle.max.z + 0.001 },
      ] as const;
      const side = [...sides].filter(({ axis, value }) => value >= this.safe.min[axis] && value <= this.safe.max[axis])
        .sort((a, b) => Math.abs(a.value - next[a.axis]) - Math.abs(b.value - next[b.axis]))[0];
      if (side) next[side.axis] = side.value;
    }
    this.last.copy(next);
  }

  /** Shift the picture away from a panel docked on one side, or centre it again. */
  makeRoom(side?: 'right' | 'bottom'): void {
    this.shiftTween?.kill();
    this.shiftTween = gsap.to(this.shift, {
      x: side === 'right' ? 0.17 : 0, y: side === 'bottom' ? 0.24 : 0,
      duration: this.reduced || !this.motion ? 0 : 0.45, ease: 'power2.out', onUpdate: () => this.fieldOfView(),
    });
  }

  private fieldOfView(): void {
    const aspect = this.width / this.height;
    this.camera.aspect = aspect;
    const { x, y } = this.shift;
    if (x || y) this.camera.setViewOffset(this.width, this.height, x * this.width, y * this.height, this.width, this.height);
    else this.camera.clearViewOffset();
    const frame = this.screenFrame;
    if (frame) {
      const distance = this.camera.position.distanceTo(this.controls.target);
      const visibleFraction = Math.min(0.76, Math.max(0.46, 1 - 130 / this.height));
      const halfFrame = Math.max(frame.width / (1.78 * aspect), frame.height / (2 * visibleFraction));
      this.camera.fov = Math.max(20, Math.min(90, Math.atan2(halfFrame, distance) * 360 / Math.PI));
    } else {
      this.camera.fov = Math.min(86, this.fov + Math.max(0, 1.46 - aspect) * 33);
    }
    this.camera.updateProjectionMatrix();
  }

  size(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.fieldOfView();
  }

  update(): void {
    if (!this.controls.enabled) return;
    this.controls.update();
    this.position(this.camera.position, !this.dragging);
    this.camera.lookAt(this.controls.target);
  }

  /** `raise` follows objects standing on the raised desk. */
  pose(name: string, raise = 0): CameraPose {
    const pose = this.manifest.cameras[name] ?? this.manifest.cameras.cam_hero!;
    if (!raise) return pose;
    const lift = ([x, y, z]: Triple): Triple => [x, y + raise, z];
    return { ...pose, position: lift(pose.position), target: lift(pose.target) };
  }

  to(pose: CameraPose, duration: number, after?: () => void, frame?: { width: number; height: number }): void {
    this.tween?.kill();
    this.tween = undefined;
    this.controls.enabled = false;
    const start = this.camera.position.clone();
    const end = new Vector3(...pose.position);
    const startTarget = this.controls.target.clone();
    const endTarget = new Vector3(...pose.target);
    const fov = this.fov;
    this.screenFrame = undefined;
    const step = (t: number) => {
      this.camera.position.lerpVectors(start, end, t).clamp(this.safe.min, this.safe.max);
      this.controls.target.lerpVectors(startTarget, endTarget, t);
      this.fov = fov + (pose.fov - fov) * t;
      this.camera.lookAt(this.controls.target);
      this.fieldOfView();
    };
    const finish = () => {
      this.tween = undefined;
      this.screenFrame = frame;
      step(1);
      this.settle();
      this.controls.enabled = !frame;
      after?.();
    };
    if (!duration || this.reduced || !this.motion) {
      finish();
      return;
    }
    const progress = { t: 0 };
    this.tween = gsap.to(progress, { t: 1, duration, ease: 'power2.inOut', onUpdate: () => step(progress.t), onComplete: finish });
  }

  /** Straight in front of a display, wherever the desk or its hinge has put it. */
  facing([a, b, c, d]: Vector3[], distance: number): CameraPose {
    const target = a!.clone().lerp(c!, 0.5);
    const normal = b!.clone().sub(a!).cross(d!.clone().sub(a!)).normalize();
    if (normal.z < 0) normal.negate();
    return { position: target.clone().addScaledVector(normal, distance).toArray(), target: target.toArray(), fov: 40 };
  }

  /** Keyboard look and zoom, inside the same limits as pointer input. */
  nudge(azimuth: number, polar: number, zoom: number): void {
    if (!this.controls.enabled) return;
    const { controls } = this;
    const offset = this.camera.position.clone().sub(controls.target);
    const spherical = new Spherical().setFromVector3(offset);
    const step = 0.09 * controls.rotateSpeed / 0.67;
    const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
    spherical.theta = clamp(spherical.theta + azimuth * step, controls.minAzimuthAngle, controls.maxAzimuthAngle);
    spherical.phi = clamp(spherical.phi + polar * step, controls.minPolarAngle, controls.maxPolarAngle);
    spherical.radius = clamp(spherical.radius * (1 + zoom * 0.08), controls.minDistance, controls.maxDistance);
    this.camera.position.copy(controls.target).add(offset.setFromSpherical(spherical));
    this.position(this.camera.position, true);
    this.camera.lookAt(controls.target);
  }

  finish(): void { this.tween?.progress(1); }
  pause(paused: boolean): void { this.tween?.paused(paused); }
  dispose(): void {
    this.tween?.kill();
    this.shiftTween?.kill();
    this.controls.dispose();
  }
}
