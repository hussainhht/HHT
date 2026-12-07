import { describe, expect, it } from 'vitest';
import { getPlanet, isPlanetId, planetIds, planetTokens, planets } from './themes';

describe('Spatial Network planet themes', () => {
  it('preserves the eight ordered themes and validates stored IDs', () => {
    expect(planets.map(({ id }) => id)).toEqual(planetIds);
    expect(getPlanet('earth').theme.accent).toBe('#69aef0');
    expect(getPlanet('mars').theme.accent).toBe('#d8794e');
    expect(isPlanetId('pluto')).toBe(false);
    expect(isPlanetId(null)).toBe(false);
  });

  it('maps all nine app tokens for every planet', () => {
    for (const planet of planets) {
      const css = Object.fromEntries(planetTokens(planet.theme));
      expect(css).toEqual({
        '--planet-accent': planet.theme.accent,
        '--planet-accent-hover': planet.theme.accentHover,
        '--planet-accent-active': planet.theme.accentActive,
        '--planet-accent-soft': planet.theme.accentSoft,
        '--planet-border': planet.theme.border,
        '--planet-border-strong': planet.theme.borderStrong,
        '--planet-glow': planet.theme.glow,
        '--planet-surface-tint': planet.theme.surfaceTint,
        '--planet-focus-ring': planet.theme.focusRing,
      });
    }
  });
});
