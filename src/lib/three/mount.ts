/**
 * mountLazyScene — the only sanctioned way to put WebGL on a page.
 *
 * Markup contract (see components/SceneFrame.astro):
 *   <div data-scene>                 ← el (sized by CSS; aspect-ratio recommended)
 *     <div data-scene-poster>…</div> ← SVG/image fallback, visible until the scene is ready
 *     <div data-scene-host></div>    ← canvas goes here
 *   </div>
 *
 * Lifecycle: IntersectionObserver (200px margin) → dynamic import(loader) → mount.
 * Loop runs only while on screen AND the tab is visible AND motion is allowed.
 * 3D switched off → poster stays and nothing loads (data-scene-state="off"); mount again when it is switched on.
 * Reduced motion → one still frame. No WebGL → poster stays (data-scene-state="fallback").
 * `pagehide` (and the returned teardown) dispose everything.
 */
import { scenes } from '@/lib/scenes';
import { getRenderDpr } from './dpr';
import type { MountedScene, SceneLoader, SceneState } from './types';
import { hasWebGL, prefersReducedMotion } from './webgl';

export type { MountedScene, SceneContext, SceneFactory, SceneLoader } from './types';

function setState(el: HTMLElement, state: SceneState): void {
  el.dataset.sceneState = state;
}

export function mountLazyScene(el: HTMLElement, loader: SceneLoader): () => void {
  if (el.dataset.sceneState && !/^(idle|off)$/.test(el.dataset.sceneState)) return () => {};
  if (scenes() === 'off') {
    setState(el, 'off');
    return () => {};
  }
  if (!hasWebGL()) {
    setState(el, 'fallback');
    return () => {};
  }
  setState(el, 'idle');

  const host = el.querySelector<HTMLElement>('[data-scene-host]') ?? el;
  let scene: MountedScene | null = null;
  let onScreen = false;
  let running = false;
  let disposed = false;
  const reduced = prefersReducedMotion();

  const sync = () => {
    if (!scene || disposed) return;
    const shouldRun = onScreen && document.visibilityState === 'visible' && !reduced;
    if (shouldRun && !running) {
      scene.start();
      running = true;
    } else if (!shouldRun && running) {
      scene.stop();
      running = false;
    }
  };

  const resizeObserver = new ResizeObserver(() => {
    if (!scene) return;
    const r = host.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      scene.resize(r.width, r.height, getRenderDpr());
      if (reduced) scene.renderStill();
    }
  });

  const visibility = new IntersectionObserver(
    (entries) => {
      onScreen = entries.some((e) => e.isIntersecting);
      sync();
    },
    { threshold: 0 },
  );

  const onVisibilityChange = () => sync();

  const teardown = () => {
    if (disposed) return;
    disposed = true;
    loadTrigger.disconnect();
    visibility.disconnect();
    resizeObserver.disconnect();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('pagehide', teardown);
    if (scene) {
      scene.stop();
      scene.dispose();
      scene = null;
    }
    // Allow a fresh mount after a bfcache restore (pageshow.persisted).
    if (el.dataset.sceneState === 'ready' || el.dataset.sceneState === 'loading') setState(el, 'idle');
  };

  const load = async () => {
    setState(el, 'loading');
    try {
      const mod = await loader();
      if (disposed) return;
      const r = host.getBoundingClientRect();
      scene = await mod.default({
        host,
        width: Math.max(1, r.width),
        height: Math.max(1, r.height),
        dpr: getRenderDpr(),
        reducedMotion: reduced,
      });
      if (disposed) {
        scene.dispose();
        return;
      }
      scene.renderStill();
      setState(el, 'ready');
      resizeObserver.observe(host);
      visibility.observe(el);
      document.addEventListener('visibilitychange', onVisibilityChange);
    } catch {
      setState(el, 'error');
      teardown();
    }
  };

  const loadTrigger = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        loadTrigger.disconnect();
        void load();
      }
    },
    { rootMargin: '200px 0px' },
  );
  loadTrigger.observe(el);
  window.addEventListener('pagehide', teardown);
  return teardown;
}
