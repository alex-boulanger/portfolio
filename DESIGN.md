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
- **Paper, ink, blue interactions and cyan highlights.** Tokens are in
  `src/layouts/Base.astro`: `--paper`, `--ink`, `--muted`, `--rule`,
  `--accent` (`#0000ff`) and `--release` (`#02FFFF`), the same in both themes.
  Release versions have a cyan background, dark text (`--on-release`) and
  `0 1px` padding; prerelease status appears before them in muted text.
  The word "code" in the intro has a thin, slightly tilted cyan highlight.
  Hover and selection are a solid `#0000ff` block with white
  text, like a Win9x selection, so it stays readable on dark paper. Hover and
  keyboard focus apply the highlight immediately. Keep the tokens as 6-digit
  hex, because the article
  demos read them to paint their canvases (`src/lib/cellSurface.ts`).
- **Win9x pixel icons** (`public/os/png`) at 16px with
  `image-rendering: pixelated`, used as markers, never as decoration.
- **1px hairline rules**, no shadows, no rounded corners, no gradients
  (except the heat in page titles, below).
- **Type hierarchy from weight and colour**, not size. Medium (500) for titles, muted
  for meta. The page title is the one large thing (`--title-size`, 44–84px).
- **Thermal page titles** (`InkText`, one per page), the deliberate exception to
  the palette and gradient rules. Sharp letters are plain ink; a letter losing
  focus heats up in its blurred rim only, a few at a time; the core stays ink.
  Focus is random per letter; the colours drift through the title as one
  spectrum (`src/lib/heat.ts`). Touch
  screens get a lighter version that plays once; reduced motion stays plain ink.

## Don't

- No windows, title bars, bevels, taskbars or desktop toys. That was the
  previous version, and it was too busy.
- No background animation, no page-transition router, no decorative JS
  (except the few lines that redraw the page title's randomness on each load).
- No images on the home page.
- No extra UI colours beyond the blue interaction and cyan release tokens,
  apart from the thermal titles.
