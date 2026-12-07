/**
 * Interactive controller for The Other Me Signal Laboratory Time Seam.
 * Drives pointer drag, keyboard slider navigation, DSEG7 readouts, and live
 * world accent/token blending via `computeSeamBlend`.
 */
import { OM_DEFAULT_SEAM_PERCENT, clampPercent, computeSeamBlend } from '@/lib/data/the-other-me/seam';

export function mountTimeSeam(root: HTMLElement): () => void {
  const stage = root.querySelector<HTMLElement>('[data-om-stage]');
  const handle = root.querySelector<HTMLElement>('[data-om-handle]');
  const pastPctEl = root.querySelector<HTMLElement>('[data-om-past-pct]');
  const futurePctEl = root.querySelector<HTMLElement>('[data-om-future-pct]');
  const liveEl = root.querySelector<HTMLElement>('[data-om-live]');
  const presetBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-om-preset]'));
  const blendChips = {
    accent: root.querySelector<HTMLElement>('[data-om-blend="accent"]'),
    signal: root.querySelector<HTMLElement>('[data-om-blend="signal"]'),
    surface: root.querySelector<HTMLElement>('[data-om-blend="surface"]'),
    bg: root.querySelector<HTMLElement>('[data-om-blend="bg"]'),
  };
  const blendDots = {
    accent: root.querySelector<HTMLElement>('[data-om-dot="accent"]'),
    signal: root.querySelector<HTMLElement>('[data-om-dot="signal"]'),
    surface: root.querySelector<HTMLElement>('[data-om-dot="surface"]'),
    bg: root.querySelector<HTMLElement>('[data-om-dot="bg"]'),
  };

  if (!stage || !handle) return () => {};

  const worldHost = document.documentElement;
  let currentPercent = OM_DEFAULT_SEAM_PERCENT;
  let dragging = false;

  const apply = (nextPercent: number, announce = true): void => {
    const pct = clampPercent(nextPercent);
    currentPercent = pct;
    const blend = computeSeamBlend(pct);

    stage.style.setProperty('--om-seam', `${blend.pastPercent}%`);
    handle.setAttribute('aria-valuenow', String(blend.pastPercent));
    handle.setAttribute('aria-valuetext', blend.ariaValueText);

    if (pastPctEl) pastPctEl.textContent = `${blend.pastPercent}%`;
    if (futurePctEl) futurePctEl.textContent = `${blend.futurePercent}%`;

    // Blend the world tokens smoothly with the seam position
    worldHost.style.setProperty('--om-blend-bg', blend.colors.bg);
    worldHost.style.setProperty('--om-blend-surface', blend.colors.surface);
    worldHost.style.setProperty('--om-blend-fg', blend.colors.fg);
    worldHost.style.setProperty('--om-blend-muted', blend.colors.muted);
    worldHost.style.setProperty('--om-blend-accent', blend.colors.accent);
    worldHost.style.setProperty('--om-blend-signal', blend.colors.signal);
    worldHost.style.setProperty('--om-blend-frame', blend.colors.frame);
    worldHost.style.setProperty('--om-blend-top', blend.colors.top);
    worldHost.style.setProperty('--om-blend-body', blend.colors.body);

    const swatchMap = [
      ['accent', blend.colors.accent],
      ['signal', blend.colors.signal],
      ['surface', blend.colors.surface],
      ['bg', blend.colors.bg],
    ] as const;

    for (const [key, hex] of swatchMap) {
      const valEl = blendChips[key];
      const dotEl = blendDots[key];
      if (valEl) valEl.textContent = hex;
      if (dotEl) dotEl.style.backgroundColor = hex;
    }

    for (const btn of presetBtns) {
      const target = Number(btn.dataset.omPreset);
      btn.setAttribute('aria-pressed', String(target === blend.pastPercent));
    }

    if (announce && liveEl) {
      liveEl.textContent = `${blend.ariaValueText}. Accent ${blend.colors.accent}.`;
    }
  };

  const percentFromClientX = (clientX: number): number => {
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0) return currentPercent;
    const raw = ((clientX - rect.left) / rect.width) * 100;
    return clampPercent(raw);
  };

  const onPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    dragging = true;
    stage.setPointerCapture(e.pointerId);
    handle.focus({ preventScroll: true });
    apply(percentFromClientX(e.clientX));
  };

  const onPointerMove = (e: PointerEvent): void => {
    if (!dragging) return;
    apply(percentFromClientX(e.clientX));
  };

  const onPointerUp = (e: PointerEvent): void => {
    if (!dragging) return;
    dragging = false;
    if (stage.hasPointerCapture(e.pointerId)) {
      stage.releasePointerCapture(e.pointerId);
    }
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    const step = e.shiftKey ? 1 : 5;
    let next: number | null = null;
    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowUp':
        next = currentPercent + step;
        break;
      case 'ArrowLeft':
      case 'ArrowDown':
        next = currentPercent - step;
        break;
      case 'PageUp':
        next = currentPercent + 15;
        break;
      case 'PageDown':
        next = currentPercent - 15;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = 100;
        break;
      default:
        return;
    }
    e.preventDefault();
    apply(next);
  };

  const onPresetClick = (e: Event): void => {
    const target = e.currentTarget as HTMLButtonElement | null;
    if (!target) return;
    const val = Number(target.dataset.omPreset);
    if (Number.isFinite(val)) apply(val);
  };

  const frame = root.closest<HTMLElement>('[data-demo-frame]');
  const onReset = (): void => apply(OM_DEFAULT_SEAM_PERCENT);

  stage.addEventListener('pointerdown', onPointerDown);
  stage.addEventListener('pointermove', onPointerMove);
  stage.addEventListener('pointerup', onPointerUp);
  stage.addEventListener('pointercancel', onPointerUp);
  handle.addEventListener('keydown', onKeyDown);
  presetBtns.forEach((btn) => btn.addEventListener('click', onPresetClick));
  frame?.addEventListener('demo:reset', onReset);

  apply(OM_DEFAULT_SEAM_PERCENT, false);

  return () => {
    stage.removeEventListener('pointerdown', onPointerDown);
    stage.removeEventListener('pointermove', onPointerMove);
    stage.removeEventListener('pointerup', onPointerUp);
    stage.removeEventListener('pointercancel', onPointerUp);
    handle.removeEventListener('keydown', onKeyDown);
    presetBtns.forEach((btn) => btn.removeEventListener('click', onPresetClick));
    frame?.removeEventListener('demo:reset', onReset);
    for (const prop of [
      '--om-blend-bg',
      '--om-blend-surface',
      '--om-blend-fg',
      '--om-blend-muted',
      '--om-blend-accent',
      '--om-blend-signal',
      '--om-blend-frame',
      '--om-blend-top',
      '--om-blend-body',
    ]) {
      worldHost.style.removeProperty(prop);
    }
  };
}
