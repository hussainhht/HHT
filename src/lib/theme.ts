/**
 * Shared theme controller: one state for every [data-theme-toggle] on the page.
 * <html data-theme> is set before first paint by the inline script in BaseLayout; this module owns
 * every later change, its persistence and the reveal.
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

/** Swap with no motion; component colour transitions are held for the swap so nothing smears. */
function swap(): void {
  root.dataset.themeSwitching = 'instant';
  announce();
  paint();
  void getComputedStyle(document.body).backgroundColor; // commit the new styles while transitions are off
  delete root.dataset.themeSwitching;
}

function toggle(): void {
  wanted = wanted === 'light' ? 'dark' : 'light';
  try {
    localStorage.setItem(THEME_KEY, wanted);
  } catch {
    /* storage blocked */
  }
  swap();
}

/** Adopt a theme chosen elsewhere: another tab, or a page restored from the back/forward cache. */
function sync(): void {
  const theme = stored();
  if (theme === wanted && theme === painted()) return;
  wanted = theme;
  swap();
}

export function initTheme(): void {
  if (root.dataset.themeBound !== undefined) return;
  root.dataset.themeBound = '';
  announce();
  for (const button of document.querySelectorAll<HTMLElement>('[data-theme-toggle]')) {
    button.addEventListener('click', toggle);
  }
  window.addEventListener('storage', (event) => {
    if (event.key === THEME_KEY || event.key === null) sync();
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) sync();
  });
}
