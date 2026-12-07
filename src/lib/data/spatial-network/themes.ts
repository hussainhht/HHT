import data from './planet-themes.json';

export const planetIds = ['earth', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'sun'] as const;
export type PlanetId = (typeof planetIds)[number];

const tokens = {
  accent: '--planet-accent',
  accentHover: '--planet-accent-hover',
  accentActive: '--planet-accent-active',
  accentSoft: '--planet-accent-soft',
  border: '--planet-border',
  borderStrong: '--planet-border-strong',
  glow: '--planet-glow',
  surfaceTint: '--planet-surface-tint',
  focusRing: '--planet-focus-ring',
} as const;

type ThemeKey = keyof typeof tokens;
type PlanetTheme = Record<ThemeKey, string>;
export type PlanetToken = (typeof tokens)[ThemeKey];

export interface Planet {
  id: PlanetId;
  label: string;
  theme: PlanetTheme;
  scene: {
    bodyScale: number;
    spin: number;
    ambient: number;
    directional: number;
  };
}

export function isPlanetId(value: unknown): value is PlanetId {
  return planetIds.some((id) => id === value);
}

export const planets = planetIds.map((id): Planet => {
  const planet = data.planets.find((entry) => entry.id === id);
  if (!planet) throw new Error(`Missing Spatial Network theme: ${id}`);
  return { ...planet, id };
});

export const moonOrbit = data.moonOrbit;
export const planetStorageKey = 'hht:sn-planet';
export const planetChangeEvent = 'sn:planet-change';

export function getPlanet(id: PlanetId): Planet {
  return planets[planetIds.indexOf(id)]!;
}

export function planetTokens(theme: PlanetTheme): [PlanetToken, string][] {
  return (Object.keys(tokens) as ThemeKey[]).map((key) => [tokens[key], theme[key]]);
}
