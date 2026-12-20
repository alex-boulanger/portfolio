import { getEntry, type CollectionEntry } from 'astro:content';

/** Projects without an external href get a page here. */
export const projectHref = ({ id, data }: CollectionEntry<'projects'>) => data.href ?? `/projects/${id}/`;

/** The project an article logs, if any. A typo in the id stops the build. */
export async function projectOf({ id, data }: CollectionEntry<'articles'>) {
	if (!data.project) return undefined;
	const project = await getEntry(data.project);
	if (!project) throw new Error(`Article "${id}": unknown project "${data.project.id}"`);
	return project;
}
