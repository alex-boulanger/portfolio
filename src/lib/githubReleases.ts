import type { Loader } from 'astro/loaders';
import repositories from '../data/repositories.json';

type GitHubRelease = {
	tag_name: string;
	published_at: string;
	html_url: string;
	draft: boolean;
	prerelease: boolean;
	body: string | null;
	assets: { name: string; browser_download_url: string; size: number }[];
};

export const githubReleases: Loader = {
	name: 'github-releases',
	async load({ store, parseData, renderMarkdown }) {
		store.clear();
		for (const [project, repository] of Object.entries(repositories)) {
			const releases: GitHubRelease[] = [];
			// The list endpoint includes prereleases, unlike /releases/latest.
			let next: string | null = `https://api.github.com/repos/${repository}/releases?per_page=100`;
			while (next) {
				const response: Response = await fetch(next, {
					headers: {
						Accept: 'application/vnd.github+json',
						...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
					},
					signal: AbortSignal.timeout(10_000),
				});
				if (!response.ok) throw new Error(`${repository}: GitHub returned ${response.status}`);
				releases.push(...await response.json());
				next = response.headers.get('link')?.match(/<([^>]+)>; rel="next"/)?.[1] ?? null;
			}

			for (const release of releases.filter((release) => !release.draft)) {
				const id = `${project}/${release.tag_name}`;
				const data = await parseData({ id, data: {
					project,
					version: release.tag_name,
					date: release.published_at,
					href: release.html_url,
					prerelease: release.prerelease,
					assets: release.assets.map((asset) => ({
						name: asset.name, href: asset.browser_download_url, size: asset.size,
					})),
				} });
				const body = release.body ?? '';
				const rendered = await renderMarkdown(body);
				// Each release can contain the same headings (Added, Changed, Fixed).
				const prefix = `release-${project}-${encodeURIComponent(release.tag_name)}-`;
				rendered.html = rendered.html.replace(/\bid="([^"]+)"/g, `id="${prefix}$1"`)
					.replace(/href="#([^"]+)"/g, `href="#${prefix}$1"`);
				// GitHub resolves relative links against the repository; our page must too.
				rendered.html = rendered.html.replace(/href="(?![a-z][a-z\d+.-]*:|\/|#)([^"]+)"/gi,
					(_, href: string) => `href="https://github.com/${repository}/blob/${encodeURIComponent(release.tag_name)}/${href}"`);
				store.set({ id, data, body, rendered });
			}
		}
	},
};
