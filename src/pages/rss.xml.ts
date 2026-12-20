import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { visibleArticles } from '../lib/articles';

/** The articles, newest first. Projects stay on the home page. */
export async function GET(context: APIContext) {
	const articles = await visibleArticles();

	return rss({
		title: 'alex boulanger',
		description: 'Side projects and notes on things I make.',
		site: context.site ?? 'https://alex-boulanger.dev',
		items: articles.map(({ id, data }) => ({
			title: data.title,
			description: data.description,
			pubDate: data.publishedAt,
			link: `/writing/${id}/`,
		})),
	});
}
