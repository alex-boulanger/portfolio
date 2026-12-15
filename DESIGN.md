# Design

Win96 minimalism, read as an editorial page: the restraint of an old OS,
without its chrome.

## Keep

- **Two typefaces, self-hosted:** Instrument Sans (`--sans`, 400/500, plus
  400 italic on articles) for names, titles, descriptions and prose; Fragment
  Mono (`--mono`, 400) for meta: years, tags, dates, reading time, captions,
  breadcrumbs, code and the footer. Subset files in `src/assets/fonts`, wired
  through Astro's fonts API (`astro.config.mjs`), which preloads them and
  generates metric-matched fallbacks so text doesn't shift when they load.
- **Paper, ink, one accent.** Tokens are in `src/layouts/Base.astro`:
  `--paper`, `--ink`, `--muted`, `--rule`, `--accent` (`#0000ff`, the only colour, same in
  light and dark). Hover and selection are a solid `#0000ff` block with white
  text, like a Win9x selection, so it stays readable on dark paper. Hover and
  keyboard focus apply the highlight immediately. Keep the tokens as 6-digit
  hex, because the article
  demos read them to paint their canvases (`src/lib/cellSurface.ts`).
- **Win9x pixel icons** (`public/os/png`) at 16px with
  `image-rendering: pixelated`, used as markers, never as decoration.
- **1px hairline rules**, no shadows, no rounded corners, no gradients.
- **Type hierarchy from weight and colour**, not size. Medium (500) for titles, muted
  for meta.

## Don't

- No windows, title bars, bevels, taskbars or desktop toys. That was the
  previous version, and it was too busy.
- No background animation, no page-transition router, no decorative JS.
- No images on the home page.
- No colourful palettes. Colour belongs to the projects and article figures.
