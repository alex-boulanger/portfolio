import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const landing = defineCollection({
	loader: glob({ pattern: "*.md", base: "./src/content/landing" }),
	schema: z.object({
		title: z.string(),
		description: z.string(),
	}),
});

// Side projects live on their own subdomains; the site only lists and links them.
const projects = defineCollection({
	loader: glob({ pattern: "*.md", base: "./src/content/projects" }),
	schema: z.object({
		title: z.string(),
		description: z.string(),
		href: z.url(),
		date: z.coerce.date(),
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
			}),
		}),
});

export const collections = { landing, projects, articles };
