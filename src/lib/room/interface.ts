import { fields, postKeys, preferenceKeys, presetSettings, type Settings, type Tier } from './settings';

export function roomElement<T extends Element = HTMLElement>(root: ParentNode, part: string): T {
  const element = root.querySelector<T>(`[data-room-${part}]`);
  if (!element) throw new Error('The room interface could not start. The classic portfolio is available.');
  return element;
}

export class SettingsForm {
  readonly dialog: HTMLDialogElement;
  private readonly form: HTMLFormElement;
  private readonly status: HTMLElement;

  constructor(
    root: HTMLElement,
    signal: AbortSignal,
    current: () => Settings,
    tier: () => Tier,
    apply: (settings: Settings, detect?: boolean) => Promise<void>,
  ) {
    this.dialog = roomElement(root, 'settings');
    this.form = roomElement(root, 'settings-form');
    this.status = roomElement(root, 'settings-status');
    const listen = { signal };
    roomElement(root, 'open-settings').addEventListener('click', () => {
      this.write(current());
      this.dialog.showModal();
    }, listen);
    roomElement(root, 'close-settings').addEventListener('click', () => this.dialog.close(), listen);
    this.form.addEventListener('change', (event) => {
      const select = event.target;
      if (!(select instanceof HTMLSelectElement)) return;
      this.status.textContent = '';
      if (select.name === 'preset') {
        this.write(presetSettings(this.read().preset, tier(), this.read()));
        return;
      }
      if (this.select('preset').value === 'auto' && !preferenceKeys.includes(select.name)) {
        this.select('preset').value = tier();
      }
      if (postKeys.includes(select.name) && !['off', '0'].includes(select.value) && this.select('post').value === 'off') {
        this.select('post').value = 'low';
        this.status.textContent = 'Post-processing set to Low so this effect can run.';
      }
    }, listen);
    const run = async (settings: Settings, detect = false) => {
      const buttons = [...this.form.querySelectorAll<HTMLButtonElement>('button')];
      if (buttons[0]?.disabled) return;
      for (const button of buttons) button.disabled = true;
      this.status.textContent = 'Applying graphics settings…';
      try {
        await apply(settings, detect);
        if (signal.aborted) return;
        this.write(current());
        const texture = Number(root.dataset.roomTex);
        this.status.textContent = texture > 0
          ? `Graphics settings applied. Largest loaded lightmap is ${texture} px.`
          : 'Graphics settings applied.';
      } catch {
        if (!signal.aborted) this.status.textContent = 'That configuration could not load. The previous view is still available.';
      } finally {
        for (const button of buttons) button.disabled = false;
      }
    };
    this.form.addEventListener('submit', (event) => {
      event.preventDefault();
      void run(this.read());
    }, listen);
    roomElement(root, 'reset-settings').addEventListener('click', () => void run(presetSettings('auto', tier()), true), listen);
    roomElement(root, 'detect').addEventListener('click', () => void run(presetSettings('auto', tier(), current()), true), listen);
  }

  private select(name: string): HTMLSelectElement {
    return this.form.elements.namedItem(name) as HTMLSelectElement;
  }

  private read(): Settings {
    return Object.fromEntries(fields.map(([key, , choices]) =>
      [key, choices.find((choice) => String(choice) === this.select(key).value)])) as Settings;
  }

  private write(settings: Settings): void {
    for (const [key] of fields) this.select(key).value = String(settings[key]);
  }
}
