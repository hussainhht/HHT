import { describe, expect, it } from 'vitest';
import { inlineParts, sectionByTitle, splitSections } from './sections';

describe('sections helper (shared with LinearLab)', () => {
  it('splits an MDX body into sections and inline code', () => {
    const sections = splitSections('## One\n\nFirst para\nwraps.\n\nSecond `code` para.\n\n## Two\n\nOnly.');
    expect(sections.map((s) => s.title)).toEqual(['One', 'Two']);
    expect(sections[0]?.paragraphs).toEqual(['First para wraps.', 'Second `code` para.']);
    expect(sectionByTitle(sections, 'two')?.paragraphs).toEqual(['Only.']);
    expect(inlineParts('a `b` c')).toEqual([
      { text: 'a ', code: false },
      { text: 'b', code: true },
      { text: ' c', code: false },
    ]);
  });
});
