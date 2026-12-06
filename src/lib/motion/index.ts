/**
 * Motion runtime — declarative reveals + counters on top of GSAP/ScrollTrigger.
 *
 *   data-reveal="fade"   fade + 16px rise (body blocks)
 *   data-reveal="lines"  masked line reveal for headings (≤ 3 per page)
 *   data-reveal="draft"  SVG strokes draw in like a pen, then [data-draft-fade]/text fade
 *   data-reveal-delay="0.2"
 *   data-count="42"      counts up once when visible (SSR text already shows the final value)
 *
 * Idempotent: elements are bound once (data-motion-bound). Safe with cross-document view
 * transitions (each document initialises itself) and bfcache restores (pageshow refresh).
 * Reduced motion: everything is set to its final state instantly; no counters.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { formatCount, parseCountTarget, parseDelay, parseRevealKind } from './utils';

const BOUND = 'motionBound';
const DRAFT_SHAPES = 'path, line, polyline, polygon, rect, circle, ellipse';
let registered = false;
let mm: gsap.MatchMedia | null = null;
/** Elements bound during the matchMedia run currently executing (unbound again on revert). */
let runBound: HTMLElement[] = [];

function register(): void {
  if (registered) return;
  gsap.registerPlugin(ScrollTrigger, SplitText);
  gsap.defaults({ ease: 'expo.out', duration: 0.64 });
  registered = true;
  window.addEventListener('pageshow', (e) => {
    if ((e as PageTransitionEvent).persisted) ScrollTrigger.refresh();
  });
}

function unbound<T extends Element>(selector: string, root: ParentNode): T[] {
  return Array.from(root.querySelectorAll<T>(selector)).filter((el) => {
    const h = el as unknown as HTMLElement;
    if (h.dataset[BOUND]) return false;
    h.dataset[BOUND] = '1';
    runBound.push(h);
    return true;
  });
}

function showInstantly(root: ParentNode): void {
  for (const el of unbound<HTMLElement>('[data-reveal]', root)) {
    gsap.set(el, { clearProps: 'opacity,transform,visibility' });
    el.style.opacity = '1';
  }
}

function revealFade(el: HTMLElement): void {
  gsap.fromTo(
    el,
    { autoAlpha: 0, y: 16 },
    {
      autoAlpha: 1,
      y: 0,
      delay: parseDelay(el.dataset.revealDelay),
      scrollTrigger: { trigger: el, start: 'top 88%', once: true },
      clearProps: 'transform',
    },
  );
}

function revealLines(el: HTMLElement): void {
  gsap.set(el, { autoAlpha: 1 });
  try {
    SplitText.create(el, {
      type: 'lines',
      mask: 'lines',
      aria: 'auto',
      autoSplit: true,
      onSplit(self) {
        return gsap.from(self.lines, {
          yPercent: 105,
          duration: 1.1,
          stagger: 0.08,
          delay: parseDelay(el.dataset.revealDelay),
          scrollTrigger: { trigger: el, start: 'top 90%', once: true },
        });
      },
    });
  } catch {
    revealFade(el);
  }
}

function revealDraft(el: HTMLElement): void {
  const shapes = Array.from(el.querySelectorAll<SVGGeometryElement>(DRAFT_SHAPES)).filter(
    (s) => !s.closest('[data-draft-skip]') && !s.closest('marker'),
  );
  const fades = el.querySelectorAll<SVGElement | HTMLElement>('text, [data-draft-fade]');
  for (const s of shapes) {
    s.setAttribute('pathLength', '1');
    s.style.strokeDasharray = '1';
    s.style.strokeDashoffset = '1';
  }
  gsap.set(fades, { autoAlpha: 0 });
  gsap.set(el, { autoAlpha: 1 });
  const tl = gsap.timeline({
    delay: parseDelay(el.dataset.revealDelay),
    scrollTrigger: { trigger: el, start: 'top 85%', once: true },
    onComplete() {
      for (const s of shapes) {
        s.style.strokeDasharray = '';
        s.style.strokeDashoffset = '';
        s.removeAttribute('pathLength');
      }
    },
  });
  tl.to(shapes, { strokeDashoffset: 0, duration: 1.1, ease: 'power2.inOut', stagger: { amount: 0.6 } });
  tl.to(fades, { autoAlpha: 1, duration: 0.5, stagger: { amount: 0.3 } }, '-=0.5');
}

function bindCounters(root: ParentNode, animate: boolean): void {
  for (const el of unbound<HTMLElement>('[data-count]', root)) {
    const target = parseCountTarget(el.dataset.count, el.dataset.countDecimals);
    if (!target) continue;
    const final = formatCount(target.value, target);
    el.textContent = final;
    if (!animate) continue;
    const state = { v: 0 };
    el.textContent = formatCount(0, target);
    gsap.to(state, {
      v: target.value,
      duration: 1.4,
      ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 90%', once: true },
      onUpdate: () => {
        el.textContent = formatCount(state.v, target);
      },
      onComplete: () => {
        el.textContent = final;
      },
    });
  }
}

function bindReveals(root: ParentNode): void {
  for (const el of unbound<HTMLElement>('[data-reveal]', root)) {
    const kind = parseRevealKind(el.dataset.reveal);
    if (kind === 'lines') revealLines(el);
    else if (kind === 'draft') revealDraft(el);
    else revealFade(el);
  }
}

/** Initialise (or extend to newly-added nodes under `root`). Safe to call repeatedly. */
export function initMotion(root: ParentNode = document): void {
  register();
  if (!mm) mm = gsap.matchMedia();
  mm.add(
    {
      reduce: '(prefers-reduced-motion: reduce)',
      full: '(prefers-reduced-motion: no-preference)',
    },
    (ctx) => {
      const { reduce } = ctx.conditions as { reduce: boolean; full: boolean };
      runBound = [];
      const mine = runBound;
      if (reduce) {
        showInstantly(root);
        bindCounters(root, false);
      } else {
        bindReveals(root);
        bindCounters(root, true);
      }
      document.documentElement.dataset.motion = 'ready';
      // When the media query flips, GSAP reverts this context; release the elements so the
      // next branch can bind them again.
      return () => {
        for (const el of mine) delete el.dataset[BOUND];
      };
    },
  );
}
