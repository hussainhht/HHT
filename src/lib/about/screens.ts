/** What the monitor on the desk shows for each project, and the colour the light strips take from it (picked from the picture). */
import { getImage } from 'astro:assets';
import { FILMS, still } from '@/lib/screening/films';
import { indexPicture } from '@/lib/screening/pictures';
import { withBase } from '@/lib/url';
import { HOME_TINT, TINTS } from './tint';

export interface ScreenData {
  /** Still picture; empty when there is only a card with the date. */
  picture?: string;
  /** Film, without its extension. */
  film?: string;
  card?: string;
  /** What the visitor should know about the picture: simulated, scripted, fictional. */
  say?: string;
  tint: string;
}

/** Small and exact: the monitor is never wider than about 1100 pixels on the page. */
export async function screenOf(id: string | undefined, card: string): Promise<ScreenData> {
  const film = id ? FILMS[id] : undefined;
  const index = id && !film ? indexPicture(id) : undefined;
  const src = film ? still(id!, 'wide') : index?.src;
  if (!src) return { card, tint: HOME_TINT };
  const picture = await getImage({ src, format: 'webp', width: Math.min(1280, src.width), quality: 80 });
  return {
    picture: picture.src,
    ...(film && { film: withBase(`/films/${id}-wide`), say: film.say }),
    ...(index && { say: `${index.say}.` }),
    tint: TINTS[id!] ?? HOME_TINT,
  };
}
