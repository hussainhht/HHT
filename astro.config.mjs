// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

/**
 * Deploy-anywhere config. SITE_URL / BASE_PATH come from the environment so the same
 * source builds for a root domain ("/") and for GitHub Pages ("/HHT").
 * Every internal URL in src/ goes through withBase() (src/lib/url.ts).
 */
const site = process.env.SITE_URL ?? 'https://hussainhht.github.io';
const base = process.env.BASE_PATH ?? '/';

/** Pages that must never appear in the sitemap. */
const SITEMAP_EXCLUDE = ['/styleguide', '/404', '/playground'];

export default defineConfig({
  site,
  base,
  output: 'static',
  trailingSlash: 'ignore',
  build: {
    format: 'directory',
    assets: '_assets',
  },
  image: {
    service: { entrypoint: 'astro/assets/services/sharp' },
  },
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'hover',
  },
  integrations: [
    react(),
    mdx(),
    sitemap({
      filter: (page) => !SITEMAP_EXCLUDE.some((p) => new URL(page).pathname.replace(/\/$/, '').endsWith(p)),
    }),
  ],
  devToolbar: { enabled: false },
  vite: {
    build: {
      // Three.js is split into its own lazily-loaded chunk; keep warnings meaningful.
      chunkSizeWarningLimit: 700,
    },
  },
});
