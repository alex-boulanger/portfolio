---
title: petri
icon: multimedia
technologies: [c++17, sdl2, linux arm64]
description: a 2d field music groovebox for the trimui brick
date: 2026-12-17
order: 0
source: https://github.com/alex-boulanger/petri
guide: https://github.com/alex-boulanger/petri/blob/main/docs/GUIDE.md
hero:
  src: ../../assets/petri/light-mode.png
  alt: blocks and coloured pulses on petri's grid.
  caption: a patch in petri.
---

place blocks on a grid to sequence notes and modulate sounds. pulses travel between blocks, and notes follow the selected scale. runs offline on the console.

- four tracks, five engines: fm, string, modal, chord and noise.
- 22 blocks for sequencing and modulation.
- stereo delay, reverb with freeze, eight save slots.

## install

requires a **trimui brick with [NextUI](https://github.com/LoveRetro/NextUI)**. other devices are untested.

1. download and unzip the release.
2. copy `Petri.pak` to `Tools/tg5040` on the sd card.
3. open **Tools → Petri**.

## update

back up your patches, then copy the new `Petri.pak` files **into the existing folder**. don't replace the folder: it contains your patches.

beta: v0.2.0 patches should open in later versions, but may sound different.
