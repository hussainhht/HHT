# Deployment

The site is a fully static Astro build (`dist/`). No server, functions, database or secrets.
Production is **GitHub Pages**: <https://hussainhht.github.io/HHT/>, deployed automatically from
the default branch (`master`) by `.github/workflows/deploy-pages.yml`.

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
node scripts/check-pages-budget.mjs   # Pages 1 GB site cap + 100 MB per-file project budget
```

> **Git Bash on Windows** rewrites `BASE_PATH=/HHT` into `C:/Program Files/Git/HHT`. Use the
> `*:subpath` scripts (they set the base themselves), PowerShell, or `MSYS_NO_PATHCONV=1`.

Always gate a release on the full suite: `npm run test:all`.

## GitHub Pages (project site, `/HHT/`)

### Pipeline

| Workflow | Trigger | What it does |
| --- | --- | --- |
| `ci.yml` (CI) | every pull request · manual | check, unit, root build + links + full E2E (desktop + mobile), `/HHT` build + links + base-path/smoke E2E. Never deploys. |
| `deploy-pages.yml` (Deploy to GitHub Pages) | push to `master` (or `main`) · manual | **build** job: `npm ci` → read the Pages site URL (`actions/configure-pages`: origin `https://hussainhht.github.io`, base `/HHT`) → `astro check` → Vitest → production build with that `SITE_URL`/`BASE_PATH` → link check → size budget → Pages artifact. **e2e** jobs (desktop, mobile in parallel): full Playwright suite against that exact `dist/`. **deploy** job: runs only if every job passed *and* the run is on the default branch. |

Safeguards:

- Feature branches cannot deploy: `push` only fires for `master`/`main`; the deploy job also
  requires `github.ref == refs/heads/<default branch>` (a tag named `master` does not qualify); and the `github-pages` environment only accepts
  deployments from `master` (GitHub's own branch rule). A manual run on a feature branch runs
  every gate and stops before **deploy** (shown as *skipped*).
- No overlapping deployments: runs for the same branch queue instead of running in parallel
  (`cancel-in-progress: false`, so a deploy is never cut off midway) and the deploy job itself is
  serialised by the `pages-production` concurrency group.
- Least privilege: the workflow token is `contents: read`; the build job adds `pages: read` (to
  read the site URL) and only the deploy job gets `pages: write` + `id-token: write` (OIDC). Checkouts do not persist credentials. No secrets.
- Only official actions (`actions/*`), on current majors; Dependabot proposes updates monthly
  (`.github/dependabot.yml`).

The build follows [Astro's GitHub Pages guide](https://docs.astro.build/en/guides/deploy/github/)
(`site` + `base` in `astro.config.mjs`, `upload-pages-artifact` + `deploy-pages`), building with npm
instead of `withastro/action` so the artifact that passed E2E is byte-for-byte the one deployed.

### One-time GitHub settings (owner)

1. **Settings → Pages → Build and deployment → Source: GitHub Actions.** (Already set.)
2. **Settings → Environments → `github-pages` → Deployment branches and tags:** keep
   *Selected branches and tags* with only `master`. (Already set; if the default branch is ever
   renamed to `main`, change this rule too.) Optional: add yourself as a *Required reviewer* to
   approve each production deploy by hand.
3. **Settings → Actions → General → Workflow permissions:** *Read repository contents and
   packages permissions* (the workflows request anything else explicitly).
4. **Settings → Branches → Add branch ruleset for `master`** (recommended): require a pull request,
   require the status check **"Check · test · build · links · e2e"** (from CI), block force pushes
   and deletions.
5. **Settings → Code security:** enable *Secret scanning* and *Push protection* (free for public
   repositories) and Dependabot alerts.
6. **Settings → General → About → Website:** `https://hussainhht.github.io/HHT/`.

### Deploy

- **Automatic:** merge a pull request into `master`. The run appears under Actions →
  *Deploy to GitHub Pages*; the environment link on the run is the live URL.
- **Manual:** Actions → *Deploy to GitHub Pages* → *Run workflow* → branch `master`.
- First deployment after enabling: check `https://hussainhht.github.io/HHT/`, `/HHT/room/`,
  `/HHT/work/`, `/HHT/cv/Hussain-Ali-Hassan-CV.pdf` and an unknown URL such as `/HHT/nope/` (custom 404).

### Roll back

GitHub Pages serves whatever the last successful deployment uploaded, so a rollback is a redeploy
of known-good code:

1. **Preferred — revert:** `git revert <bad-commit>` on a branch → pull request → merge. The
   pipeline gates and deploys the reverted state. History stays intact (never force-push).
2. **Fast — redeploy a previous run:** Actions → *Deploy to GitHub Pages* → open the last good
   run on `master` → *Re-run all jobs* (possible for 30 days). It rebuilds that commit and redeploys
   it. The next push to `master` deploys the branch head again, so follow up with a revert.
3. **Emergency — take the site down:** Settings → Pages → *Unpublish site* (or disable Pages).

### Custom domain on GitHub Pages (future)

A custom domain serves from the root. No code or workflow change is needed: the deploy reads the
origin and base path from the Pages site (`actions/configure-pages`), so the build follows the
domain automatically and can never pair a custom domain with the `/HHT` base (or vice versa).

1. DNS: `CNAME www → hussainhht.github.io`, and/or apex `A`/`AAAA` records to GitHub Pages' IPs
   (see GitHub's "Managing a custom domain" docs). Verify the domain under your account's
   Settings → Pages to prevent takeover.
2. Settings → Pages → Custom domain → enter the domain → **Enforce HTTPS** once the certificate
   issues. (With Actions-based deploys a `CNAME` file is not needed.)
3. Immediately run *Deploy to GitHub Pages* on `master`: until it finishes, the domain serves the
   previous `/HHT` build, whose asset URLs do not resolve at the root. The new build's sitemap,
   robots.txt, canonical and OG URLs use the domain.
4. Update the README and the repository *Website* field.

### Notes and limits

- GitHub Pages limits: 1 GB published site and a soft 100 GB/month bandwidth (the 10 builds/hour
  limit does not apply to custom Actions workflows). The current build is ~30 MB;
  `scripts/check-pages-budget.mjs` fails above 1 GB total and above this project's own 100 MB
  per-file budget.
- Pages serves `dist/404.html` for unknown paths under `/HHT/`.
- `robots.txt` is generated at `/HHT/robots.txt`, but crawlers only read `robots.txt` at the
  origin root, so on a project site it is advisory. Submit
  `https://hussainhht.github.io/HHT/sitemap-index.xml` in Google Search Console instead. It becomes
  authoritative with a custom domain.
- Pages cannot set response headers (CSP, cache-control). `_assets/` files are content-hashed, so
  caching is still correct.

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
