/**
 * Runs the home page: turns scroll into a position on the walk, opens the plates when the camera arrives, and keeps
 * the floor plan honest. The scene itself (Three.js, model, light) is imported only for visitors who get the live walk.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { onScenes, setScenes } from '@/lib/scenes';
import { closeContext, openContext } from './context';
import { clamp, smooth } from './curve';
import { stopAt } from './journey';
import { createPath, CUT, STOP } from './path';
import type { Monument } from './scene';

const root = document.documentElement;
const stops = [...document.querySelectorAll<HTMLElement>('[data-stop]')];
let tops: number[] = [];
let path = createPath(innerWidth / innerHeight);

/** Scroll position of every stop. One hidden inside the room monitor takes the place of the next. */
function measure(): void {
  tops = stops.map((stop) => stop.getBoundingClientRect().top + scrollY);
  for (let i = stops.length - 2; i >= 0; i--) if (!stops[i]!.offsetParent && !stops[i]!.offsetHeight) tops[i] = tops[i + 1]!;
  path = createPath(innerWidth / innerHeight);
}

const plan = document.querySelector<HTMLElement>('[data-plan]');
const links = plan ? [...plan.querySelectorAll<HTMLAnchorElement>('a')] : [];
let current = -1;
function mark(t: number): void {
  if (!plan) return;
  const { x, y } = path(Math.min(t, CUT - 0.01));
  plan.style.setProperty('--plan-x', x.toFixed(2));
  plan.style.setProperty('--plan-y', (t >= CUT ? 311 : Math.max(-12, y)).toFixed(2));
  const next = Math.min(stops.length - 1, Math.floor(t + 0.4));
  if (next === current) return;
  links[current]?.removeAttribute('aria-current');
  links[next]?.setAttribute('aria-current', 'location');
  current = next;
}

/**
 * Resolves once the first still is on screen: paint entries arrive only after the frame was shown. While the GPU is busy
 * with it, opening a WebGL context can freeze the page for half a second; afterwards it takes about 12 ms.
 */
const painted = (): Promise<void> => new Promise((resolve) => {
  new PerformanceObserver((_, observer) => { observer.disconnect(); resolve(); }).observe({ type: 'paint', buffered: true });
  setTimeout(resolve, 3000); // a browser that never reports paints
});

/** Between the live walk and the stills the page changes length: stay at the stop that was being read. */
function keepPlace(target: number, change: () => void): void {
  const stop = scrollY > 0 ? stops[Math.round(target)] : undefined;
  change();
  ScrollTrigger.refresh();
  // ScrollTrigger restores the old offset during refresh. Wait for that and the new layout.
  if (stop) requestAnimationFrame(() => {
    stop.scrollIntoView({ behavior: 'instant' });
    ScrollTrigger.update();
  });
}

/** Ends the walk that is running, back to the stills. */
let leave: (() => void) | null = null;

export function initHome(): void {
  gsap.registerPlugin(ScrollTrigger);
  measure();
  let target = stopAt(tops, scrollY);
  mark(target);
  ScrollTrigger.create({
    start: 0,
    end: 'max',
    onRefresh() {
      measure();
      target = stopAt(tops, scrollY);
      if (!root.dataset.walk) mark(target);
    },
    onUpdate() {
      target = stopAt(tops, scrollY);
      if (!root.dataset.walk) mark(target);
    },
  });
  const begin = (): void => void painted().then(() => {
    if (root.classList.contains('walk') && !root.dataset.walk) void walk(() => target);
  });
  if (root.classList.contains('walk')) begin();
  onScenes((now) => {
    const walking = root.classList.contains('walk');
    if (now === 'on' && !walking) {
      keepPlace(target, () => root.classList.add('walk'));
      begin();
    } else if (now !== 'on' && walking) {
      if (leave) leave();
      else keepPlace(target, () => root.classList.remove('walk'));
    }
  });
}

async function walk(target: () => number): Promise<void> {
  const host = document.querySelector<HTMLElement>('[data-scene]')!;
  const gl = openContext(new URLSearchParams(location.search).get('scene') === 'on');
  if (!gl) return setScenes('none');
  root.dataset.walk = 'on';

  const pause = document.querySelector<HTMLButtonElement>('[data-scene-pause]');
  const plates = stops.map((stop) => stop.querySelector<HTMLElement>('[data-plate]'));
  const view = document.querySelector<HTMLElement>('.stop--window .stop__stage');
  const coarse = matchMedia('(pointer: coarse)').matches;
  let t = target();
  let scene: Monument | null = null;

  /** Everything in the page that follows the camera. */
  const follow = (): void => {
    plates.forEach((plate, i) => plate?.classList.toggle('is-here', t > i - 0.06 && t < i + 0.56));
    view?.style.setProperty('--seen', smooth(STOP.room - 0.05, STOP.room - 0.002, t).toFixed(3));
    view?.classList.toggle('is-here', t > STOP.room - 0.01);
    mark(t);
  };
  follow();

  let sincePointer = 9;
  let jumping = false;
  let paused = false;
  const step = (dt: number): void => {
    const goal = target();
    const apart = Math.abs(goal - t);
    if (jumping || apart === 0) return;
    if (apart > 1.6 && scene) {
      // A jump from the floor plan or the End key: cut there instead of flying through the walls.
      jumping = true;
      gsap.to(scene.canvas, {
        opacity: 0, duration: 0.22, ease: 'none', overwrite: true,
        onComplete() {
          t = target();
          jumping = false;
          follow();
          draw(0); // A paused walk has no idle frames to paint the new room.
          if (scene) gsap.to(scene.canvas, { opacity: 1, duration: 0.5, ease: 'none' });
        },
      });
      return;
    }
    // The cut to the aerial view is hidden behind the picture of the room, so never glide across it.
    if ((goal >= CUT) !== (t >= CUT) && t > STOP.room - 0.1) t = goal;
    else t += (goal - t) * (1 - Math.exp(-dt * 5.5));
    if (Math.abs(goal - t) < 0.0002) t = goal;
    follow();
  };

  /* Until the scene is ready the page already works over its first still. */
  let last = performance.now();
  let slow = 0;
  let skip = false;
  let dpr = Math.min(devicePixelRatio || 1, coarse ? 1.25 : 1.75);
  const least = coarse ? 0.8 : 0.7;
  const tick = (): void => {
    if (document.hidden) return;
    const now = performance.now();
    const dt = clamp((now - last) / 1000, 0.001, 0.1);
    const still = Math.abs(target() - t) < 0.0005 && (paused || sincePointer > 1.5) && !gsap.isTweening(sky);
    // Standing still, water and planets are fine at half the frame rate, and laptops stay cool.
    skip = still && (paused || !skip);
    if (skip) return;
    last = now;
    sincePointer += dt;
    step(dt);
    if (!scene) return;
    if (t > STOP.room + 0.08 && t < CUT) return; // behind the full-bleed picture
    if (!still && !jumping) {
      slow += (dt * 1000 - slow) * 0.05;
      if (slow > 23 && dpr > least) {
        dpr = Math.max(least, dpr * 0.85);
        slow = 14;
        scene.resize(host.clientWidth, host.clientHeight, dpr); // empties the canvas, so always before drawing
      }
    }
    draw(dt);
  };
  const draw = (dt: number): void => {
    if (!scene) return;
    scene.setDay(sky.day);
    scene.setDawn(sky.dawn);
    scene.seek(t);
    scene.frame(paused ? 0 : dt);
  };
  const light = (): number => (root.dataset.theme === 'light' ? 1 : 0);
  const sky = { day: light(), dawn: t < 0.6 ? 0 : 1 };
  gsap.ticker.add(tick);

  const quit = new AbortController();
  const { signal } = quit;
  const end = (): void => {
    if (signal.aborted) return;
    quit.abort();
    leave = null;
    gsap.ticker.remove(tick);
    gsap.killTweensOf(sky);
    if (scene) gsap.killTweensOf(scene.canvas);
    scene?.dispose();
    scene = null;
    closeContext(gl);
    host.classList.remove('is-ready');
    pause?.setAttribute('aria-pressed', 'false');
  };
  leave = () => keepPlace(target(), () => {
    end();
    delete root.dataset.walk;
    root.classList.remove('walk');
  });
  const fail = (): void => setScenes('off');
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (event) => {
    if (event.matches) setScenes('none');
  }, { signal });
  addEventListener('pagehide', (event) => { if (!event.persisted) end(); }, { signal });

  const deadline = window.setTimeout(fail, 15000);
  signal.addEventListener('abort', () => clearTimeout(deadline));
  try {
    const { createMonument } = await import('./scene');
    const made = await createMonument(
      { gl, base: host.dataset.base!, picture: host.dataset.picture!, match: JSON.parse(host.dataset.match!), day: sky.day, dpr, coarse },
      signal,
    );
    clearTimeout(deadline);
    if (signal.aborted) return made.dispose();
    scene = made;
    void made.rest.then(() => draw(0));
  } catch (error) {
    if (signal.aborted) return;
    fail();
    if (import.meta.env.DEV) console.warn('The live scene did not start.', error);
    return;
  }

  scene.canvas.addEventListener('webglcontextlost', fail, { signal });
  const fit = (): void => {
    scene?.resize(host.clientWidth, host.clientHeight, dpr);
    draw(0.001);
  };
  const sized = new ResizeObserver(fit);
  sized.observe(host);
  signal.addEventListener('abort', () => sized.disconnect());
  fit();
  slow = 14;
  last = performance.now();
  tick();
  host.append(scene.canvas);
  root.dataset.walk = 'live';
  gsap.fromTo(scene.canvas, { opacity: 0 }, {
    opacity: 1, duration: 0.7, ease: 'none', onComplete: () => { host.classList.add('is-ready'); },
  });
  // The one entrance: the sun comes up on the building.
  if (sky.dawn < 1) gsap.to(sky, { dawn: 1, duration: 3.6, ease: 'power2.out', delay: 0.15 });

  /* The theme switch is a time of day: the sun travels there. */
  const themes = new MutationObserver(() => {
    if (sky.day !== light()) gsap.to(sky, { day: light(), duration: 1.8, ease: 'power2.inOut', overwrite: 'auto' });
  });
  themes.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  signal.addEventListener('abort', () => themes.disconnect());

  /* Water, planets and the match can be stopped; walking and the time of day still work. */
  pause?.addEventListener('click', () => {
    paused = !paused;
    pause.setAttribute('aria-pressed', String(paused));
  }, { signal });

  const at = (event: PointerEvent): [number, number] => [(event.clientX / innerWidth) * 2 - 1, 1 - (event.clientY / host.clientHeight) * 2];
  addEventListener('pointermove', (event) => {
    if (paused || event.pointerType === 'touch') return;
    sincePointer = 0;
    scene?.pointer(...at(event), true);
  }, { signal, passive: true });
  root.addEventListener('pointerleave', () => scene?.pointer(0, 0, false), { signal });
  addEventListener('click', (event) => {
    if (paused || !(event instanceof PointerEvent) || (event.target as Element).closest('a, button, [data-plate], header, footer')) return;
    sincePointer = 0;
    scene?.tap(...at(event));
  }, { signal });

  for (const row of document.querySelectorAll<HTMLElement>('[data-window]')) {
    const on = (): void => scene?.focusWindow(row.dataset.window!);
    const off = (): void => scene?.focusWindow(null);
    row.addEventListener('pointerenter', on, { signal });
    row.addEventListener('focusin', on, { signal });
    row.addEventListener('pointerleave', off, { signal });
    row.addEventListener('focusout', off, { signal });
  }
}
