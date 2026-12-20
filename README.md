# alex-boulanger.dev

Personal site for Alex Boulanger. A short intro, outbound links, up to five
projects in editorial order, then the latest writing. Articles live at `/writing/<slug>`;
project pages with downloads and changelogs live at `/projects/<slug>`.

## Stack

- Astro 7 static output
- bun
- Node `>=24`
- Cloudflare Pages for production hosting

## Project

- Intro copy: `src/content/landing/home.md`.
- Projects: `src/content/projects`. `order` controls their home page position.
  `icon` picks a Win98 icon by name from `public/os/png` (without the size suffix).
  `technologies` lists the tools used. On wide screens with a mouse, they appear
  in a shared cloud shuffled at page load, connected on hover or keyboard focus.
  Touch screens, narrow layouts and pages without JS keep them below each project.
  An `href` links out directly; omit it to generate a project page from Markdown.
  Project pages can show `renders`: short muted MP4 loops from `public/<project>/`
  (optional `poster`), in a grid under the hero.
- Articles (MDX, demos in `src/components/*Demo.astro`): `src/content/articles`.
  `astro dev` shows every article, marked `draft` or `scheduled` when it isn't
  out. Builds skip `draft: true` and future `publishedAt` dates; the Mon/Wed/Fri deploy
  publishes scheduled ones. `src/lib/articles.ts` has these rules and the
  "read next" / "other reads" order.
  Start from `example-simple.md` or `example-full.mdx`, two drafts that never ship;
  the other `example-*` drafts only fill the lists in dev.
- `project: <id>` in an article adds it to that project's log (its page, the
  article header, "read next"). An unknown id stops the build. Projects with an
  external `href` have no page, so no log.
- Home page lists are built in `src/lib/entries.ts`.
  Article dates and reading times use the same margin interaction as project
  technologies; on touch screens and without JS, they appear below each article.
- GitHub repositories: `src/data/repositories.json` maps project IDs to repositories.
  Add an entry to connect another project.
  `src/lib/githubReleases.ts` imports public releases and renders their Markdown
  at build/dev startup. Drafts are excluded; prereleases are labelled. Downloads
  point to the original GitHub assets. GitHub is the only source of release notes;
  nothing is copied into this repository. An API failure stops the build, leaving
  the last successful deployment online. CI provides `GITHUB_TOKEN` to authenticate
  API requests; it is optional locally.
- Product intent in `PRODUCT.md`, visual rules in `DESIGN.md`.
- Article demo chrome (labels, sliders, buttons) is shared in
  `src/styles/demo.css`; each demo's own `<style>` only draws its picture.
- Article photos live in `src/assets/<article>/` and go through
  `astro:assets` (AVIF, WebP fallback, resized). Pixel art that must stay
  lossless stays in `public/` and is referenced by a `/` path.
- Cloudflare redirects and cache headers: `public/_redirects`,
  `public/_headers`.

## Fonts

`src/assets/fonts` holds Latin subsets of Instrument Sans and Fragment Mono
(SIL OFL). To regenerate one from the original woff2 (`pip install fonttools brotli`):

```sh
pyftsubset in.woff2 --flavor=woff2 --no-hinting --desubroutinize \
  --layout-features='kern,liga,calt,tnum,case' \
  --unicodes='U+0020-007E,U+00A0-00FF,U+0131,U+0152-0153,U+2010-2027,U+2030,U+2039-203A,U+20AC,U+2122,U+2190-2199,U+2212,U+00D7' \
  --output-file=src/assets/fonts/<name>.woff2
```

## Commands

```sh
bun install
bun run build
bun run preview
```

For local development, prefer Astro background mode:

```sh
bunx astro dev --background
bunx astro dev status
bunx astro dev logs
bunx astro dev stop
```

## Deploy

Deploys run from GitHub Actions on pushes to `main`, manual dispatches and a
schedule (Mon, Wed, Fri at 00:17 UTC). Each build fetches releases from GitHub,
so new versions and edited release notes appear on the next successful scheduled deploy,
within two or three days.
Run the Deploy workflow manually for an immediate refresh. Scheduled workflows
must be on the default branch and GitHub can delay their execution.

- Platform: Cloudflare Pages.
- Pages project: `alex-boulanger`.
- Build output: `dist`, configured in `wrangler.toml`.
- GitHub environment: `prod`.
- Required `prod` secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`.

The workflow creates the Pages project if it does not exist, then runs
`wrangler pages deploy --branch=main`. The custom domain
(`alex-boulanger.dev`) is configured in Cloudflare Pages, not in this repo.
