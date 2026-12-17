// @ts-check
import { defineConfig, fontProviders } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

// Latin subsets cut with pyftsubset from the fontsource files (see README).
/**
 * @param {string} file
 * @param {number} weight
 * @param {'normal' | 'italic'} [style]
 */
const local = (file, weight, style = 'normal') => ({
	src: /** @type {[string]} */ ([`./src/assets/fonts/${file}.woff2`]),
	weight,
	style,
});

// https://astro.build/config
export default defineConfig({
	site: 'https://alex-boulanger.dev',
	integrations: [mdx(), sitemap()],
	// Shiki highlights at build time; the css-variables theme emits
	// var(--astro-code-*) instead of colours, set from the palette in ArticleLayout.
	markdown: { shikiConfig: { theme: 'css-variables' } },
	// pages are small: inline their CSS and save a request
	build: { inlineStylesheets: 'always' },
	fonts: [
		{
			provider: fontProviders.local(),
			name: 'Instrument Sans',
			cssVariable: '--sans',
			fallbacks: ['system-ui', 'sans-serif'],
			options: {
				variants: [
					local('instrument-sans-400', 400),
					local('instrument-sans-500', 500),
					local('instrument-sans-400-italic', 400, 'italic'),
				],
			},
		},
		{
			provider: fontProviders.local(),
			name: 'Fragment Mono',
			cssVariable: '--mono',
			fallbacks: ['ui-monospace', 'monospace'],
			options: { variants: [local('fragment-mono-400', 400)] },
		},
	],
});
