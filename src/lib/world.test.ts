import { describe, expect, it } from 'vitest';
import { teamLabel, themeDeclarations, worldCss } from './world';

describe('world theming', () => {
  it('maps theme keys to --w-* tokens', () => {
    expect(themeDeclarations({ bg: '#000000', accent2: '#ff0000' })).toBe('--w-bg:#000000;--w-accent-2:#ff0000;');
  });
  it('drops unsafe values', () => {
    expect(themeDeclarations({ bg: 'red;}</style><script>' })).toBe('');
  });
  it('scopes to the world slug', () => {
    expect(worldCss('grid-dominion', { fg: '#ffffff' })).toBe('[data-world="grid-dominion"]{--w-fg:#ffffff;}');
    expect(worldCss('x', {})).toBe('');
  });
});

describe('teamLabel', () => {
  it('states verified teams plainly and marks unverified ones', () => {
    expect(teamLabel({ kind: 'solo', status: 'verified' })).toBe('Solo');
    expect(teamLabel({ kind: 'team', size: 4, status: 'verified' })).toBe('Team of 4');
    expect(teamLabel({ kind: 'solo', status: 'unverified' })).toBe('Solo (unverified)');
  });
});
