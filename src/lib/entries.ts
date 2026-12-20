import { getCollection, type CollectionEntry } from 'astro:content';
import { readingMinutes } from './readingTime';
import { unpublishedReason, visibleArticles } from './articles';
import { projectHref, projectOf } from './projects';

const NEW_FOR_DAYS = 30;
/** The home page shows the first ones; /projects/ and /writing/ have them all. */
const HOME_PROJECTS = 5;
const HOME_ARTICLES = 10;

export type Entry = {
	kind: 'article' | 'project';
	title: string;
	description: string;
	href: string;
	icon?: string;
	technologies?: string[];
	date: Date;
	minutes?: number;
	/** Title of the project an article logs. */
	project?: string;
	version?: string;
	prerelease?: boolean;
	isNew: boolean;
	/** Only ever set in dev: builds leave these articles out. */
	unpublished?: 'draft' | 'scheduled';
};

/** "2026-12": articles meet in the margin cloud by month, not by day. */
export const monthNote = (date: Date) => date.toISOString().slice(0, 7);

const isRecent = (date: Date) => {
	const age = Date.now() - date.valueOf();
	return age >= 0 && age < NEW_FOR_DAYS * 864e5;
};

export const articleEntry = async (article: CollectionEntry<'articles'>): Promise<Entry> => ({
	kind: 'article',
	title: article.data.title,
	description: article.data.description,
	href: `/writing/${article.id}/`,
	date: article.data.publishedAt,
	minutes: readingMinutes(article.body),
	project: (await projectOf(article))?.data.title,
	isNew: isRecent(article.data.publishedAt),
	unpublished: unpublishedReason(article),
});

/** Every article, newest first. */
export const articleEntries = async () => Promise.all((await visibleArticles()).map(articleEntry));

/** Every project, in editorial order. */
export async function projectEntries(): Promise<Entry[]> {
	const [projects, releases] = await Promise.all([getCollection('projects'), getCollection('releases')]);
	releases.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());

	return projects
		.sort((a, b) => a.data.order - b.data.order || b.data.date.valueOf() - a.data.date.valueOf())
		.map((project) => {
			const { id, data } = project;
			const latest = releases.find((release) => release.data.project === id)?.data;
			return {
				kind: 'project',
				title: data.title,
				description: data.description,
				href: projectHref(project),
				icon: data.icon,
				technologies: data.technologies,
				date: data.date,
				version: latest?.version,
				prerelease: latest?.prerelease,
				isNew: isRecent(data.date),
			};
		});
}

export async function homepageEntries() {
	const [projects, writing] = await Promise.all([projectEntries(), articleEntries()]);
	return {
		projects: projects.slice(0, HOME_PROJECTS),
		moreProjects: projects.length > HOME_PROJECTS,
		writing: writing.slice(0, HOME_ARTICLES),
		moreWriting: writing.length > HOME_ARTICLES,
	};
}
