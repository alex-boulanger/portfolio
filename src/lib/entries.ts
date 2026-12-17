import { getCollection } from 'astro:content';
import { readingMinutes } from './readingTime';
import { publishedArticles } from './articles';

const NEW_FOR_DAYS = 30;

export type Entry = {
	kind: 'article' | 'project';
	title: string;
	description: string;
	href: string;
	icon?: string;
	technologies?: string[];
	date: Date;
	minutes?: number;
	version?: string;
	prerelease?: boolean;
	isNew: boolean;
};

/** "2026-12": articles meet in the margin cloud by month, not by day. */
export const monthNote = (date: Date) => date.toISOString().slice(0, 7);

const isRecent = (date: Date) => {
	const age = Date.now() - date.valueOf();
	return age >= 0 && age < NEW_FOR_DAYS * 864e5;
};

/** Projects in editorial order; writing newest first. */
export async function homepageEntries() {
	const [articles, projects, releases] = await Promise.all([
		publishedArticles(),
		getCollection('projects'),
		getCollection('releases'),
	]);
	releases.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());

	const projectEntries: Entry[] = projects
		.sort((a, b) => a.data.order - b.data.order || b.data.date.valueOf() - a.data.date.valueOf())
		.map(({ id, data }) => {
			const latest = releases.find((release) => release.data.project === id)?.data;
			return {
				kind: 'project',
				title: data.title,
				description: data.description,
				href: data.href ?? `/projects/${id}/`,
				icon: data.icon,
				technologies: data.technologies,
				date: data.date,
				version: latest?.version,
				prerelease: latest?.prerelease,
				isNew: isRecent(data.date),
			};
		});

	const writing: Entry[] = articles
		.sort((a, b) => b.data.publishedAt.valueOf() - a.data.publishedAt.valueOf())
		.map(({ id, data, body }) => ({
			kind: 'article',
			title: data.title,
			description: data.description,
			href: `/writing/${id}/`,
			date: data.publishedAt,
			minutes: readingMinutes(body),
			isNew: isRecent(data.publishedAt),
		}));
	return { projects: projectEntries, writing };
}
