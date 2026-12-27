import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { clock, EDITS, LINKS, REEL, REPO } from './data';
import { lineAt, passage } from './page';

describe('PureCut page', () => {
  it('ships the reel in both formats', () => {
    for (const end of ['.mp4', '.av1.mp4']) expect(existsSync(`public${REEL.file}${end}`)).toBe(true);
  });

  it('lists every edit of the finished copy inside the reel, and not the one that was rejected', () => {
    expect(EDITS.map((e) => e.kind)).toEqual(['profanity', 'intimacy', 'profanity', 'profanity']);
    for (const e of EDITS) {
      expect(e.start).toBeLessThan(e.end);
      expect(e.end).toBeLessThan(REEL.duration);
    }
    expect(REEL.edits.filter((e) => e.status === 'rejected').map((e) => e.category)).toEqual(['gore']);
    expect(REEL.was).toHaveLength(420);
  });

  it('never prints a swear word', () => {
    const words = REEL.lines.map(([, , text]) => text).join(' ');
    expect(words).toContain('***');
    expect(words).not.toMatch(/\b(jerk|dick|shit|fuck)/i);
  });

  it('shows the subtitle of the moment and plays an edit with some room around it', () => {
    expect(lineAt(5.5)).toContain('***');
    expect(lineAt(50)).toBe('');
    expect(passage(46.7, 57.8, 182.6)).toEqual([45.1, 59.199999999999996]);
    expect(passage(0.5, 182, 182.6)).toEqual([0, 182.6]);
    expect(clock(122.9)).toBe('2:02');
  });

  it('links only to the public repository', () => {
    for (const { href } of LINKS) expect(href.startsWith(REPO)).toBe(true);
  });
});
