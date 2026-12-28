import { onScenes } from '@/lib/scenes';
import { mountLazyScene } from '@/lib/three';
import { getPlanet, isPlanetId, planetChangeEvent, planetStorageKey, planetTokens, type PlanetId } from '@/lib/data/spatial-network/themes';

const visuals: Record<PlanetId, string> = {
  earth: 'Blue oceans, cloud systems, and a small Moon.',
  mercury: 'A grey, rocky surface with sharp relief.',
  venus: 'Gold clouds in a hazy atmosphere.',
  mars: 'Rust-red terrain crossed by mineral bands.',
  jupiter: 'Wide amber bands with fine cloud streaks.',
  saturn: 'Pale cloud bands encircled by a dust ring.',
  uranus: 'A blue-green atmosphere with soft bands.',
  sun: 'An emissive surface with moving plasma.',
};

export function activatePlanets(root: HTMLElement) {
  const scene = document.querySelector<HTMLElement>('#sn-planet-scene');
  if (!scene) return;
  const pickers = Array.from(document.querySelectorAll<HTMLFieldSetElement>('[data-sn-picker]'));
  const options = pickers.flatMap((picker) => Array.from(picker.querySelectorAll<HTMLInputElement>('input[type="radio"]')));
  const labels = document.querySelectorAll<HTMLElement>('[data-sn-planet-label]');
  const visual = document.querySelector('[data-sn-planet-description]');
  const accentValue = document.querySelector('[data-sn-accent-value]');

  function apply(id: PlanetId) {
    const planet = getPlanet(id);
    root.dataset.snPlanet = id;
    for (const [token, value] of planetTokens(planet.theme)) root.style.setProperty(token, value);
    for (const option of options) option.checked = option.value === id;
    for (const label of labels) label.textContent = planet.label;
    if (visual) visual.textContent = visuals[id];
    if (accentValue) accentValue.textContent = planet.theme.accent.toUpperCase();
    root.dispatchEvent(new Event(planetChangeEvent));
  }

  let stored: string | null = null;
  try {
    stored = localStorage.getItem(planetStorageKey);
  } catch {
    // In-memory selection still works when browser storage is unavailable.
  }
  apply(isPlanetId(stored) ? stored : 'earth');
  for (const picker of pickers) {
    picker.disabled = false;
    picker.addEventListener('change', ({ target }) => {
      if (!(target instanceof HTMLInputElement) || !target.checked || !isPlanetId(target.value)) return;
      apply(target.value);
      try {
        localStorage.setItem(planetStorageKey, target.value);
      } catch {
        // Storage is optional.
      }
    });
  }

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mount = () => mountLazyScene(scene, () => import('./planet-scene'));
  let teardown = mount();
  const remount = () => {
    teardown();
    teardown = mount();
  };
  motion.addEventListener('change', remount);
  onScenes(remount);
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) teardown = mount();
  });
}
