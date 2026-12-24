/** The live parts of the page: the van on the road, the outdoor screen, the game in a full window, the restaurant chat and the fuse. */
import { crewReply, type Speaker } from './crew';

const still = matchMedia('(prefers-reduced-motion: reduce)');
const saving = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

/**
 * Scrolling drives the van: down the page is right along the road, and by the time the road has left the screen the van
 * has too. Scrolling up backs it in again. It follows with a little lag, squats as it pulls away, and its wheels turn
 * by the distance it covers.
 */
function drive(van: HTMLElement) {
  const hero = van.closest<HTMLElement>('section')!;
  const wheels = [...van.querySelectorAll<SVGElement>('[data-wheel]')];
  let at = 0;
  let last = 0;
  let frame = 0;

  const goal = () => {
    const bottom = hero.offsetTop + hero.offsetHeight;
    const seen = Math.max(0, bottom - innerHeight); // on a phone the road starts below the screen
    const gone = bottom * 0.94; // and ends under the header
    return Math.min(1, Math.max(0, (scrollY - seen) / (gone - seen))) * (hero.offsetWidth - van.offsetLeft + van.offsetWidth * 0.1);
  };
  function place(lean: number) {
    van.style.transform = `translate3d(${at.toFixed(1)}px, 0, 0) rotate(${lean.toFixed(2)}deg)`;
    const turn = (at / (van.offsetWidth * 0.052)) * (180 / Math.PI);
    for (const wheel of wheels) wheel.style.transform = `rotate(${turn.toFixed(1)}deg)`;
  }
  function tick(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const to = goal();
    const gap = to - at;
    const done = Math.abs(gap) < 0.4;
    at = done ? to : at + gap * (1 - Math.exp(-dt * 6));
    place(done ? 0 : Math.max(-1.6, Math.min(1.6, -gap * 0.012)));
    frame = done ? 0 : requestAnimationFrame(tick);
  }
  function roll() {
    if (still.matches || frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  addEventListener('scroll', roll, { passive: true });
  addEventListener('resize', roll);
  still.addEventListener('change', () => {
    if (!still.matches) return roll();
    cancelAnimationFrame(frame);
    frame = at = 0;
    place(0);
  });
  // A page restored half way down starts with the van where it belongs.
  if (!still.matches && scrollY > 0) { at = goal(); place(0); }
}

/** The match on the outdoor screen. It waits to be asked under reduced motion or Save-Data. */
function screen(root: HTMLElement) {
  const video = root.querySelector<HTMLVideoElement>('[data-loop-video]')!;
  const button = root.querySelector<HTMLButtonElement>('[data-loop-toggle]')!;
  let wanted = !still.matches && !saving();
  let near = false;
  let held = false;

  function roll() {
    button.classList.toggle('is-paused', !wanted);
    button.setAttribute('aria-label', wanted ? 'Pause the match' : 'Play the match');
    if (!wanted || !near || held) return video.pause();
    if (!video.currentSrc) {
      for (const source of video.querySelectorAll('source')) source.src = source.dataset.src!;
      video.load();
    }
    video.play().catch(() => {});
  }

  video.addEventListener('playing', () => root.classList.add('is-on'));
  button.addEventListener('click', () => { wanted = !wanted; roll(); });
  still.addEventListener('change', () => { wanted = !still.matches; roll(); });
  // A megabyte of match can wait until the page itself has arrived; the still is already up.
  const watch = () => new IntersectionObserver(([entry]) => { near = entry!.isIntersecting; roll(); }).observe(root);
  if (document.readyState === 'complete') watch();
  else addEventListener('load', watch, { once: true });
  button.hidden = false;
  return { hold(on: boolean) { held = on; roll(); } };
}

/** Play opens the published game itself, in a frame that exists only while the window is open. */
function player(dialog: HTMLDialogElement, link: HTMLAnchorElement, onToggle: (open: boolean) => void) {
  const stage = dialog.querySelector<HTMLElement>('[data-play-stage]')!;
  link.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !dialog.showModal) return;
    event.preventDefault();
    const frame = document.createElement('iframe');
    frame.title = 'Bombing Bad, the playable browser version';
    frame.allow = 'autoplay; fullscreen';
    frame.src = link.href;
    frame.addEventListener('load', () => frame.focus());
    stage.replaceChildren(frame);
    dialog.showModal();
    document.documentElement.style.overflow = 'hidden';
    onToggle(true);
  });
  dialog.querySelector('[data-play-close]')!.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    stage.replaceChildren();
    document.documentElement.style.overflow = '';
    onToggle(false);
  });
}

function diner(root: HTMLElement) {
  const form = root.querySelector<HTMLFormElement>('[data-say]')!;
  const input = form.querySelector('input')!;
  const log = root.querySelector<HTMLElement>('[data-log]')!;
  const people = new Map([...root.querySelectorAll<HTMLElement>('[data-crew]')].map((el) => [el.dataset.crew!, el]));
  const bots = [...people].filter(([id]) => id !== 'walter').map(([id, el]) => ({ id, at: el.dataset.at as Speaker['at'] }));
  const quiet = new Map<string, number>();
  let turn = 0;
  let answer = 0;

  function speak(id: string, text: string) {
    const el = people.get(id)!;
    const bubble = el.querySelector<HTMLElement>('[data-bubble]')!;
    const line = document.createElement('span');
    line.textContent = `${el.querySelector('.bb-crew__name')!.textContent}: ${text}`;
    line.dir = 'auto';
    log.append(line);
    while (log.childElementCount > 8) log.firstElementChild!.remove();
    bubble.textContent = text;
    bubble.hidden = false;
    el.classList.remove('is-talking');
    void el.offsetWidth;
    el.classList.add('is-talking');
    clearTimeout(quiet.get(id));
    quiet.set(id, window.setTimeout(() => { bubble.hidden = true; el.classList.remove('is-talking'); }, 6500));
  }

  function say(text: string) {
    const line = text.trim();
    if (!line) return;
    for (const { id } of bots) people.get(id)!.querySelector<HTMLElement>('[data-bubble]')!.hidden = true;
    speak('walter', line);
    // As in the game: a burst of messages gets one answer, to the latest.
    clearTimeout(answer);
    answer = window.setTimeout(() => {
      const reply = crewReply(line, bots, turn++);
      if (reply) speak(reply.speaker.id, reply.text);
    }, 850);
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    say(input.value);
    input.value = '';
  });
  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-opener]')) button.addEventListener('click', () => say(button.textContent!));
}

/** Three seconds, like the bomb in the game. */
function fuse(root: HTMLElement) {
  const button = root.querySelector<HTMLButtonElement>('[data-light]')!;
  const clock = root.querySelector<HTMLElement>('[data-clock]')!;
  const steps = [...root.querySelectorAll<HTMLElement>('[data-step]')];
  let frame = 0;

  function show(burn: number) {
    root.style.setProperty('--burn', String(burn));
    clock.textContent = (3 * (1 - burn)).toFixed(1);
    steps.forEach((step, i) => step.classList.toggle('is-done', burn >= i / (steps.length - 1)));
    root.classList.toggle('is-lit', burn < 1);
    root.classList.toggle('is-blown', burn >= 1);
  }

  button.hidden = false;
  button.addEventListener('click', () => {
    cancelAnimationFrame(frame);
    if (still.matches) return show(1);
    const from = performance.now();
    const tick = (now: number) => {
      const burn = Math.min(1, Math.max(0, now - from) / 3000);
      show(burn);
      if (burn < 1) frame = requestAnimationFrame(tick);
    };
    show(0);
    frame = requestAnimationFrame(tick);
  });
}

/** Eight characters, eight signature moves. Without JS every card is shown; with JS it becomes a compact tab view. */
function roster(root: HTMLElement) {
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('[data-fighter]')];
  const panels = [...root.querySelectorAll<HTMLElement>('[data-panel]')];
  if (!tabs.length || !panels.length) return;
  root.classList.add('is-tabbed');

  function pick(id: string, focus = false) {
    for (const tab of tabs) {
      const on = tab.dataset.fighter === id;
      tab.classList.toggle('is-active', on);
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
      if (on && focus) tab.focus();
    }
    for (const panel of panels) {
      const on = panel.dataset.panel === id;
      panel.classList.toggle('is-active', on);
      panel.hidden = !on;
    }
  }

  pick(tabs[0]!.dataset.fighter!);
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => pick(tab.dataset.fighter!));
    tab.addEventListener('keydown', (event) => {
      let next = -1;
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      if (next < 0) return;
      event.preventDefault();
      pick(tabs[next]!.dataset.fighter!, true);
    });
  });
}

/** A video's poster has no lazy loading of its own. */
function film(video: HTMLVideoElement) {
  const seen = new IntersectionObserver(([entry]) => {
    if (!entry!.isIntersecting) return;
    video.poster = video.dataset.poster!;
    seen.disconnect();
  }, { rootMargin: '900px' });
  seen.observe(video);
}

export function start() {
  drive(document.querySelector<HTMLElement>('[data-rv]')!);
  const loop = screen(document.querySelector<HTMLElement>('[data-loop]')!);
  player(document.querySelector<HTMLDialogElement>('[data-play-dialog]')!, document.querySelector<HTMLAnchorElement>('[data-play]')!, loop.hold);
  diner(document.querySelector<HTMLElement>('[data-diner]')!);
  const rosterEl = document.querySelector<HTMLElement>('[data-roster]');
  if (rosterEl) roster(rosterEl);
  fuse(document.querySelector<HTMLElement>('[data-fuse]')!);
  film(document.querySelector<HTMLVideoElement>('[data-film]')!);
}
