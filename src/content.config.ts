import { defineCollection, reference } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { githubReleases } from "./lib/githubReleases";

const landing = defineCollection({
	loader: glob({ pattern: "*.md", base: "./src/content/landing" }),
	schema: z.object({
		title: z.string(),
		description: z.string(),
	}),
});

// Projects without an external href get a page at /projects/<id>.
const projects = defineCollection({
	loader: glob({ pattern: "*.md", base: "./src/content/projects" }),
	schema: ({ image }) => z.object({
		title: z.string(),
		description: z.string(),
		href: z.url().optional(),
		icon: z.string().default('url_102'),
		technologies: z.array(z.string()).default([]),
		date: z.coerce.date(),
		order: z.number().int().default(100),
		source: z.url().optional(),
		guide: z.url().optional(),
		hero: z.object({
			src: image(),
			alt: z.string(),
			caption: z.string(),
		}).optional(),
		// Short muted loops from /public, shown as a grid under the hero.
		renders: z.array(z.object({
			video: z.string().startsWith("/"),
			poster: z.string().startsWith("/").optional(),
			caption: z.string(),
		})).default([]),
	}),
});

const releases = defineCollection({
	loader: githubReleases,
	schema: z.object({
		project: z.string(),
		version: z.string(),
		date: z.coerce.date(),
		href: z.url(),
		prerelease: z.boolean(),
		assets: z.array(z.object({
			name: z.string(),
			href: z.url(),
			size: z.number().nonnegative(),
		})),
	}),
});

const articles = defineCollection({
	loader: glob({ pattern: "*.{md,mdx}", base: "./src/content/articles" }),
	schema: ({ image }) =>
		z.object({
			title: z.string(),
			description: z.string(),
			publishedAt: z.coerce.date(),
			updatedAt: z.coerce.date().optional(),
			draft: z.boolean().default(false),
			// The project this article logs, by file name (src/content/projects/<id>.md).
			project: reference('projects').optional(),
			hero: z.object({
				// Photos go through astro:assets (AVIF/WebP, resized). Pixel art
				// that must stay lossless can be a plain /public path instead,
				// with its own srcset and size.
				src: z.union([z.string().startsWith("/"), image()]),
				srcset: z.string().optional(),
				alt: z.string(),
				caption: z.string(),
				// Optional /public video shown instead of the image; the image
				// stays as its poster and the link preview.
				video: z.string().startsWith("/").optional(),
				width: z.number().int().positive().optional(),
				height: z.number().int().positive().optional(),
			}).optional(), // an article whose demo is the picture can skip it
		}),
});

export const collections = { landing, projects, articles, releases };
