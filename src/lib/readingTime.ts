/** Minutes to read an MDX body: imports, tags and code fences stripped, 200 wpm. */
export function readingMinutes(body = '') {
	const prose = body
		.replace(/^import .*$/gm, '')
		.replace(/```[\s\S]*?```/g, ' ')
		.replace(/<[^>]+>/g, ' ');
	const words = prose.split(/\s+/).filter((word) => /\w/.test(word)).length;
	return Math.max(1, Math.round(words / 200));
}
