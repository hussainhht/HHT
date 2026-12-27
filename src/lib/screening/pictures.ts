/**
 * One picture for each entry of the index on /work/, cut to 16:11. Every one shows the project itself: its live demo,
 * its own repository running locally, or a screenshot from that repository. Entries that never had a face stay text.
 */
import type { ImageMetadata } from 'astro';

export interface IndexPicture {
  src: ImageMetadata;
  alt: string;
  say: string;
}

const SAY: Record<string, readonly [alt: string, say: string]> = {
  procurely: ['A dark chat page with the California Capitol and four suggested questions about state purchases', 'The start page, before the first question'],
  'the-other-me': ['One laboratory split down the middle: warm and lit on the left, dark and overgrown with violet crystals on the right', 'The same room in both players’ time, two screenshots side by side'],
  linearlab: ['A three-row augmented matrix with the first row halved to make its leading entry 1', 'A row operation in the lesson player'],
  'lem-in-3d': ['Ants in four colours following four routes between rooms from start to end', 'Ants on their routes in the browser replay'],
  'null-pointer-forum': ['Four forum posts drawn as purple desktop windows', 'Featured posts in the static preview'],
  'hht-js': ['The HHT.js guide with the headline Build from the DOM up', 'The documentation portal'],
  'tetris-optimizer': ['Eight coloured tetrominoes packed into a six by six square with four cells left over', 'Eight pieces solved in the browser port'],
  'real-time-forum': ['A private conversation next to a list of members, some of them online', 'Private chat with demo accounts'],
  'reboot-guild-hall': ['A game-style profile with an armoured character, level 14 and a rising experience chart', 'My own Reboot01 record in the dashboard'],
  'ai-muraqaba': ['An Arabic self-review page with a golden ring at 85 percent above the first question', 'The daily review after four answers'],
  'ascii-art-web': ['The word Hello drawn in ASCII art inside a green terminal frame', 'The Terminal theme in the live demo'],
  'net-cat': ['A terminal with an ASCII penguin, chat messages from three people and the list of who is in the room', 'What one client saw in a local three-person session'],
  'finding-exoplanets': ['A results dashboard for the exoplanet classifier with six summary figures', 'The team’s results dashboard'],
  'famle-tree': ['Three generations of a demo family joined by lines', 'The built-in demo family'],
  'ai-founder': ['A light homepage with the headline Find the right AI tools for your workflow', 'The homepage running locally'],
  'fils-pay': ['A test checkout for 4.750 Bahraini dinars with card fields', 'The sandbox checkout, no real charges'],
  'shot-share': ['Search results for the word light with three illustrated posts', 'Search in the dark theme, with demo posts'],
  'wain-garagna': ['A search form that asks for a car problem, a location and a radius', 'The garage search'],
  'database-management-systems-05': ['An entity-relationship diagram connecting departments, researchers, publications, venues and keywords', 'The entity-relationship diagram'],
  'learn-gsap': ['A cocktail glass under the word orange on a black landing page', 'The landing page study'],
};

const files = import.meta.glob<{ default: ImageMetadata }>('../../assets/index/*.jpg', { eager: true });

export function indexPicture(id: string): IndexPicture | undefined {
  const entry = SAY[id];
  if (!entry) return undefined;
  const file = files[`../../assets/index/${id}.jpg`];
  if (!file) throw new Error(`No index picture for ${id}`);
  return { src: file.default, alt: entry[0], say: entry[1] };
}
