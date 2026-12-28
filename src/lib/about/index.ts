/**
 * Runs /about/: turns scroll into camera positions, puts the right picture on the monitor, and lets its colour into the
 * room. The page works without any of this; the room is drawn only for visitors with a real GPU who like motion.
 */
import { closeContext, openContext } from '@/lib/monument/context';
import { onScenes, setScenes } from '@/lib/scenes';
import { between, clamp, ease, mix, walk, type View } from './camera';
import { momentAt, restsOf, type Rest } from './director';
import { Room, type Levels, type Light } from './room';
import type { ScreenData } from './screens';
import { OPENING, SETUP, viewFrom, WALKS, wallOf, type ShotName } from './shots';
import { HOME_TINT, strips } from './tint';
import { Monitor } from './monitor';

const root = document.documentElement;
const UPRIGHT = matchMedia('(max-aspect-ratio: 6/5)');
const LIGHTS_ON = {
  night: { day: 0.03, sun: 0, glow: 1, lamp: 0, exposure: 2.1, led: 1 },
  day: { day: 1, sun: 1, glow: 1.15, lamp: 0, exposure: 1.25, led: 0.22 },
  lateNight: { day: 0.02, sun: 0, glow: 0.8, lamp: 1, exposure: 2.1, led: 0.1 },
  lateDay: { day: 0.8, sun: 1.15, glow: 1, lamp: 0.35, exposure: 1.25, led: 0.1 },
};
type Mood = (typeof LIGHTS_ON)['night'];
/** Colours of the remote. The first one follows the screen. */
const REMOTE = [undefined, '#ff1f2e', '#1f7bff', '#17e07a', '#ff9a2b'] as const;
const REMOTE_NAMES = ['following the screen', 'crimson', 'blue', 'green', 'amber'];

const painted = (): Promise<void> => new Promise((resolve) => {
  new PerformanceObserver((_, observer) => { observer.disconnect(); resolve(); }).observe({ type: 'paint', buffered: true });
  setTimeout(resolve, 3000);
});

/** Takes the live room away, back to the stills. */
let leave: (() => void) | null = null;

export function initAbout(): void {
  const begin = (): void => void painted().then(() => { if (!root.dataset.room) void sit(); });
  if (root.classList.contains('seated')) begin();
  onScenes((now) => {
    const seated = root.classList.contains('seated');
    if (now === 'on' && !seated) {
      const reading = [...document.querySelectorAll<HTMLElement>('[data-part], [data-step]')]
        .filter((el) => el.getBoundingClientRect().top < innerHeight * 0.4).at(-1);
      const moved = scrollY > 40;
      root.classList.add('seated');
      if (moved && reading) {
        const head = document.querySelector<HTMLElement>('.hdr')?.offsetHeight ?? 0;
        scrollTo({ top: reading.getBoundingClientRect().top + scrollY - head - ('part' in reading.dataset ? 0 : 32), behavior: 'instant' });
      }
      begin();
    } else if (now !== 'on' && seated) {
      if (leave) leave();
      else root.classList.remove('seated');
    }
  });
}

async function sit(): Promise<void> {
  const page = document.querySelector<HTMLElement>('[data-about]');
  const host = page?.querySelector<HTMLElement>('[data-scene]');
  if (!page || !host || !root.classList.contains('seated')) return;
  const params = new URLSearchParams(location.search);
  const gl = openContext(params.get('scene') === 'on');
  if (!gl) return setScenes('none');
  root.dataset.room = 'on';

  const quit = new AbortController();
  const { signal } = quit;
  const coarse = matchMedia('(pointer: coarse)').matches;
  let frameId = 0;
  let started = false; // the first picture has arrived
  let live = false; // and has been drawn
  const wake = (): void => { if (started && !frameId && !signal.aborted && !document.hidden) frameId = requestAnimationFrame(tick); };

  let room: Room;
  let monitor: Monitor;
  try {
    room = new Room({ gl, base: page.dataset.base!, detail: coarse || Math.min(screen.width, screen.height) < 700 ? 1440 : 1920, onReady: wake });
    monitor = new Monitor(gl, wake);
  } catch (error) {
    closeContext(gl);
    if (import.meta.env.DEV) console.warn('The room did not start.', error);
    delete root.dataset.room;
    return setScenes('off');
  }
  const stop = (): void => {
    quit.abort();
    leave = null;
    cancelAnimationFrame(frameId);
    monitor.dispose();
    room.dispose();
    closeContext(gl);
    gl.canvas instanceof HTMLCanvasElement && gl.canvas.remove();
  };
  /** Back to the page of stills, at the words that were being read. */
  leave = (): void => {
    const { part: on, way } = momentAt(rests, scrollY);
    const part = parts[way > 0.5 ? on + 1 : on];
    const at = part?.shot === 'desk' && shown < steps.length - 1 ? steps[shown] : part;
    const moved = scrollY > 40;
    stop();
    for (const el of onWall) el.removeAttribute('style');
    told();
    page.querySelector<HTMLElement>('[data-tools]')!.hidden = true;
    page.querySelector('[data-tools] [data-pause]')!.setAttribute('aria-pressed', 'false');
    delete root.dataset.room;
    root.classList.remove('seated');
    if (moved && at) scrollTo({ top: at.el.getBoundingClientRect().top + scrollY - head - (part === at ? 0 : 32), behavior: 'instant' });
  };

  const fail = (): void => { if (!signal.aborted) setScenes('off'); };

  // ── the page ──
  const parts = [...page.querySelectorAll<HTMLElement>('[data-part]')].map((el) => ({
    el, shot: el.dataset.part as ShotName, late: 'late' in el.dataset, top: 0, text: el.querySelector<HTMLElement>('.part__text, .hero')!,
  }));
  const onWall = [...page.querySelectorAll<HTMLElement>('[data-wall]')];
  const steps = [...page.querySelectorAll<HTMLElement>('[data-step]')].map((el) => ({ el, screen: JSON.parse(el.dataset.screen!) as ScreenData, top: 0, bottom: 0 }));
  let rests: Rest[] = [];
  let upright = UPRIGHT.matches;
  let [width, height, line] = [innerWidth, innerHeight, 0];
  let head = 0;
  const lows = new Map<HTMLElement, number>();
  /** The first and last look run up behind the header; the others are framed below it. */
  const under = (shot: ShotName): number => (shot === 'wide' ? 0 : head);
  const measure = (): void => {
    upright = UPRIGHT.matches;
    [width, height] = [host.clientWidth, host.clientHeight];
    const tall = innerHeight;
    line = upright ? height + (tall - height) * 0.42 : tall * 0.4;
    const box = (el: HTMLElement, inner = true): { top: number; bottom: number } => {
      const { top, bottom } = el.getBoundingClientRect();
      const style = inner ? getComputedStyle(el) : undefined;
      return { top: top + scrollY + parseFloat(style?.paddingTop ?? '0'), bottom: bottom + scrollY - parseFloat(style?.paddingBottom ?? '0') };
    };
    const texts = parts.map(({ el, text, late }) => {
      if (!late) return box(text);
      // These words stick to the window, so where they are depends on the scroll. Their section does not move.
      const { top, bottom } = box(el, false);
      return { top: top + parseFloat(getComputedStyle(text).paddingTop), bottom };
    });
    texts[0]!.bottom = upright ? texts[0]!.bottom : tall * 0.34;
    rests = restsOf(texts, upright ? tall * 0.9 : tall * 0.7, upright ? height + 40 : tall * 0.26, document.documentElement.scrollHeight - tall);
    for (const s of steps) Object.assign(s, box(s.el, false));
    head = document.querySelector<HTMLElement>('.hdr')?.offsetHeight ?? 0;
    for (const p of parts) p.top = box(p.el, false).top;
    for (const { el, shot } of parts) {
      const top = under(shot);
      const low = wallOf(shot, width / (height - top));
      if (low) lows.set(el, top + low * (height - top));
    }
  };

  // ── light ──
  const isDay = (): number => (root.dataset.theme === 'light' ? 1 : 0);
  let noon = isDay();
  let up = scrollY > innerHeight * 0.5 ? 1 : 0; // the strips, or the sun, coming on: the one entrance
  let picked = 0;
  let tint = strips(HOME_TINT);
  let wanted = HOME_TINT;
  let aim = tint;
  monitor.onTint = (hex) => { wanted = hex; retint(); };
  const retint = (): void => {
    const hex = REMOTE[picked] ?? wanted;
    aim = strips(hex);
    page.style.setProperty('--lamp', hex);
    wake();
  };
  const needs = (late: boolean, day = isDay()): Light[] => ['day', 'glow', ...(day ? ['sun' as const] : []), 'led', ...(late ? ['lamp' as const] : [])];
  let ground = [0, 0, 0];
  const readGround = (): void => {
    ground = (getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g) ?? ['11', '11', '13']).slice(0, 3).map((v) => Number(v) / 255);
  };

  // ── camera ──
  const lean = { x: 0, y: 0, toX: 0, toY: 0 };
  const viewOf = (index: number, through: number, aspect: number): View => viewFrom(parts[index]!.shot, through, aspect, upright, lean);

  let y = scrollY;
  let last = performance.now();
  /** Pixels per CSS pixel: the window's own, up to a limit, less on a computer that cannot keep up. */
  let quality = 1;
  const dpr = (): number => Math.min(devicePixelRatio || 1, coarse ? 1.75 : 1.6) * quality;
  let resized = true;
  const times: number[] = [];
  let atFirst = 0; // the usual time between frames when they were first found slow
  let shown = 0;
  let place = '';
  let lastPart = -1;

  /** What is said about the film beside the first words, which can be about four different ones. */
  const saying = page.querySelector<HTMLElement>('[data-say]');
  const first = saying?.textContent ?? '';
  const told = (text = first): void => { if (saying) saying.textContent = text; };
  /** The step at the reading line decides what is on the monitor. The last one is the end of the page. */
  const read = (moment: number): void => {
    let to = 0;
    let least = Infinity;
    const atDesk = parts[moment]!.shot === 'desk';
    if (!atDesk) to = moment > 1 ? steps.length - 1 : 0;
    else steps.forEach((s, i) => {
      const away = Math.max(s.top - y - line, line - (s.bottom - y), 0);
      if (i < steps.length - 1 && away < least) [least, to] = [away, i];
    });
    // Leaving the desk also ends a project that was pointed at.
    const now = `${atDesk ? 'desk' : 'room'} ${to}`;
    if (now === place) return;
    place = now;
    const down = to > shown;
    shown = to;
    if (steps[to + 1]) monitor.ready(steps[to + 1]!.screen);
    // A project that has the keyboard's focus stays on.
    if (atDesk && !to && document.activeElement?.matches('a[data-screen]:focus-visible')) return;
    void monitor.show(steps[to]!.screen, down).then((shows) => {
      if (!shows) setTimeout(() => { if (place === now) place = ''; }, 1500); // the next scroll asks again
    });
    if (!to) told();
  };
  /** Words come up on the bare wall only, never over the things in front of it. */
  const clearing = (el: HTMLElement): number => {
    const { top, bottom } = el.getBoundingClientRect();
    const low = lows.get(el.closest<HTMLElement>('[data-part]')!) ?? innerHeight;
    // A text taller than the wall counts as clear once it starts under the header.
    const past = Math.min(bottom, top + low - head - 40) - low;
    return clamp(1 - past / (innerHeight * 0.13));
  };
  const write = (): void => {
    for (const [el, share] of onWall.map((el) => [el, upright ? 1 : clearing(el)] as const)) {
      const opacity = share === 1 ? '' : share.toFixed(2);
      if (el.style.opacity === opacity) continue;
      el.style.opacity = opacity;
      el.style.pointerEvents = share < 0.1 ? 'none' : '';
    }
  };

  const tick = (now: number): void => {
    frameId = 0;
    const dt = clamp((now - last) / 1000, 0.001, 0.1);
    last = now;
    let busy = false;
    const glide = (from: number, to: number, speed: number, close: number): number => {
      if (Math.abs(to - from) < close) return to;
      busy = true;
      return from + (to - from) * (1 - Math.exp(-dt * speed));
    };
    y = Math.abs(scrollY - y) > innerHeight * 4 ? scrollY : glide(y, scrollY, 9, 0.4);
    lean.x = glide(lean.x, lean.toX, 4, 0.002);
    lean.y = glide(lean.y, lean.toY, 4, 0.002);
    const m = momentAt(rests, y);
    const { part, way, through } = m;
    const next = way > 0 ? part + 1 : part;
    if (part !== lastPart) { lastPart = part; fetchAround(part); }
    read(way > 0.5 ? next : part);
    write();

    const [here, there] = [parts[part]!, parts[next]!];
    const ready = (p: (typeof parts)[number]): boolean => room.has(p.shot, needs(p.late));
    if (!ready(here) && !ready(there)) return; // the last frame stays until something can replace it
    if (resized) {
      // Only now: a new size empties the canvas.
      room.resize(Math.round(width * dpr()), Math.round(height * dpr()));
      resized = false;
    }
    if (live && up < 1) { up = Math.min(1, up + dt / 1.7); busy = true; }
    noon = glide(noon, isDay(), 3.4, 0.002);
    tint = tint.map((v, i) => glide(v, aim[i]!, 5, 0.002)) as typeof tint;

    const walks = WALKS.has(`${here.shot}>${there.shot}`);
    const e = ease(way);
    /** The part of the canvas a shot fills. */
    const openOf = (p: (typeof parts)[number]): number => (SETUP[p.shot].framed && !upright ? OPENING : 1);
    const spot = (p: (typeof parts)[number], open = openOf(p), top = under(p.shot)): readonly [number, readonly number[]] =>
      [(width * open) / (height - top), [0, 0, gl.canvas.width * open, gl.canvas.height * (1 - top / height)]];

    const rise = ease(up);
    /** At the very end the strips go out and the bedside lamp comes on. */
    const levelsOf = (p: (typeof parts)[number]): Levels => {
      const late = p.late ? ease((y - p.top) / (innerHeight * 0.5) + 0.3) : 0;
      const level = (key: keyof Mood): number => mix(
        mix(LIGHTS_ON.night[key], LIGHTS_ON.lateNight[key], late),
        mix(LIGHTS_ON.day[key], LIGHTS_ON.lateDay[key], late), noon);
      const led = (picked && noon > 0.5 ? Math.max(level('led'), 0.6) : level('led')) * rise;
      return { day: level('day'), sun: level('sun') * rise, glow: level('glow'), lamp: level('lamp'), exposure: level('exposure'), strips: tint.map((v) => v * led) };
    };

    monitor.look(here.shot === 'wide' || here.shot === 'desk' || there.shot === 'desk' || there.shot === 'wide');
    const { playing } = monitor;
    if (next === part || !ready(there) || !ready(here)) {
      const at = ready(here) ? part : next;
      const [aspect, region] = spot(parts[at]!);
      room.draw({ shot: parts[at]!.shot, view: viewOf(at, at === part ? (way > 0 ? 1 : through) : 0, aspect), region, levels: levelsOf(parts[at]!) }, undefined, 0, playing, ground);
    } else if (walks) {
      const [aspect, region] = spot(here, mix(openOf(here), openOf(there), e), mix(under(here.shot), under(there.shot), e));
      const view = between(viewOf(part, 1, aspect), viewOf(next, 0, aspect), e);
      const levels = levelsOf(here);
      room.blendOf({ shot: here.shot, view, region, levels }, { shot: there.shot, view, region, levels }, ease((way - 0.22) / 0.56), playing, ground);
    } else {
      // The next shot comes up with the page while its camera settles; the one before leans in as it goes.
      const [[a, left], [b, right]] = [spot(here), spot(there)];
      room.draw(
        { shot: here.shot, view: walk(viewOf(part, 1, a), SETUP[here.shot].far * 0.1 * way), region: left, levels: levelsOf(here) },
        { shot: there.shot, view: walk(viewOf(next, 0, b), SETUP[there.shot].far * 0.16 * (1 - way)), region: right, levels: levelsOf(there) },
        way, playing, ground,
      );
    }
    busy ||= monitor.turning;

    if (busy && live && atFirst >= 0 && times.push(dt) === 45) {
      const usual = times.sort((a, b) => a - b)[22]!;
      times.length = 0;
      if (usual > 0.024) {
        const before = quality;
        atFirst ||= usual;
        if (dpr() > 0.85) quality *= 0.8;
        else {
          // Not faster even when small: the display itself is slow, so give it the full picture.
          if (usual > atFirst * 0.9) quality = 1;
          atFirst = -1;
        }
        resized = quality !== before;
      }
    }
    if (!live) {
      live = busy = true;
      clearTimeout(deadline);
      root.dataset.room = 'live';
    }
    if (busy) wake();
  };

  let round = 0;
  /** Fetch the shot that is on, then its neighbours. A failure gets one more try; without the shot that is on, the stills take over. */
  const fetchAround = (part: number): void => {
    const mine = ++round;
    const near = [part, part + 1, part - 1].filter((i) => parts[i]);
    room.keep(new Set(near.map((i) => parts[i]!.shot)));
    void (async () => {
      for (const i of near) for (const last of [false, true]) {
        const { shot, late } = parts[i]!;
        try {
          await room.load(shot, needs(late));
          if (mine !== round || signal.aborted) return;
          break;
        } catch (error) {
          if (mine !== round || signal.aborted) return;
          if (import.meta.env.DEV) console.warn(error);
          wake(); // a light it can do without may be the one that failed
          if (last && i === part && !room.has(shot, needs(late))) return fail();
          if (!last) await new Promise((resolve) => { setTimeout(resolve, 700); });
          if (mine !== round || signal.aborted) return;
        }
      }
    })();
  };

  // ── start ──
  measure();
  addEventListener('pagehide', (event) => { if (!event.persisted && !signal.aborted) stop(); }, { signal });
  (gl.canvas as HTMLCanvasElement).addEventListener('webglcontextlost', fail, { signal });
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (event) => { if (event.matches) setScenes('none'); }, { signal });
  let deadline = 0;
  /** A page that is not looked at draws nothing, so its time does not count. */
  const patience = (): void => {
    clearTimeout(deadline);
    if (!live && !document.hidden) deadline = window.setTimeout(fail, 15000);
  };
  patience();
  document.addEventListener('visibilitychange', patience, { signal });
  signal.addEventListener('abort', () => clearTimeout(deadline));
  try {
    const { shot, late } = parts[momentAt(rests, scrollY).part]!;
    const lights = needs(late);
    await Promise.all([
      room.load(shot, lights).catch((error: unknown) => { if (!room.has(shot, lights)) throw error; }),
      monitor.show(steps[0]!.screen),
    ]);
  } catch (error) {
    if (!signal.aborted && import.meta.env.DEV) console.warn('The room did not load.', error);
    return fail();
  }
  if (signal.aborted) return;
  wanted = HOME_TINT; // the room starts in its own colour
  retint();
  tint = aim;
  // The theme, the scroll or the window may have changed while the pictures came in. The first frame goes by what is true now.
  readGround();
  noon = isDay();
  measure();
  host.append(gl.canvas as HTMLCanvasElement);
  y = scrollY;
  last = performance.now();
  started = true;
  wake();

  // ── what moves it ──
  addEventListener('scroll', wake, { signal, passive: true });
  document.addEventListener('visibilitychange', () => { monitor.look(!document.hidden); last = performance.now(); wake(); }, { signal });
  const again = (): void => {
    if (signal.aborted) return;
    measure();
    resized = true;
    wake();
  };
  let size = '';
  const sizes = new ResizeObserver(() => {
    const now = `${host.clientWidth}x${host.clientHeight}x${page.offsetHeight}`;
    if (now !== size) { size = now; again(); }
  });
  sizes.observe(page);
  addEventListener('resize', again, { signal });
  void document.fonts.ready.then(again);
  if (!coarse) addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    [lean.toX, lean.toY] = [(event.clientX / innerWidth) * 2 - 1, 1 - (event.clientY / innerHeight) * 2];
    wake();
  }, { signal, passive: true });

  const themes = new MutationObserver(() => {
    readGround();
    lastPart = -1; // the next frame asks for the lights of this theme
    wake();
  });
  themes.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  signal.addEventListener('abort', () => { themes.disconnect(); sizes.disconnect(); });

  // A link reached with the keyboard may still be waiting below the wall, or be hidden by the picture on upright screens:
  // bring it up. At once, because the browser's own smooth scroll loses its way when the next Tab comes before it ends.
  page.addEventListener('focusin', (event) => {
    const target = event.target as HTMLElement;
    if (!target.matches(':focus-visible') || target.closest('[data-tools]')) return; // a pressed mouse button also gives focus, and the link must stay under it
    const el = target.closest<HTMLElement>('[data-wall]');
    const { top, bottom } = target.getBoundingClientRect();
    if (upright) {
      if (top < height + 16 || bottom > innerHeight - 16) scrollTo({ top: scrollY + top - height - 48, behavior: 'instant' });
    } else if (el && clearing(el) < 1) scrollTo({ top: scrollY + el.getBoundingClientRect().top - head - 32, behavior: 'instant' });
  }, { signal });

  // A project named in the text plays when it is pointed at.
  for (const link of page.querySelectorAll<HTMLElement>('a[data-screen]')) {
    const data = JSON.parse(link.dataset.screen!) as ScreenData;
    const play = (): void => {
      void monitor.show(data);
      told(`${link.textContent}. ${data.say ?? ''}`);
    };
    link.addEventListener('pointerenter', play, { signal });
    link.addEventListener('focus', play, { signal });
  }

  const tools = page.querySelector<HTMLElement>('[data-tools]')!;
  tools.hidden = false;
  const light = tools.querySelector<HTMLButtonElement>('[data-light]')!;
  const said = light.querySelector('span:last-child')!;
  light.addEventListener('click', () => {
    picked = (picked + 1) % REMOTE.length;
    light.setAttribute('aria-label', `${said.textContent}, now ${REMOTE_NAMES[picked]}`);
    retint();
  }, { signal });
  const pause = tools.querySelector<HTMLButtonElement>('[data-pause]')!;
  let paused = false;
  pause.addEventListener('click', () => {
    paused = !paused;
    pause.setAttribute('aria-pressed', String(paused));
    monitor.pause(paused);
  }, { signal });
}
