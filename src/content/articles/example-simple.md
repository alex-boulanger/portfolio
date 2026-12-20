---
title: example, plain markdown
description: "the smallest article that works. copy this file, rename it, write"
publishedAt: 2026-01-01
draft: true
---

The file name is the URL: `my-article.md` becomes `/writing/my-article/`. Only `title`, `description` and `publishedAt` are required.

To publish, remove `draft: true`, set the date and push to `main`. With a future date, it goes out with the first deploy from that day on (they run on Mondays, Wednesdays and Fridays).

## a section

Text with **bold**, *italic*, `inline code` and [a link](/).

- a list
- another item

1. a numbered list
2. another item

> a quote

### a smaller heading

```ts
const ink = density > threshold;
```

---

Need an image, a video or a demo? See `example-full.mdx`.
