import { getCollection, type CollectionEntry } from 'astro:content';

type Article = CollectionEntry<'articles'>;

/** Why an article isn't live yet; undefined once it is out. Dates count from midnight UTC. */
export const unpublishedReason = ({ data }: Article) =>
	data.draft ? 'draft' : data.publishedAt.valueOf() > Date.now() ? 'scheduled' : undefined;

/**
 * Newest first. Builds only get what is out; the scheduled deploy
 * (Mon, Wed, Fri) publishes dated articles once their day has come. `astro dev` gets everything, drafts too.
 */
export const visibleArticles = async () =>
	(await getCollection('articles', (article) => import.meta.env.DEV || !unpublishedReason(article)))
		.sort((a, b) => b.data.publishedAt.valueOf() - a.data.publishedAt.valueOf());

/** A project's articles, oldest first: its log. */
export const projectLog = async (projectId: string) =>
	(await visibleArticles()).filter(({ data }) => data.project?.id === projectId).reverse();

/**
 * What to read after an article: the next part of its project's log, if any,
 * then the next older articles, wrapping round to the newest so that old ones
 * keep getting links. The rest of the same log comes last.
 */
export async function readsAfter({ id, data }: Article, count = 3) {
	const articles = await visibleArticles();
	const index = articles.findIndex((article) => article.id === id);
	const others = [...articles.slice(index + 1), ...articles.slice(0, index)];
	if (!data.project) return others.slice(0, count);

	const log = await projectLog(data.project.id);
	const next = log[log.findIndex((article) => article.id === id) + 1];
	const inLog = (article: Article) => log.some((part) => part.id === article.id);
	return [
		...(next ? [next] : []),
		...others.filter((article) => !inLog(article)),
		...others.filter((article) => inLog(article) && article.id !== next?.id),
	].slice(0, count);
}
