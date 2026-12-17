/*
 * Minutes to read an MDX body
 *
 */
const WORDS_PER_MINUTE = 180;
const SECONDS_PER_CODE_LINE = 8;
const SECONDS_PER_DEMO = 30;
const SECONDS_PER_VIDEO = 15;
const SECONDS_PER_IMAGE = 10;

export function readingMinutes(body = "") {
  const withoutImports = body.replace(/^import .*$/gm, "");

  const codeBlocks = withoutImports.match(/```[\s\S]*?```/g) ?? [];
  const codeLines = codeBlocks
    .flatMap((block) => block.split("\n").slice(1, -1)) // drop the fences
    .filter((line) => line.trim()).length;

  const tags =
    withoutImports.replace(/```[\s\S]*?```/g, " ").match(/<[A-Za-z][^>]*>/g) ??
    [];
  const count = (test: (tag: string) => boolean) => tags.filter(test).length;
  const images = count((tag) => /^<(Picture|img)\b/.test(tag));
  const videos = count((tag) => /^<video\b/.test(tag));
  const demos = count((tag) => /^<[A-Z]/.test(tag) && !/^<Picture\b/.test(tag));

  const prose = withoutImports
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/<[^>]+>/g, " ");
  const words = prose.split(/\s+/).filter((word) => /\w/.test(word)).length;

  const seconds =
    (words / WORDS_PER_MINUTE) * 60 +
    codeLines * SECONDS_PER_CODE_LINE +
    demos * SECONDS_PER_DEMO +
    videos * SECONDS_PER_VIDEO +
    images * SECONDS_PER_IMAGE;

  return Math.max(1, Math.round(seconds / 60));
}
