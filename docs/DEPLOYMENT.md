# Deployment

The site is a fully static Astro build (`dist/`). No server, functions, database or secrets.
**Nothing is published yet — publishing waits for the owner's explicit go-ahead.**

## Build-time environment

| Variable    | Default                       | Purpose                                                            |
| ----------- | ----------------------------- | ------------------------------------------------------------------ |
| `SITE_URL`  | `https://hussainhht.github.io` | Origin used for canonical URLs, Open Graph, JSON-LD and the sitemap |
| `BASE_PATH` | `/`                           | Path prefix when served from a sub-folder (GitHub Pages: `/HHT`)    |

Every internal link and asset goes through `withBase()` (`src/lib/url.ts`), so the same source
builds correctly at a domain root or under a sub-path. Requires Node `>= 22.12` (`.nvmrc` → 22).

```sh
npm ci
npm run build                 # root base        → dist/
npm run build:subpath         # BASE_PATH=/HHT   → dist/
npm run check:links           # verify the root build
npm run check:links:subpath   # verify the /HHT build
```

> **Git Bash on Windows** rewrites `BASE_PATH=/HHT` into `C:/Program Files/Git/HHT`. Use the
> `*:subpath` scripts (they set the base themselves), PowerShell, or `MSYS_NO_PATHCONV=1`.

Always gate a release on the full suite: `npm run test:all`.

## GitHub Pages (project site, `/HHT/`)

Workflow: `.github/workflows/deploy-pages.yml` — **manual only** (`workflow_dispatch`), and it
refuses to build unless the `confirm` input is `PUBLISH`.

1. Repository → Settings → Pages → Source: **GitHub Actions**.
2. Actions → *Deploy to GitHub Pages (manual)* → Run workflow → type `PUBLISH`.
3. The job runs check, unit tests, the subpath build and the link check, then deploys `dist/`.

Result: `https://hussainhht.github.io/HHT/`. `robots.txt` and the sitemap are generated with
the base (`/HHT/sitemap-index.xml`); the styleguide is `noindex` and excluded from the sitemap.

### Custom domain on GitHub Pages

A custom domain serves from the root, so drop the sub-path:

1. In the workflow set `SITE_URL: https://<domain>` and `BASE_PATH: /`, and replace
   `npm run build:subpath` / `check:links:subpath` with `npm run build` / `check:links`.
2. Add `public/CNAME` containing the bare domain (it is copied into `dist/`).
3. DNS: `CNAME <sub> → hussainhht.github.io`, or apex `A` records to GitHub Pages' IPs.
4. Settings → Pages → Custom domain → enable **Enforce HTTPS** once the certificate issues.

## Netlify

`netlify.toml` is ready (build `npm run build`, publish `dist`, Node 22, immutable caching for
`/_assets/*`, basic security headers). Set `SITE_URL` to the production origin in the site's
environment variables. `dist/404.html` is used for unknown paths automatically.

## Vercel

`vercel.json` is ready (framework `astro`, output `dist`, `trailingSlash: true`, the same
headers). Add `SITE_URL` as an environment variable. No serverless functions are created.

## Cloudflare Pages

No config file needed: build command `npm run build`, output directory `dist`, environment
variables `NODE_VERSION=22` and `SITE_URL=https://<domain>`. `404.html` is served automatically.
For long-lived caching add a `public/_headers` file with
`/_assets/*` → `Cache-Control: public, max-age=31536000, immutable`.

## Not configured (deliberately)

- **CSP** — the layout uses an inline motion-flag script and inline world-theme styles. Add a
  hash-based `Content-Security-Policy` header at the host once the page set is final.
- **Analytics** — none. Any addition must be static/privacy-preserving and owner-approved.
