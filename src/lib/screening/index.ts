/** Wires up /work/: the films, the index below them, and the way back to where you were. */
import { createReel, type Reel } from './reel';
import { createShelf } from './shelf';

const KEY = 'hht:work-scroll';
const here = () => `${location.pathname}${location.search}`;

export function initScreening(): void {
  const bar = document.querySelector<HTMLElement>('[data-bar]');
  const root = document.querySelector<HTMLElement>('[data-reel]');
  if (!bar || !root) return;
  const reel = createReel(root, bar);
  const shelves = Array.from(document.querySelectorAll<HTMLElement>('[data-shelf]'), createShelf);
  const sync = () => {
    reel.sync();
    for (const shelf of shelves) shelf();
  };

  const land = comeBack(reel);
  sync();
  land();
  reel.arrive();

  const shown = () => Array.from(document.querySelectorAll('[data-filter-item]:not([hidden])'), (el) => el.id || el.getAttribute('data-entry')).join();
  let list = shown();
  document.addEventListener('filters:change', () => {
    const now = shown();
    if (now === list) return;
    list = now;
    sync();
    scrollTo({ top: 0, behavior: 'instant' });
    reel.snap();
  });

  // Phones change the window height while scrolling; only a real change of room lays the wall out again.
  const room = () => `${innerWidth}x${root.querySelector('[data-stage]')!.clientHeight}`;
  let size = room();
  addEventListener('resize', () => {
    const now = room();
    if (now === size && root.dataset.layout !== 'static') return;
    size = now;
    sync();
  });

  // Text is measured again in its real letters.
  void document.fonts.ready.then(() => {
    sync();
    land();
  });
  if (document.readyState !== 'complete') addEventListener('load', () => requestAnimationFrame(land), { once: true });
}

/**
 * Back from a project returns to the same spot; a link to a project lands on it. The browser's own restoration is
 * switched off: it looks for an element inside the sticky wall and can end up a film too far.
 */
function comeBack(reel: Reel): () => void {
  const { stop } = reel;
  let saved: { key?: string; y?: number } = {};
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  const returning = nav?.type === 'back_forward' || nav?.type === 'reload';
  try {
    if (returning) saved = JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as typeof saved;
    addEventListener('pagehide', () => sessionStorage.setItem(KEY, JSON.stringify({ key: here(), y: scrollY })));
    history.scrollRestoration = 'manual';
  } catch {
    // Storage blocked: the browser does what it can.
  }

  const toHash = () => {
    const id = decodeURIComponent(location.hash.slice(1));
    const top = stop(id);
    if (top === undefined) document.getElementById(id)?.scrollIntoView({ behavior: 'instant' });
    else scrollTo({ top, behavior: 'instant' });
    reel.snap();
  };
  addEventListener('hashchange', () => { if (location.hash) toHash(); });

  // Landing is repeated while the page settles, until someone takes over.
  let taken = false;
  for (const hand of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
    addEventListener(hand, () => (taken = true), { once: true, passive: true });
  }
  return () => {
    if (taken) return;
    if (returning && saved.key === here() && saved.y !== undefined) {
      scrollTo({ top: saved.y, behavior: 'instant' });
      reel.snap();
    } else if (location.hash) toHash();
  };
}
