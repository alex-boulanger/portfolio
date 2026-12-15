# Product

## Purpose

A personal index of things Alex makes on the side: experiments, tools, and
articles about them. Not a job pitch. The day job lives in the CV at
cv.alex-boulanger.dev; this site only says what Alex does in one line and links
there.

## Readers

People who arrive from a link (a project, an article, GitHub, social). They
want to see what else exists and open it. Often on a phone.

## Shape

- `/`: one-line intro, outbound links, then one history list of projects and
  articles together, newest first, grouped by year. Each row: icon, title,
  one-line description, tag (`article` or `project ↗`).
- `/writing/<slug>`: an article. Interactive demos are allowed here, and only
  here.
- Projects are not hosted here. Each links out to its own subdomain, and that
  is where the weird and arty presentation belongs.
- Old routes (`/personal-projects`, `/writing`, `/works`) redirect to `/`.

## Facts

- Name: **alex boulanger**, lowercase.
- Product / full-stack web developer, based in Brussels.
- Domains: `alex-boulanger.dev`, `cv.alex-boulanger.dev`, project subdomains.
- English only.

## Principles

1. **The work carries the personality, not the portfolio.** The site stays
   plain so the projects stand out.
2. **Fast by default.** The home page ships no JavaScript; the only extra
   weight is three small self-hosted font files (~60 KB, cached).
   Any JS belongs to a specific article demo, which runs only while visible.
3. **Never pad.** Add an entry only when there is something real to open. A
   short list is fine.
4. **Voice:** first person, lowercase, plain. No marketing tone.

## Accessibility

- Light and dark follow the OS (`prefers-color-scheme`).
- Demos respect `prefers-reduced-motion` and pause when off screen.
- Nothing depends on hover.
