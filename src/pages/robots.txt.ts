/** robots.txt generated at build so the sitemap URL follows SITE_URL + BASE_PATH. */
import type { APIRoute } from 'astro';
import { absoluteUrl } from '@/lib/url';

export const GET: APIRoute = ({ site }) => {
  const origin = site ?? new URL('https://hussainhht.github.io');
  const body = ['User-agent: *', 'Allow: /', `Disallow: ${new URL(absoluteUrl('/styleguide/', origin)).pathname}`, '', `Sitemap: ${absoluteUrl('/sitemap-index.xml', origin)}`, ''].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
