/** The stills of a film in every format and size. The page preloads the first one, so both must ask for the same files. */
import { getImage } from 'astro:assets';
import { still } from './films';

const CUTS = {
  slit: { widths: [320, 480], avif: 58, webp: 78 },
  wide: { widths: [800, 1200, 1600, 1920], avif: 60, webp: 78 },
  tall: { widths: [480, 864], avif: 58, webp: 76 },
} as const;

/** When the tall films are used; matches the condition in reel.ts. */
export const PORTRAIT = '(max-aspect-ratio: 4/5)';
export const SIZES = { slit: '21vw', wide: '(min-width: 900px) 80vw, 100vw', tall: '100vw' } as const;

export async function stills(id: string, shape: keyof typeof CUTS) {
  const { widths, ...quality } = CUTS[shape];
  const src = still(id, shape);
  const [avif, webp] = await Promise.all(
    (['avif', 'webp'] as const).map((format) => getImage({ src, format, widths: [...widths], quality: quality[format] })),
  );
  return { width: src.width, height: src.height, avif: avif!, webp: webp! };
}
