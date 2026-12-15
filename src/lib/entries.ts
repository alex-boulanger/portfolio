import { getCollection } from 'astro:content';
import { readingMinutes } from './readingTime';

/** How long an entry counts as new after it is published. */
const NEW_FOR_DAYS = 30;

export type Entry = {
	kind: 'article' | 'project';
	title: string;
	description: string;
	href: string;
	date: Date;
	/** Articles only: estimated reading time. */
	minutes?: number;
	/** Published within the last NEW_FOR_DAYS, as of the build. */
	isNew: boolean;
};

const isRecent = (date: Date) => Date.now() - date.valueOf() < NEW_FOR_DAYS * 864e5;

/** Articles and projects as one history, newest first, grouped by year. */
export async function history(): Promise<[number, Entry[]][]> {
	const articles = await getCollection('articles', ({ data }) => !data.draft);
	const projects = await getCollection('projects');

	const entries: Entry[] = [
		...articles.map(({ id, data, body }) => ({
			kind: 'article' as const,
			title: data.title,
			description: data.description,
			href: `/writing/${id}`,
			date: data.publishedAt,
			minutes: readingMinutes(body),
			isNew: isRecent(data.publishedAt),
		})),
		...projects.map(({ data }) => ({ kind: 'project' as const, ...data, isNew: isRecent(data.date) })),
	].sort((a, b) => b.date.valueOf() - a.date.valueOf());

	const years = new Map<number, Entry[]>();
	for (const entry of entries) {
		const year = entry.date.getUTCFullYear();
		years.set(year, [...(years.get(year) ?? []), entry]);
	}
	return [...years];
}
