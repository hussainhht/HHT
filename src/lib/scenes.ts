/**
 * The 3D switch: one choice for the whole site, kept in this browser.
 * <html data-scenes> is set before first paint by the inline script in BaseLayout:
 *   on    3D runs where a page has it
 *   off   the visitor chose pictures, or a scene failed here; nothing of it is downloaded
 *   none  there is nothing to choose: no WebGL 2, reduced motion, Save-Data, or framed in the room. The switch is hidden
 * Pages with a scene listen with onScenes() and swap in place.
 */
export type Scenes = 'on' | 'off' | 'none';

export const SCENES_KEY = 'hht-3d';
const CHANGED = 'hht:scenes';
const root = document.documentElement;

export const scenes = (): Scenes => (root.dataset.scenes as Scenes | undefined) ?? 'on';

/** Change what is shown now. Only the switch itself also saves it, so a scene that fails once is tried again next time. */
export function setScenes(next: Scenes): void {
  if (scenes() === next) return;
  root.dataset.scenes = next;
  announce();
  root.dispatchEvent(new Event(CHANGED));
}

export function onScenes(change: (now: Scenes) => void): void {
  root.addEventListener(CHANGED, () => change(scenes()));
}

function announce(): void {
  for (const button of document.querySelectorAll('[data-scenes-toggle]')) button.setAttribute('aria-checked', String(scenes() === 'on'));
}

function stored(): 'on' | 'off' | undefined {
  try {
    return localStorage.getItem(SCENES_KEY) === 'off' ? 'off' : 'on';
  } catch {
    return undefined; // storage blocked: the choice lasts for this page only
  }
}

export function initScenes(): void {
  if (root.dataset.scenesBound !== undefined) return;
  root.dataset.scenesBound = '';
  announce();
  let saved = stored();
  for (const button of document.querySelectorAll('[data-scenes-toggle]')) {
    button.addEventListener('click', () => {
      const next = scenes() === 'on' ? 'off' : 'on';
      try {
        if (next === 'off') localStorage.setItem(SCENES_KEY, 'off');
        else localStorage.removeItem(SCENES_KEY);
      } catch {
        /* storage blocked */
      }
      saved = stored();
      setScenes(next);
    });
  }
  /** Adopt a choice made in another tab, or on a later page before coming back with the back button. */
  const sync = (): void => {
    const now = stored();
    if (now === saved) return;
    saved = now;
    if (now && scenes() !== 'none') setScenes(now);
  };
  addEventListener('storage', (event) => {
    if (event.key === SCENES_KEY || event.key === null) sync();
  });
  addEventListener('pageshow', (event) => {
    if (event.persisted) sync();
  });
}
