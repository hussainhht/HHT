/**
 * Shared theme controller: one state for every [data-theme-toggle] on the page.
 * <html data-theme> is set before first paint by the inline script in BaseLayout; this module owns
 * every later change, its persistence and the reveal.
 *
 * The reveal is an iris: a same-document View Transition whose new frame opens as a circle from the
 * control that was used, edged with a crimson hairline. Toggling again mid-reveal runs the same iris
 * backwards instead of cutting to a second one.
 */
import { SITE } from '@/lib/site';

export type Theme = 'dark' | 'light';

export const THEME_KEY = 'hht-theme';

const root = document.documentElement;
const META = {
  dark: { label: 'Switch to light theme', color: SITE.themeColor },
  light: { label: 'Switch to dark theme', color: SITE.themeColorLight },
} as const;

/** The theme the visitor asked for. During a reversed reveal it differs from the painted one. */
let wanted: Theme = painted();

function painted(): Theme {
  return root.dataset.theme === 'light' ? 'light' : 'dark';
}

function stored(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return wanted; // storage blocked: keep the theme for this page only
  }
}

interface Reveal {
  transition: ViewTransition;
  /** Iris first, rim second; empty until the browser has captured both frames. */
  animations: Animation[];
}

const REVEAL_MS = 720;
let reveal: Reveal | null = null;

/** Controls answer at once, even while the page is still mid-reveal. */
function announce(): void {
  root.dataset.themeIcon = wanted;
  for (const button of document.querySelectorAll('[data-theme-toggle]')) button.setAttribute('aria-label', META[wanted].label);
}

function paint(): void {
  root.dataset.theme = wanted;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META[wanted].color);
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', wanted);
}

function canReveal(): boolean {
  return (
    typeof document.startViewTransition === 'function' &&
    window.self === window.top && // framed pages (the room monitor) stay free of view transitions
    document.visibilityState === 'visible' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function open(control: HTMLElement): void {
  const box = control.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const radius = Math.ceil(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))) + 4;

  // The rim needs an element of its own to become a view-transition group.
  const rim = document.createElement('div');
  rim.className = 'theme-rim';
  rim.setAttribute('aria-hidden', 'true');
  document.body.append(rim);
  root.style.setProperty('--iris-at', `${x}px ${y}px`);
  root.dataset.themeSwitching = 'reveal';

  const current: Reveal = {
    transition: document.startViewTransition(() => {
      announce();
      paint();
    }),
    animations: [],
  };
  reveal = current;

  const run = (pseudoElement: string, frames: Keyframe[]): Animation =>
    root.animate(frames, { duration: REVEAL_MS, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', fill: 'both', pseudoElement });

  current.transition.ready
    .then(() => {
      const iris = run('::view-transition-new(root)', [
        { clipPath: `circle(0px at ${x}px ${y}px)` },
        { clipPath: `circle(${radius}px at ${x}px ${y}px)` },
      ]);
      const edge = run('::view-transition-group(theme-rim)', [
        { width: '0px', height: '0px', transform: `translate(${x}px, ${y}px)` },
        { width: `${radius * 2}px`, height: `${radius * 2}px`, transform: `translate(${x - radius}px, ${y - radius}px)` },
      ]);
      // A reversed iris ends closed on the old frame; put the old theme back underneath before it lifts.
      iris.onfinish = () => {
        if (wanted !== painted()) paint();
      };
      current.animations = [iris, edge];
      if (wanted !== painted()) current.transition.skipTransition(); // toggled back during capture
    })
    .catch(() => {
      /* skipped: the theme itself is already applied */
    });

  void current.transition.finished.finally(() => {
    if (wanted !== painted()) paint();
    for (const animation of current.animations) animation.cancel(); // or their fill leaks into the next reveal
    rim.remove();
    root.style.removeProperty('--iris-at');
    delete root.dataset.themeSwitching;
    reveal = null;
  });
}

/** Swap with no motion; component colour transitions are held for the swap so nothing smears. */
function swap(): void {
  root.dataset.themeSwitching = 'instant';
  announce();
  paint();
  void getComputedStyle(document.body).backgroundColor; // commit the new styles while transitions are off
  delete root.dataset.themeSwitching;
}

function toggle(control: HTMLElement): void {
  wanted = wanted === 'light' ? 'dark' : 'light';
  try {
    localStorage.setItem(THEME_KEY, wanted);
  } catch {
    /* storage blocked */
  }

  if (reveal) {
    announce();
    for (const animation of reveal.animations) animation.reverse();
  } else if (canReveal()) {
    open(control);
  } else {
    swap();
  }
}

/** Adopt a theme chosen elsewhere: another tab, or a page restored from the back/forward cache. */
function sync(): void {
  const theme = stored();
  if (theme === wanted && theme === painted()) return;
  wanted = theme;
  if (reveal) {
    announce();
    reveal.transition.skipTransition(); // its cleanup paints `wanted`
  } else {
    swap();
  }
}

/**
 * While a reveal runs, Chromium hit-tests the page as a single snapshot: pointer events land on <html>
 * instead of the control under the cursor. Route those back so a quick second click still counts.
 */
function coveredControl(event: MouseEvent): HTMLElement | undefined {
  if (!reveal || event.target !== root) return undefined;
  const scope = document.querySelector('dialog:modal') ?? document;
  return [...scope.querySelectorAll<HTMLElement>('[data-theme-toggle]')].find((button) => {
    const box = button.getBoundingClientRect();
    return event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
  });
}

export function initTheme(): void {
  if (root.dataset.themeBound !== undefined) return;
  root.dataset.themeBound = '';
  announce();
  for (const button of document.querySelectorAll<HTMLElement>('[data-theme-toggle]')) {
    button.addEventListener('click', () => toggle(button));
  }
  document.addEventListener('mousedown', (event) => {
    if (coveredControl(event)) event.preventDefault(); // keep focus where it is
  });
  document.addEventListener('click', (event) => {
    const control = coveredControl(event);
    if (control) toggle(control);
  });
  window.addEventListener('storage', (event) => {
    if (event.key === THEME_KEY || event.key === null) sync();
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) sync();
  });
}
