import { Box3, PerspectiveCamera, Vector3, type Object3D } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import gsap from 'gsap';
import type { CameraPose, RoomManifest } from './manifest';

export class RoomCamera {
  readonly camera = new PerspectiveCamera(52, 1, 0.045, 14);
  readonly controls: OrbitControls;
  private readonly safe: Box3;
  private readonly obstacles = new Map<string, Box3>();
  private readonly last = new Vector3();
  private tween: gsap.core.Tween | undefined;
  private dragging = false;
  private reduced = false;
  private motion = true;
  private fov = 52;
  private width = 1;
  private height = 1;
  private monitorFrame: { width: number; height: number } | undefined;

  constructor(private readonly manifest: RoomManifest, element: HTMLElement) {
    this.safe = new Box3(new Vector3(...manifest.bounds.min), new Vector3(...manifest.bounds.max));
    this.controls = new OrbitControls(this.camera, element);
    this.controls.enablePan = false;
    this.controls.minDistance = 0.42;
    this.controls.maxDistance = 3.65;
    this.controls.minPolarAngle = 0.37;
    this.controls.maxPolarAngle = Math.PI * 0.63;
    this.controls.minAzimuthAngle = -Math.PI * 0.60;
    this.controls.maxAzimuthAngle = Math.PI * 0.65;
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

  setModel(model: Object3D): void {
    this.obstacles.clear();
    const box = new Box3();
    model.traverse((object) => {
      const asset = object.userData.asset;
      if (!(asset === 'bed' || asset === 'desk' || asset === 'chair' || asset === 'bookshelf') || object.type !== 'Mesh') return;
      box.setFromObject(object);
      if (box.isEmpty()) return;
      const existing = this.obstacles.get(asset);
      if (existing) existing.union(box);
      else this.obstacles.set(asset, box.clone());
    });
    for (const obstacle of this.obstacles.values()) obstacle.expandByScalar(0.055);
  }

  private position(next: Vector3, allowSlide: boolean): void {
    next.clamp(this.safe.min, this.safe.max);
    for (const obstacle of this.obstacles.values()) {
      if (!obstacle.containsPoint(next)) continue;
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

  private fieldOfView(): void {
    const aspect = this.width / this.height;
    this.camera.aspect = aspect;
    const frame = this.monitorFrame;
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

  pose(name: string): CameraPose {
    return this.manifest.cameras[name] ?? this.manifest.cameras.cam_hero!;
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
    this.monitorFrame = undefined;
    const step = (t: number) => {
      this.position(this.camera.position.lerpVectors(start, end, t), true);
      this.controls.target.lerpVectors(startTarget, endTarget, t);
      this.fov = fov + (pose.fov - fov) * t;
      this.camera.lookAt(this.controls.target);
      this.fieldOfView();
    };
    const finish = () => {
      this.tween = undefined;
      this.monitorFrame = frame;
      step(1);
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

  target(objects: Object3D[]): CameraPose | undefined {
    if (!objects.length) return;
    const bounds = new Box3();
    for (const object of objects) bounds.expandByObject(object);
    const target = bounds.getCenter(new Vector3());
    const span = bounds.getSize(new Vector3()).length();
    const position = target.clone().add(new Vector3(-0.22, 0.46, Math.max(0.6, span * 0.67)));
    return { position: position.toArray(), target: target.toArray(), fov: 47 };
  }

  finish(): void { this.tween?.progress(1); }
  pause(paused: boolean): void { this.tween?.paused(paused); }
  dispose(): void {
    this.tween?.kill();
    this.controls.dispose();
  }
}
