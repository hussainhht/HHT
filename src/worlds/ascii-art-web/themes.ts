/**
 * Text-only stand-ins for the original theme skins.
 *
 * The Go app shipped four templates: Mario, Terminal, Normal and Dark. The Mario skin depended on
 * third-party sprites, audio and a Nintendo-derived font, so this page does not reproduce it.
 * The remaining three are reduced to the output surface; the surrounding page stays Crimson Architect.
 */
export interface Skin {
  readonly id: string;
  readonly label: string;
  readonly note: string;
}

export const SKINS = [
  { id: 'terminal', label: 'Terminal', note: 'Green on black' },
  { id: 'normal', label: 'Normal', note: 'Ink on paper' },
  { id: 'dark', label: 'Dark', note: 'Violet on graphite' },
] as const satisfies readonly Skin[];

export type SkinId = (typeof SKINS)[number]['id'];

export const DEFAULT_SKIN: SkinId = 'terminal';

export function isSkin(value: string): value is SkinId {
  return SKINS.some((skin) => skin.id === value);
}

export function skinLabel(value: SkinId): string {
  return SKINS.find((skin) => skin.id === value)?.label ?? 'Terminal';
}

export function skinNote(value: SkinId): string {
  return SKINS.find((skin) => skin.id === value)?.note ?? 'Green on black';
}
