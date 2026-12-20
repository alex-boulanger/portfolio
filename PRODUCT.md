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

- `/`: one-line intro, outbound links, then up to five projects in editorial
  order and the ten latest articles. Rows show an icon and title; projects add
  a short description. Versioned projects show their current release; external
  projects show an outbound arrow.
- On wide screens with a mouse, shuffled notes sit in the right margin:
  technologies for projects, publication dates and reading times for articles.
  Hovering or focusing an entry connects it to its notes; doing the same on a
  note highlights all matching entries, with a help cursor. Touch screens, narrow
  layouts and pages without JavaScript show the notes under each entry instead.
- `/projects/` and `/writing/`: the complete lists.
- `/writing/<slug>`: an article, optionally part of a project's log.
  Interactive demos are allowed here, and only here.
- `/projects/<slug>`: a short presentation, screenshots, downloads, installation,
  article log and changelog for projects that need a home. Small web projects can still link
  directly to their own subdomains.
- Release files and notes live on GitHub. The site imports them at build time,
  including prereleases, and rebuilds on Mondays, Wednesdays and Fridays to
  pick up changes. No release notes are stored in the repository.
- Old routes (`/personal-projects`, `/works`) redirect to `/`.

## Facts

- Name: **alex boulanger**, lowercase.
- Product / full-stack web developer, based in Brussels.
- Domains: `alex-boulanger.dev`, `cv.alex-boulanger.dev`, project subdomains.
- English only.

## Principles

1. **The work carries the personality, not the portfolio.** The site stays
   plain so the projects stand out.
2. **Fast by default.** The home page uses a small script for the margin notes
   and the theme toggle. No client framework. Article demos run only
   while visible.
3. **Never pad.** Add an entry only when there is something real to open. A
   short list is fine.
4. **Voice:** first person, lowercase, plain. No marketing tone.

## Accessibility

- Light by default; the theme toggle remembers the reader's choice.
- Demos respect `prefers-reduced-motion` and pause when off screen.
- Nothing depends on hover.
