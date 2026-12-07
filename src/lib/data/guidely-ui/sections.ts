/**
 * Minimal splitter for the MDX body of a project entry (paragraphs + inline code only).
 * World pages place each section where the composition needs it.
 */

export interface BodySection {
  readonly title: string;
  readonly paragraphs: readonly string[];
}

export interface InlinePart {
  readonly text: string;
  readonly code: boolean;
}

export function splitSections(body: string): BodySection[] {
  const sections: { title: string; paragraphs: string[] }[] = [];
  let current: { title: string; paragraphs: string[] } | null = null;
  let buffer: string[] = [];
  const flush = (): void => {
    if (current && buffer.length > 0) current.paragraphs.push(buffer.join(' ').trim());
    buffer = [];
  };
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trim();
    const heading = /^##\s+(.+)$/.exec(line);
    if (heading) {
      flush();
      current = { title: heading[1] ?? '', paragraphs: [] };
      sections.push(current);
    } else if (line === '') {
      flush();
    } else {
      buffer.push(line);
    }
  }
  flush();
  return sections;
}

export function inlineParts(text: string): InlinePart[] {
  return text
    .split(/(`[^`]+`)/g)
    .filter((part) => part !== '')
    .map((part) => (part.startsWith('`') && part.endsWith('`') ? { text: part.slice(1, -1), code: true } : { text: part, code: false }));
}

export function sectionByTitle(sections: readonly BodySection[], title: string): BodySection | undefined {
  return sections.find((s) => s.title.toLowerCase() === title.toLowerCase());
}
