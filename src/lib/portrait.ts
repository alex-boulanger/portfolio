type LocalFace = { family: string; style: string; postscriptName: string };
const api = window as Window & { queryLocalFonts?: () => Promise<LocalFace[]> };
export const queryLocalFonts = api.queryLocalFonts?.bind(window);

type Face = { name: string; family: string; style?: string; local?: boolean };

// Use the site's two named faces and browser defaults without asking for access.
const styles = getComputedStyle(document.documentElement);
export const sampleFonts: Face[] = [
	{ name: styles.getPropertyValue('--sans'), family: 'Instrument Sans' },
	{ name: styles.getPropertyValue('--mono'), family: 'Fragment Mono' },
	...['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui'].flatMap(name =>
		['', 'italic', 'bold'].map(style => ({ name, style, family: `${style} ${name}`.trim() }))),
];

// Give each family one vote, preferring its regular face.
export async function localFamilies(faces: LocalFace[]) {
	const families = new Map<string, LocalFace>();
	for (const face of faces) {
		if (!families.has(face.family) || /^(regular|normal|roman|book)$/i.test(face.style)) {
			families.set(face.family, face);
		}
	}
	const loaded = await Promise.all([...families.values()].map(async (face, i) => {
		const name = `portrait-${i}`;
		try {
			const font = new FontFace(name, `local("${CSS.escape(face.postscriptName)}")`);
			document.fonts.add(await font.load());
			return { name, family: face.family, local: true };
		} catch {
			// A listed font can be unavailable to the browser.
		}
	}));
	return loaded.filter(font => font !== undefined);
}

const light = [0xff8a66, 0xff442a, 0xe5164f, 0x9223a1, 0x4418a8, 0x241273, 0x140e32, 0x0d0a15];
const dark = [0x422495, 0x7d31ec, 0xc422a2, 0xff3656, 0xff7640, 0xffb378, 0xffe6c6, 0xfffbf4];

// Keep a type case for the current text. Rewrapping or repeating a letter
// costs a single drawImage, regardless of the number of fonts.
export function typeCase(families: Face[], em: number, darkPage: boolean) {
	const inks = darkPage ? dark : light;
	const stamp = document.createElement('canvas');
	const mask = stamp.getContext('2d', { willReadFrequently: true })!;
	const glyphs = new Map<string, HTMLCanvasElement>();
	const height = Math.ceil(1.5 * em);

	function draw(letter: string, advance: number) {
		const width = Math.ceil(advance + em * .4);
		stamp.width = width;
		stamp.height = height;
		mask.textAlign = 'center';
		// 15 translucent impressions fit exactly in a single 8-bit channel.
		// Read back one bitmap per batch instead of one per family.
		mask.globalCompositeOperation = 'lighter';
		mask.globalAlpha = 1 / 15;
		const layers = new Uint32Array(width * height);
		function collect() {
			const pixels = mask.getImageData(0, 0, width, height).data;
			for (let i = 0; i < layers.length; i++) layers[i] += pixels[4 * i + 3];
			mask.clearRect(0, 0, width, height);
		}
		let count = 0;
		for (const { name, style = '', local } of families) {
			const font = `${style} ${em}px ${name}`;
			mask.font = font;
			if (local) {
				// Changing just the fallback reveals families missing this glyph.
				const w = mask.measureText(letter).width;
				mask.font = font + ', monospace';
				if (w !== mask.measureText(letter).width) continue;
			}
			mask.fillText(letter, width / 2, em, advance * 1.12);
			if (++count % 15 === 0) collect();
		}
		if (count % 15) collect();
		const glyph = document.createElement('canvas');
		glyph.width = width;
		glyph.height = height;
		const ctx = glyph.getContext('2d')!;
		if (!count) {
			ctx.fillStyle = darkPage ? 'white' : 'black';
			ctx.font = `${em}px sans-serif`;
			ctx.textAlign = 'center';
			ctx.fillText(letter, width / 2, em, advance);
			return glyph;
		}
		// One full impression adds 17. Give the first few faces distinct inks
		// even when hundreds agree on the shape of the main stroke.
		const palette = Array.from({ length: count * 17 + 1 }, (_, i) => {
			const density = Math.log1p(i / 17) / Math.log1p(count);
			return inks[Math.max(0, Math.round(density * inks.length) - 1)];
		});
		const image = ctx.createImageData(width, height);
		for (let i = 0; i < layers.length; i++) {
			if (!layers[i]) continue;
			const colour = palette[layers[i]];
			image.data[4 * i] = colour >> 16;
			image.data[4 * i + 1] = (colour >> 8) & 255;
			image.data[4 * i + 2] = colour & 255;
			image.data[4 * i + 3] = layers[i] * (count === 1 ? 15 : 8);
		}
		ctx.putImageData(image, 0, 0);
		return glyph;
	}

	return (letter: string, advance: number) => {
		if (!glyphs.has(letter)) glyphs.set(letter, draw(letter, advance));
		return glyphs.get(letter)!;
	};
}
