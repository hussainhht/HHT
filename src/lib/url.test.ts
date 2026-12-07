import { describe, expect, it } from 'vitest';
import { absoluteUrl, isActive, isExternal, normalizeBase, normalizePath, stripBase, withBase } from './url';

describe('normalizeBase', () => {
  it.each([
    ['/', ''],
    ['', ''],
    ['/HHT', '/HHT'],
    ['/HHT/', '/HHT'],
    ['HHT', '/HHT'],
    ['//HHT//', '/HHT'],
  ])('%s → %s', (input, out) => expect(normalizeBase(input)).toBe(out));
});

describe('withBase', () => {
  it('root base leaves paths alone', () => {
    expect(withBase('/', '/')).toBe('/');
    expect(withBase('/work/', '/')).toBe('/work/');
    expect(withBase('work/', '/')).toBe('/work/');
    expect(withBase('', '/')).toBe('/');
  });

  it('prefixes subpath base, preserving trailing slash, query and hash', () => {
    expect(withBase('/', '/HHT')).toBe('/HHT/');
    expect(withBase('/', '/HHT/')).toBe('/HHT/');
    expect(withBase('/work/', '/HHT')).toBe('/HHT/work/');
    expect(withBase('/favicon.svg', '/HHT/')).toBe('/HHT/favicon.svg');
    expect(withBase('/work/?tech=go#list', '/HHT')).toBe('/HHT/work/?tech=go#list');
    expect(withBase('work', '/HHT')).toBe('/HHT/work');
  });

  it('collapses duplicate slashes', () => {
    expect(withBase('/work//x/', '/HHT/')).toBe('/HHT/work/x/');
  });

  it('is idempotent', () => {
    const once = withBase('/work/', '/HHT');
    expect(withBase(once, '/HHT')).toBe(once);
    expect(withBase('/HHT', '/HHT')).toBe('/HHT');
  });

  it('does not treat a lookalike prefix as the base', () => {
    expect(withBase('/HHTX/a', '/HHT')).toBe('/HHT/HHTX/a');
  });

  it('passes external and special URLs through', () => {
    for (const href of ['https://github.com/hussainhht', 'mailto:h.anwdry@gmail.com', '#main', '//cdn.example.com/x.js']) {
      expect(withBase(href, '/HHT')).toBe(href);
      expect(isExternal(href)).toBe(true);
    }
  });
});

describe('stripBase', () => {
  it('removes the base', () => {
    expect(stripBase('/HHT/work/', '/HHT')).toBe('/work/');
    expect(stripBase('/HHT', '/HHT')).toBe('/');
    expect(stripBase('/HHT/', '/HHT/')).toBe('/');
    expect(stripBase('/work/', '/')).toBe('/work/');
    expect(stripBase('/HHTX/', '/HHT')).toBe('/HHTX/');
  });
});

describe('normalizePath', () => {
  it('normalises', () => {
    expect(normalizePath('/work')).toBe('/work/');
    expect(normalizePath('/Work/?a=1#b')).toBe('/work/');
    expect(normalizePath('/work/index.html')).toBe('/work/');
    expect(normalizePath('about')).toBe('/about/');
  });
});

describe('isActive', () => {
  it('home only matches exactly', () => {
    expect(isActive('/', '/', '/')).toBe(true);
    expect(isActive('/work/', '/', '/')).toBe(false);
    expect(isActive('/HHT/', '/HHT/', '/HHT')).toBe(true);
    expect(isActive('/HHT', '/HHT/', '/HHT')).toBe(true);
    expect(isActive('/HHT/about/', '/HHT/', '/HHT')).toBe(false);
  });

  it('sections match themselves and descendants', () => {
    expect(isActive('/work/', '/work/', '/')).toBe(true);
    expect(isActive('/work', '/work/', '/')).toBe(true);
    expect(isActive('/work/grid-dominion/', '/work/', '/')).toBe(true);
    expect(isActive('/HHT/work/spatial-network/', '/HHT/work/', '/HHT')).toBe(true);
    expect(isActive('/workshop/', '/work/', '/')).toBe(false);
    expect(isActive('/about/', '/work/', '/')).toBe(false);
  });

  it('external links are never active', () => {
    expect(isActive('/', 'https://github.com/hussainhht', '/')).toBe(false);
  });
});

describe('absoluteUrl', () => {
  it('builds canonical URLs', () => {
    expect(absoluteUrl('/work/', 'https://hussainhht.github.io', '/HHT')).toBe('https://hussainhht.github.io/HHT/work/');
    expect(absoluteUrl('/', 'https://example.com', '/')).toBe('https://example.com/');
  });
});
