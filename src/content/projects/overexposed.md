---
title: overexposed
icon: kodak_imaging
technologies: [python, tauri, react, typescript, rust]
description: a lab for breaking footage, chain glitch and machine vision nodes until something looks right
date: 2026-12-17
order: 1
source: https://github.com/alex-boulanger/overexposed
guide: https://github.com/alex-boulanger/overexposed/blob/main/README.md
hero:
  src: ../../assets/overexposed/app_preview.png
  alt: the overexposed app, with a grid of vertical drafts of a city crossing next to a selected take and its chain of nodes.
  caption: proposals on a clip, and a take's chain open on the right.
renders:
  - video: /overexposed/render_01.mp4
    poster: /overexposed/render_01.jpg
    caption: teleopsia into datamosh.
  - video: /overexposed/render_02.mp4
    poster: /overexposed/render_02.jpg
    caption: datamosh into genloss.
  - video: /overexposed/render_03.mp4
    poster: /overexposed/render_03.jpg
    caption: teleopsia, fog ghosts.
---

import a video or a youtube link, pick clips, and let the machine propose chains of effects. keep the takes you like, ask for more like them, vary their settings, or open the chain and rewire it by hand. runs offline, on a mac.

- ten nodes in seven packs: datamosh, generation loss, chroma, feedback, hud overlays, and whole looks like teleopsia, paraphasia or palinopsia.
- drafts render live at 540p, three at a time; finals at 1080p.
- every step is cached, renders are never overwritten, and each final keeps its recipe.
- `ovx`, a command line that does everything the app does.

## install

requires **macOS on apple silicon**, [uv](https://docs.astral.sh/uv/), [bun](https://bun.sh) and [rust](https://rustup.rs) (for tauri). there is no packaged build yet: it runs from source.

1. clone the repository.
2. run `make setup` (and again after each pull).
3. run `make app`.

renders and clips live in `~/Documents/overexposed/`.

## update

pull the new version and run `make setup` again. your clips and renders stay where they are.

beta: recipes you keep should keep rendering in later versions, but may look a little different.
