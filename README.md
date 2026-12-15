# alex-boulanger.dev

Personal site for Alex Boulanger. One page: a short intro, outbound links
(CV, GitHub, LinkedIn, Instagram), and a single dated list mixing side projects
and articles. Articles live at `/writing/<slug>` and may embed interactive demos.

## Stack

- Astro 7 static output
- pnpm
- Node `>=22.12.0`
- Cloudflare Pages for production hosting

## Project

- Intro copy: `src/content/landing/home.md`.
- Projects (link out to their own subdomains): `src/content/projects`.
- Articles (MDX, demos in `src/components/*Demo.astro`): `src/content/articles`.
- The merged, year-grouped list is built in `src/lib/entries.ts`.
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
pnpm install
pnpm run build
pnpm run preview
```

For local development, prefer Astro background mode:

```sh
pnpm astro dev --background
pnpm astro dev status
pnpm astro dev logs
pnpm astro dev stop
```

## Deploy

Deploys run from GitHub Actions on pushes to `main` and manual dispatches.

- Platform: Cloudflare Pages.
- Pages project: `alex-boulanger`.
- Build output: `dist`, configured in `wrangler.toml`.
- GitHub environment: `prod`.
- Required `prod` secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`.

The workflow creates the Pages project if it does not exist, then runs
`wrangler pages deploy --branch=main`. The custom domain
(`alex-boulanger.dev`) is configured in Cloudflare Pages, not in this repo.
