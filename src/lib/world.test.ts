import { describe, expect, it } from 'vitest';
import { themeDeclarations, worldCss } from './world';

describe('world theming', () => {
  it('maps theme keys to --w-* tokens', () => {
    expect(themeDeclarations({ bg: '#000000', accent2: '#ff0000' })).toBe('--w-bg:#000000;--w-accent-2:#ff0000;');
  });
  it('drops unsafe values', () => {
    expect(themeDeclarations({ bg: 'red;}</style><script>' })).toBe('');
  });
  it('scopes to the world slug', () => {
    expect(worldCss('grid-dominion', { fg: '#ffffff' })).toBe(':root[data-world="grid-dominion"]{--w-fg:#ffffff;}');
    expect(worldCss('x', {})).toBe('');
  });
});
