/**
 * The five films on one wall. Scrolling moves the light from one opening to the next: wide rooms open left to
 * right, tall ones top to bottom. Per frame only transforms are written. When a filter is on, motion is unwanted
 * or the window is low, `sync()` hands the same markup back to plain flow.
 */
import { offsets, onShow, openings, positionAt, reelLength, restOf, slide, type Room } from './aperture';
import { Footage, type Shape } from './footage';

interface Film {
  root: HTMLElement;
  pane: HTMLElement;
  /** The wide film, or the tall one on a tall screen. */
  lens: HTMLElement;
  /** The narrow film that fills a slit in the overview and a sliver later. */
  slit: HTMLElement;
  tag: HTMLElement;
  card: HTMLElement;
  footage: Record<Shape, Footage>;
  level: number;
  until: number;
}

const WIDE = 16 / 9;
const TALL = 4 / 5;
const SLIT = 4 / 9;
/** Below this the wall has no room for a picture and its text. */
const LOW = 480;
/** Smallest picture worth opening on a tall screen and on a wide one. */
const LEAST = { column: 190, row: 260 };
/** How much larger than its opening the open film may be: near-square rooms lose a little of its sides, not more. */
const CROP = 1.12;
const SEAM = 4;
/** Seconds for the wall to close two thirds of the distance to the scroll position, and to a pointer. */
const FOLLOW = 0.085;
const SWAY = 0.13;
const LIFT = 0.11;

export interface Reel {
  /** Re-read which films are on the list and the shape of the room. */
  sync(): void;
  /** Scroll position that puts a film on show, while the wall is in use. */
  stop(id: string): number | undefined;
  /** Stand where the page is scrolled to at once, without passing the films in between. */
  snap(): void;
  /** The entrance, for a visitor who starts at the top. */
  arrive(): void;
}

export function createReel(root: HTMLElement, bar: HTMLElement): Reel {
  const stage = root.querySelector<HTMLElement>('[data-stage]')!;
  const pauseButton = root.querySelector<HTMLButtonElement>('[data-pause]')!;
  const all = Array.from(root.querySelectorAll<HTMLElement>('[data-film]'), (el): Film => {
    const part = (name: string) => el.querySelector<HTMLElement>(`[data-${name}]`)!;
    const [lens, slit] = [part('lens'), part('slit')];
    const starts = el.dataset.from!.split(',').map(Number);
    const footage = (shape: Shape, at: number) => new Footage(shape === 'slit' ? slit : lens, `${el.dataset.film}-${shape}`, starts[at]!);
    return {
      root: el, pane: part('pane'), lens, slit, tag: part('tag'), card: part('card'),
      footage: { slit: footage('slit', 0), wide: footage('wide', 1), tall: footage('tall', 2) },
      level: Number(el.dataset.level),
      until: Number(el.dataset.until),
    };
  });
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const portrait = matchMedia('(max-aspect-ratio: 4/5)');
  const thrifty = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;
  const framed = window.self !== window.top;

  let films = all;
  let live = false;
  let column = false;
  let width = 0;
  let height = 0;
  let header = 0;
  let origin = 0; // where the wall starts on the page
  let length = 0;
  let cap = 0; // text under an open picture
  let foot = 0; // text under a band in the overview, tall screens only
  let shade = 0; // height of the toolbar lying over the overview
  let room: Room = { size: 0, gap: 0, sliver: 0, peek: 0 };
  let media = { w: 0, h: 0 };
  let narrow = 0; // width of a narrow film at full height
  let turn = 0; // opening at which the narrow film starts giving way to the wide one

  let position = 0;
  let sway: number[] = [];
  let lead = -1;
  let showing: number | undefined;
  let frame = 0;
  let last = 0;

  let away = false; // the toolbar should leave
  let lift = 0; // how far it has left, 0 to 1

  let near = false;
  let paused = false;
  let ready = false;
  let lastY = scrollY;
  const inView = new Set<Element>();

  /* ── footage ── */

  const moving = () => ready && !still.matches && !thrifty && !framed;

  /**
   * Only what is worth watching moves: every film in the overview at rest, later the one on show and the one taking
   * over. Decoding all five while the first one opens would cost frames.
   * The next film is fetched while the current one plays.
   */
  function roll(): void {
    const on = new Map<Footage, number | undefined>();
    const soon = new Set<Footage>();
    if (moving() && !paused && !document.hidden) {
      films.forEach(({ footage, pane, until }, i) => {
        const away = Math.abs(position - (i + 1));
        if (!live) {
          if (inView.has(pane)) on.set(portrait.matches ? footage.tall : footage.wide, undefined);
        } else if (near && column) {
          if (position === 0 || away < 1) on.set(footage.tall, position === 0 ? until : undefined);
        } else if (near) {
          if (position === 0 || (position < 1 && i === 0)) on.set(footage.slit, undefined);
          if (away < 1) on.set(footage.wide, undefined);
          else if (away < 2) soon.add(footage.wide);
        }
      });
    }
    for (const { footage } of all) for (const shot of Object.values(footage)) if (!on.has(shot)) shot.pause();
    for (const [shot, until] of on) shot.play(until);
    if (soon.size) setTimeout(() => soon.forEach((shot) => shot.load()), 1200);
  }

  /* ── drawing ── */

  const target = () => positionAt((scrollY - origin) / height, films.length);

  function place(): void {
    const n = films.length;
    const dots = devicePixelRatio || 1;
    // The pictures start under the toolbar and push it out as the first film opens; it never leaves a hole.
    bar.style.transform = `translate3d(0,${-101 * lift}%,0)`;
    if (column) pauseButton.style.transform = `translate3d(0,${shade * (1 - lift)}px,0)`;
    const top = column ? shade * (1 - Math.min(1, position)) : 0;
    const here = { ...room, size: room.size - top };
    const sizes = openings(position, n, here).map((s, i) => s + (sway[i] ?? 0));
    offsets(sizes, room.gap).forEach((exact, i) => {
      // Whole device pixels: a seam between two half pixels would let the picture behind it through.
      const start = Math.round(exact * dots) / dots;
      const film = films[i]!;
      const size = sizes[i]!;
      if (column) {
        const mine = Math.max(0, 1 - Math.abs(position - (i + 1)));
        const picture = Math.round(Math.max(0, size - foot * Math.max(0, 1 - position) - cap * mine) * dots) / dots;
        const y = Math.round((top + start) * dots) / dots;
        const level = film.level + (0.5 - film.level) * mine;
        film.pane.style.transform = `translate3d(0,${y}px,0)`;
        film.lens.style.transform = `translate3d(${(width - media.w) / 2}px,${slide(picture, media.h, level)}px,0)`;
        film.tag.style.transform = film.card.style.transform = `translate3d(0,${y + picture}px,0)`;
        film.tag.style.opacity = String(Math.max(0, 1 - position * 5));
        film.card.style.setProperty('--seen', Math.min(1, Math.max(0, (mine - 0.22) / 0.4)).toFixed(2));
      } else {
        const picture = height - cap;
        // The narrow film grows with its opening while it dissolves into the wide one.
        const grow = Math.max(1, (size + 2) / narrow);
        const share = (size - turn) / (turn * 0.17);
        const under = shade * Math.max(0, 1 - position);
        film.pane.style.transform = `translate3d(${start}px,0,0)`;
        film.lens.style.transform = `translate3d(${slide(size, media.w, 0.5)}px,${(picture - media.h) / 2}px,0)`;
        film.slit.style.transform = `translate3d(${(size - narrow * grow) / 2}px,${(picture * (1 - grow)) / 2 + under}px,0) scale(${grow})`;
        film.slit.style.opacity = String(Math.min(1, Math.max(0, 1 - share)));
        film.lens.style.visibility = share > 0 ? '' : 'hidden';
        film.tag.style.transform = `translate3d(${start}px,0,0)`;
        film.tag.style.opacity = String(Math.max(0, 1 - position * 2.6));
      }
    });

    const now = onShow(position, n);
    if (now === showing) return;
    showing = now;
    root.toggleAttribute('data-open', now >= 0);
    films.forEach((film, i) => film.root.classList.toggle('is-on', i === now));
    for (const time of ['night', 'day']) {
      if (now < 0) stage.style.removeProperty(`--ground-${time}`);
      else stage.style.setProperty(`--ground-${time}`, films[now]!.root.style.getPropertyValue(`--${time}`));
    }
  }

  function step(now: number): void {
    frame = 0;
    if (!live) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const to = target();
    const before = position;
    position += (to - position) * (1 - Math.exp(-dt / FOLLOW));
    if (Math.abs(to - position) < 0.0006) position = to;

    // A pointer moves the wall too, at its own pace and on top of the scroll.
    const pulled = lead < 0 ? undefined : openings(position, films.length, room, lead);
    const plain = pulled && openings(position, films.length, room);
    let restless = 0;
    sway = films.map((_, i) => {
      const goal = pulled ? pulled[i]! - plain![i]! : 0;
      const from = sway[i] ?? 0;
      const next = from + (goal - from) * (1 - Math.exp(-dt / SWAY));
      const left = Math.abs(goal - next);
      restless = Math.max(restless, left);
      return left < 0.3 ? goal : next;
    });
    const rise = away ? Math.min(1, position) : 0;
    lift += (rise - lift) * (1 - Math.exp(-dt / LIFT));
    if (Math.abs(rise - lift) < 0.002) lift = rise;
    lift = Math.min(lift, position);
    place();

    if (Math.floor(before) !== Math.floor(position) || (before % 1 === 0) !== (position % 1 === 0)) {
      // A film that was only a sliver starts from its beginning as it opens.
      const opening = position > before ? Math.floor(position) : Math.ceil(position) - 1;
      if (before === Math.round(before) && before >= 1 && opening >= 0) films[opening]?.footage[column ? 'tall' : 'wide'].rewind(column ? 0 : undefined);
      roll();
    }
    if (position !== to || lift !== rise || restless > 0.3) wake();
  }

  function wake(): void {
    if (frame || !live) return;
    // The first frame after a rest must not count the rest as elapsed time.
    if (performance.now() - last > 60) last = performance.now() - 16;
    frame = requestAnimationFrame(step);
  }

  /* ── the toolbar steps aside while a film is on, and comes back on the way up ── */

  function shadeBar(): void {
    const y = scrollY - origin;
    const moved = scrollY - lastY;
    const among = live && y > 0 && y < length - height * 0.6;
    if (!among || moved < -2 || bar.matches(':has(:focus-visible, dialog[open])')) away = false;
    else if (moved > 2) away = true;
    if (Math.abs(moved) > 2) lastY = scrollY;
  }

  /* ── the shape of the room ── */

  function measure(): void {
    const n = films.length;
    width = stage.clientWidth;
    height = stage.clientHeight;
    header = parseFloat(getComputedStyle(stage).top) || 0;
    shade = bar.offsetHeight;
    const gap = column ? 3 : 4;
    const tallest = () => Math.ceil(Math.max(...films.map((film) => film.card.offsetHeight)));
    if (column) {
      stage.style.setProperty('--open', `${width}px`);
      // The ground under a text runs a little further, so no line of the picture behind it shows at the seam.
      cap = tallest() - SEAM;
      foot = Math.ceil(Math.max(...films.map((film) => film.tag.offsetHeight))) - SEAM;
      room = { size: height, gap, sliver: 8, peek: 40 };
      const w = Math.max(width, (height - cap) * TALL);
      media = { w, h: w / TALL };
    } else {
      const share = (width - gap * (n - 1)) / n;
      stage.style.setProperty('--slit', `${Math.floor(share)}px`);
      // The picture's height decides its width, the width decides how the text wraps, and the text the height.
      let open = width * 0.8;
      const tags = Math.ceil(Math.max(...films.map((film) => film.tag.offsetHeight)));
      for (let pass = 0; pass < 2; pass++) {
        stage.style.setProperty('--open', `${open}px`);
        cap = Math.max(tallest(), tags, Math.ceil(height - (open / WIDE) * CROP));
        const spare = (width - gap * (n - 1) - (height - cap) * WIDE) / (n - 1);
        const sliver = Math.round(Math.min(width * 0.065, Math.max(14, spare)));
        room = { size: width, gap, sliver, peek: sliver * 1.5 + 24 };
        open = width - (sliver + gap) * (n - 1);
      }
      const w = Math.max(open, (height - cap) * WIDE) + 2; // openings are rounded, pictures must still reach the edge
      media = { w, h: w / WIDE };
      narrow = (height - cap) * SLIT;
      // Past what a pointer opens, so that hovering never starts the dissolve.
      turn = Math.max(narrow, share) * 1.3;
      films.forEach((film, i) => (film.card.style.transform = `translate3d(${i * (room.sliver + gap)}px,0,0)`));
    }
    if (column) stage.style.setProperty('--slit', `${Math.floor((height - shade - gap * (n - 1)) / n - foot)}px`);
    stage.style.setProperty('--picture', `${height - cap}px`);
    for (const film of films) {
      Object.assign(film.lens.style, { width: `${media.w}px`, height: `${media.h}px` });
      Object.assign(film.slit.style, { width: `${narrow}px`, height: `${height - cap}px` });
    }
  }

  function reset(): void {
    for (const film of all) {
      for (const el of [film.pane, film.lens, film.slit, film.tag, film.card]) el.removeAttribute('style');
      film.root.classList.remove('is-on');
    }
    root.removeAttribute('data-open');
    root.style.removeProperty('height');
    bar.style.removeProperty('transform');
    pauseButton.style.removeProperty('transform');
    stage.removeAttribute('style');
    showing = undefined;
    sway = [];
    lead = -1;
  }

  function sync(): void {
    // Laying out again changes the page's length; whoever is reading must not be moved by it.
    const was = { live, y: scrollY, at: (scrollY - origin) / height, past: scrollY - origin - length };
    films = all.filter((film) => !film.root.hidden);
    const filtered = document.querySelector('[data-filter-item][hidden]') !== null;
    reset();
    column = portrait.matches;
    live = !filtered && !still.matches && !framed && innerHeight >= LOW && films.length > 1;
    root.dataset.layout = live ? (column ? 'column' : 'row') : 'static';
    if (live) {
      measure();
      if (height - cap < LEAST[column ? 'column' : 'row']) {
        live = false;
        reset();
        root.dataset.layout = 'static';
      }
    }
    if (live) {
      // The pictures of this layout come first; the wide ones wait behind the narrow ones.
      for (const film of films) {
        const [first, second] = column ? [film.lens, film.slit] : [film.slit, film.lens];
        first.querySelector('img')!.loading = 'eager';
        if (!column) second.querySelector('img')!.fetchPriority = 'low';
      }
      length = Math.round(height * (1 + reelLength(films.length)));
      root.style.height = `${length}px`;
      origin = root.offsetTop - header;
      const same = !was.live || was.at < 0 ? was.y : was.past > 0 ? origin + length + was.past : origin + was.at * height;
      if (Math.abs(same - scrollY) > 1) scrollTo({ top: same, behavior: 'instant' });
      snap();
    }
    pauseButton.hidden = !moving();
    shadeBar();
    roll();
  }

  function snap(): void {
    if (!live) return;
    position = target();
    lift = away ? Math.min(1, position) : 0;
    place();
    roll();
  }

  function arrive(): void {
    if (!live || position > 0) return;
    films.forEach((film, i) => film.root.style.setProperty('--i', String(i)));
    root.classList.add('is-arriving');
    setTimeout(() => root.classList.remove('is-arriving'), 1700);
  }

  const stop = (id: string): number | undefined => {
    const k = films.findIndex((film) => film.root.id === id);
    return live && k >= 0 ? origin + restOf(k + 1) * height : undefined;
  };

  /* ── input ── */

  addEventListener('scroll', () => { lead = -1; shadeBar(); wake(); }, { passive: true });
  bar.addEventListener('focusin', () => { shadeBar(); wake(); });
  for (const film of all) {
    const hit = film.pane.querySelector<HTMLAnchorElement>('[data-hit]')!;
    // The picture on show opens its case study; any other one is brought into the light first, as is a name.
    hit.addEventListener('click', (event) => {
      if (!live || films.indexOf(film) === showing || event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      scrollTo({ top: stop(film.root.id)!, behavior: 'smooth' });
    });
    film.tag.addEventListener('click', () => scrollTo({ top: stop(film.root.id)!, behavior: 'smooth' }));
    film.card.addEventListener('focusin', () => {
      if (live && films.indexOf(film) !== showing) scrollTo({ top: stop(film.root.id)!, behavior: 'instant' });
    });
  }
  // Only a hand moving the pointer counts, not the wall moving under a resting one.
  let hand = '';
  stage.addEventListener('pointermove', (event) => {
    const now = `${event.screenX},${event.screenY}`;
    if (event.pointerType !== 'mouse' || !live || now === hand) return;
    hand = now;
    const over = films.findIndex((film) => film.pane.contains(event.target as Node) || film.tag.contains(event.target as Node));
    const next = over === showing ? -1 : over;
    if (next === lead) return;
    lead = next;
    wake();
  });
  stage.addEventListener('pointerleave', () => { lead = -1; wake(); });
  pauseButton.addEventListener('click', () => {
    paused = !paused;
    pauseButton.setAttribute('aria-pressed', String(paused));
    roll();
  });
  document.addEventListener('visibilitychange', roll);
  still.addEventListener('change', () => {
    for (const { footage } of all) for (const shot of Object.values(footage)) shot.drop();
    sync();
  });

  new IntersectionObserver(([entry]) => { near = entry!.isIntersecting; roll(); }, { rootMargin: '10% 0px' }).observe(root);
  const panes = new IntersectionObserver((entries) => {
    for (const entry of entries) inView[entry.isIntersecting ? 'add' : 'delete'](entry.target);
    if (!live) roll();
  }, { threshold: 0.35 });
  for (const film of all) panes.observe(film.pane);

  // The page first: films are fetched once it has settled.
  const settle = () => setTimeout(() => { ready = true; pauseButton.hidden = !moving(); roll(); }, 400);
  if (document.readyState === 'complete') settle();
  else addEventListener('load', settle, { once: true });

  return { sync, stop, snap, arrive };
}
