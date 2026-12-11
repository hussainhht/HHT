/**
 * Browser-local wiring for the banner lab.
 * All generated text is assigned with textContent; no HTML is parsed from the input.
 */
import {
  BANNERS,
  DEFAULT_BANNER,
  DEFAULT_TEXT,
  isBanner,
  renderBanner,
  type BannerId,
} from './banner';
import { DEFAULT_SKIN, isSkin, skinLabel, skinNote, type SkinId } from './themes';

const bannerLabel = (id: BannerId) => BANNERS.find((banner) => banner.id === id)?.label ?? 'Standard';

function timestamp(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

export function setupBannerLab(root: HTMLElement): () => void {
  const controls = root.querySelector<HTMLElement>('[data-aw-controls]');
  const input = root.querySelector<HTMLTextAreaElement>('[data-aw-input]');
  const theme = root.querySelector<HTMLSelectElement>('[data-aw-theme]');
  const output = root.querySelector<HTMLElement>('[data-aw-output]');
  const error = root.querySelector<HTMLElement>('[data-aw-error]');
  const download = root.querySelector<HTMLButtonElement>('[data-aw-download]');
  const resetButton = root.querySelector<HTMLButtonElement>('[data-aw-reset]');
  const caption = root.querySelector<HTMLElement>('[data-aw-caption]');
  const meta = root.querySelector<HTMLElement>('[data-aw-meta]');
  const skinNoteEl = root.querySelector<HTMLElement>('[data-aw-skin-note]');
  if (
    !controls ||
    !input ||
    !theme ||
    !output ||
    !error ||
    !download ||
    !resetButton ||
    !caption ||
    !meta ||
    !skinNoteEl
  ) {
    return () => {};
  }

  const radios = Array.from(root.querySelectorAll<HTMLInputElement>('input[data-aw-banner]'));
  let objectUrl: string | null = null;
  let revokeTimer: number | undefined;

  const selectedBanner = (): BannerId => {
    const value = radios.find((radio) => radio.checked)?.value ?? DEFAULT_BANNER;
    return isBanner(value) ? value : DEFAULT_BANNER;
  };

  const selectedSkin = (): SkinId => (isSkin(theme.value) ? theme.value : DEFAULT_SKIN);

  const clearObjectUrl = () => {
    if (!objectUrl) return;
    URL.revokeObjectURL(objectUrl);
    objectUrl = null;
  };

  const applySkin = () => {
    const skin = selectedSkin();
    output.dataset.skin = skin;
    caption.textContent = `${bannerLabel(selectedBanner())} · ${skinLabel(skin)}`;
    skinNoteEl.textContent = skinNote(skin);
  };

  const update = () => {
    const banner = selectedBanner();
    applySkin();

    try {
      const art = renderBanner(input.value, banner);
      output.textContent = art;
      input.removeAttribute('aria-invalid');
      error.textContent = '';
      download.disabled = art.length === 0;

      const lines = art ? art.replace(/\n$/, '').split('\n') : [];
      const columns = lines.reduce((widest, line) => Math.max(widest, line.length), 0);
      meta.textContent = art ? `${lines.length} rows · ${columns} columns · ${bannerLabel(banner)}` : 'No output';
    } catch (problem) {
      if (!(problem instanceof RangeError)) throw problem;
      output.textContent = '';
      input.setAttribute('aria-invalid', 'true');
      error.textContent = problem.message;
      download.disabled = true;
      meta.textContent = 'No output';
    }
  };

  const reset = () => {
    input.value = DEFAULT_TEXT;
    radios.forEach((radio) => {
      radio.checked = radio.value === DEFAULT_BANNER;
    });
    theme.value = DEFAULT_SKIN;
    update();
    input.focus();
  };

  const onInput = () => update();
  const onTheme = () => update();
  const onBanner = () => update();
  const onDownload = () => {
    if (!output.textContent) return;
    clearObjectUrl();
    const filename = `ascii-art-${timestamp()}.txt`;
    objectUrl = URL.createObjectURL(new Blob([output.textContent], { type: 'text/plain;charset=us-ascii' }));
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    link.click();
    window.clearTimeout(revokeTimer);
    revokeTimer = window.setTimeout(clearObjectUrl, 1000);
  };
  const onReset = () => reset();

  input.addEventListener('input', onInput);
  theme.addEventListener('change', onTheme);
  radios.forEach((radio) => radio.addEventListener('change', onBanner));
  download.addEventListener('click', onDownload);
  resetButton.addEventListener('click', onReset);

  update();
  controls.hidden = false;
  download.hidden = false;

  return () => {
    input.removeEventListener('input', onInput);
    theme.removeEventListener('change', onTheme);
    radios.forEach((radio) => radio.removeEventListener('change', onBanner));
    download.removeEventListener('click', onDownload);
    resetButton.removeEventListener('click', onReset);
    window.clearTimeout(revokeTimer);
    clearObjectUrl();
  };
}
