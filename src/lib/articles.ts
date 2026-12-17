import { getCollection, type CollectionEntry } from 'astro:content';

/**
 * Out: not a draft, and its day has come (midnight UTC). The daily deploy
 * publishes the others on their date. `astro dev` shows them all, to preview.
 */
export const isPublished = ({ data }: CollectionEntry<'articles'>) =>
	!data.draft && (import.meta.env.DEV || data.publishedAt.valueOf() <= Date.now());

export const publishedArticles = () => getCollection('articles', isPublished);
