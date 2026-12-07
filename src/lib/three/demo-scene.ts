/**
 * Styleguide-only demo proving the lazy 3D kit: a drafted "building" (stacked edge boxes)
 * inside a tilted orrery of three rings with one crimson node. Lines only — no textures.
 */
import {
  BoxGeometry,
  BufferGeometry,
  Color,
  EdgesGeometry,
  EllipseCurve,
  Group,
  Line,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
} from 'three';
import { disposeObject3D } from './dispose';
import type { MountedScene, SceneContext } from './types';

const PLATINUM = new Color('#f5f5f5');
const TITANIUM = new Color('#a1a1aa');
const CRIMSON = new Color('#ef4444');

function ring(radius: number, opacity: number): Line {
  const curve = new EllipseCurve(0, 0, radius, radius, 0, Math.PI * 2, false, 0);
  const pts = curve.getPoints(160).map((p) => new Vector3(p.x, 0, p.y));
  const geo = new BufferGeometry().setFromPoints(pts);
  return new Line(geo, new LineBasicMaterial({ color: TITANIUM, transparent: true, opacity }));
}

export default function createDemoScene(ctx: SceneContext): MountedScene {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(ctx.dpr);
  renderer.setSize(ctx.width, ctx.height, false);
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.setAttribute('aria-hidden', 'true');
  ctx.host.appendChild(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(32, ctx.width / ctx.height, 0.1, 100);
  camera.position.set(0, 3.4, 9.5);
  camera.lookAt(0, 0.4, 0);

  const root = new Group();
  scene.add(root);

  // Building: three stacked floors as edge boxes (pillars + slabs).
  const floors = [
    { w: 2.2, h: 0.9, d: 1.4, y: 0.45 },
    { w: 1.8, h: 0.8, d: 1.2, y: 1.3 },
    { w: 1.2, h: 0.7, d: 0.9, y: 2.05 },
  ];
  for (const [i, f] of floors.entries()) {
    const box = new BoxGeometry(f.w, f.h, f.d);
    const edges = new LineSegments(
      new EdgesGeometry(box),
      new LineBasicMaterial({ color: i === floors.length - 1 ? CRIMSON : PLATINUM, transparent: true, opacity: 0.85 }),
    );
    box.dispose();
    edges.position.y = f.y;
    root.add(edges);
  }

  // Orrery rings (tilted) with a single orbiting node.
  const orrery = new Group();
  orrery.rotation.x = 0.18;
  orrery.rotation.z = -0.12;
  orrery.position.y = 0.9;
  [2.4, 3.2, 4].forEach((r, i) => orrery.add(ring(r, 0.5 - i * 0.12)));
  const node = new Mesh(new SphereGeometry(0.09, 16, 12), new MeshBasicMaterial({ color: CRIMSON }));
  orrery.add(node);
  root.add(orrery);

  let raf = 0;
  let last = performance.now();
  let t = 0.6;

  const place = () => {
    node.position.set(Math.cos(t) * 4, 0, Math.sin(t) * 4);
    root.rotation.y = t * 0.12;
  };

  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt * 0.35;
    place();
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  };

  return {
    start() {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    stop() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    },
    resize(width, height, dpr) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    },
    renderStill() {
      place();
      renderer.render(scene, camera);
    },
    dispose() {
      disposeObject3D(root);
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
