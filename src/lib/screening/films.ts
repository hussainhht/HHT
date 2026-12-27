/**
 * The six featured films on /work/. Every one is footage of the real project; `say` tells how it was made.
 * Sources and the way they were shot are described in .project-memory/HANDOFFS/WORK-SCREENING.md.
 */
import type { ImageMetadata } from 'astro';
import type { Shape } from './footage';

export interface Film {
  /** What the film shows, for people who cannot see it. */
  alt: string;
  /** Printed beside the picture. */
  say: string;
  /** Ground around the picture, by night and by day: the film's own darkness, and its paper. */
  night: string;
  day: string;
  /** Vertical point (0–1) of the tall film that stays in view while its opening is a low band (phones). */
  level: number;
  /** Seconds the narrow, wide and tall films start from. The narrow and tall stills are those same frames. */
  from: readonly [slit: number, wide: number, tall: number];
  /** Where the tall film turns back to its start while it is one band among six. */
  until: number;
}

export const FILMS: Record<string, Film> = {
  'spatial-network': {
    alt: 'Spatial Network settings: choosing Mars, Jupiter and the Sun changes the planet behind the page and the colours of the interface, then the home feed scrolls past Earth',
    say: 'Filmed in the live demo. The people and posts are fictional.',
    night: '#060a17',
    day: '#e8eef8',
    level: 0.11,
    from: [2, 0, 2.2],
    until: 6.1,
  },
  'devil-patrick': {
    alt: 'Devil Patrick running past a sea-urchin house, a striped lighthouse and a shell house on an underwater street, then charging at the camera in devil mode',
    say: 'Filmed inside the game with a free camera and the interface hidden.',
    night: '#071a25',
    day: '#e3f2f9',
    level: 0.56,
    from: [1, 0, 1.6],
    until: 13.5,
  },
  'grid-dominion': {
    alt: 'A board of 48 by 27 cells filling up with blue and pink territory as two bots place pieces in turn',
    say: 'A simulated match in the browser port. My bot plays blue.',
    night: '#0c111b',
    day: '#e8edf6',
    level: 0.36,
    from: [4, 2.4, 7.4],
    until: 99,
  },
  guidely: {
    alt: 'Guidely answering a typed question about a recovery point, then opening the source document with the quoted sentence highlighted',
    say: 'Filmed in the demo. Answers are recorded and search is simulated.',
    night: '#0c080a',
    day: '#f7eeee',
    level: 0.42,
    from: [4.8, 0, 6.3],
    until: 9,
  },
  procurely: {
    alt: 'Procurely answering which fiscal quarter had the highest spending with bars for the top three, then opening the validated plan and database results behind it',
    say: 'Scripted demo. The figures are the project’s recorded results.',
    night: '#0f1722',
    day: '#f0f4f4',
    level: 0.57,
    from: [1.3, 0, 3.4],
    until: 4.8,
  },
  purecut: {
    alt: 'PureCut Review Studio playing The Kiss (1896) twice, untouched and hidden behind grey squares, then a finding of graphic violence being marked as a false positive before a robot from Tears of Steel plays the same in both pictures',
    say: 'Filmed in its Review Studio, on a reel it had just filtered. Films: The Kiss (1896) and Tears of Steel, © Blender Foundation, CC BY 3.0.',
    night: '#0a0a0c',
    day: '#f3f1f1',
    level: 0.42,
    from: [1.7, 0, 0],
    until: 4,
  },
  'bombing-bad': {
    alt: 'A desert Bomberman arena seen from above: bombs explode in crosses of flame among wooden crates and red rocks while four characters run between them',
    say: 'A real match in the browser version, played by its own bots. Name tags are hidden.',
    night: '#190d09',
    day: '#f9eedd',
    level: 0.78,
    from: [0.6, 5.4, 5.4],
    until: 11.6,
  },
};

const stills = import.meta.glob<{ default: ImageMetadata }>('../../assets/films/*.jpg', { eager: true });

export function still(id: string, shape: Shape): ImageMetadata {
  const file = stills[`../../assets/films/${id}-${shape}.jpg`];
  if (!file) throw new Error(`No ${shape} still for ${id}`);
  return file.default;
}
