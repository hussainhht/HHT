/**
 * One frame beside a list. It shows the picture of the entry a pointer or the keyboard is on, and otherwise of the
 * entry closest to the reading line, so scrolling alone turns the pictures too. An entry without a picture lights
 * up only when it is pointed at, so scrolling never leaves the frame empty.
 */
const BESIDE = matchMedia('(min-width: 1000px)');

export function createShelf(root: HTMLElement): () => void {
  const frame = root.querySelector<HTMLElement>('[data-frame]')!;
  const entries = Array.from(root.querySelectorAll<HTMLElement>('[data-entry]'));
  const shots = new Map(Array.from(root.querySelectorAll<HTMLElement>('[data-shot]'), (el) => [el.dataset.shot!, el]));
  let current: HTMLElement | undefined;
  let held: HTMLElement | undefined;
  let layer = 1;
  let queued = false;
  let near = false;

  function show(entry: HTMLElement | undefined): void {
    if (entry === current) return;
    const down = !current || !entry || entries.indexOf(entry) > entries.indexOf(current);
    current?.classList.remove('is-lit');
    current = entry;
    entry?.classList.add('is-lit');
    const shot = entry && shots.get(entry.dataset.entry!);
    if (!shot) {
      // Nothing to show for this one: the frame closes instead of keeping a neighbour's picture.
      for (const other of shots.values()) other.classList.remove('is-lit');
      return;
    }
    for (const img of shot.querySelectorAll('img')) img.loading = 'eager';
    frame.style.setProperty('--from', down ? '1' : '-1');
    shot.style.zIndex = String(++layer);
    for (const other of shots.values()) other.classList.toggle('is-lit', other === shot);
  }

  const pictured = () => entries.filter((entry) => !entry.hidden && shots.has(entry.dataset.entry!));

  function read(): void {
    queued = false;
    if (!BESIDE.matches || root.hidden) return;
    if (held) return show(held);
    const line = innerHeight * 0.42;
    let best: HTMLElement | undefined;
    let least = Infinity;
    for (const entry of pictured()) {
      const { top, bottom } = entry.getBoundingClientRect();
      const away = Math.max(top - line, line - bottom, 0);
      if (away < least) [least, best] = [away, entry];
    }
    show(best);
  }
  const later = () => {
    if (queued || !near) return;
    queued = true;
    requestAnimationFrame(read);
  };

  for (const entry of entries) {
    entry.addEventListener('focusin', () => { held = entry; later(); });
    entry.addEventListener('focusout', () => { held = undefined; later(); });
  }
  // Only a hand moving the pointer counts, not the list moving under a resting one.
  let hand = '';
  root.addEventListener('pointermove', (event) => {
    const now = `${event.screenX},${event.screenY}`;
    if (event.pointerType !== 'mouse' || now === hand) return;
    hand = now;
    const over = (event.target as Element).closest<HTMLElement>('[data-entry]');
    if (!over || over === held) return;
    held = over;
    later();
  });
  root.addEventListener('pointerleave', () => { held = undefined; later(); });
  addEventListener('scroll', () => {
    if (held && !held.contains(document.activeElement)) held = undefined;
    later();
  }, { passive: true });
  addEventListener('resize', later);
  // Measured only while it is around, so it costs the films above nothing.
  new IntersectionObserver(([entry]) => { near = entry!.isIntersecting; later(); }, { rootMargin: '25% 0px' }).observe(root);

  return () => {
    root.classList.toggle('is-bare', pictured().length === 0);
    held = undefined;
    later();
  };
}
