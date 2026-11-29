// Palettes are defined in CSS (src/styles/desktop.css) as custom properties
// under [data-palette]; this module only switches between them and reads the
// resolved colours back for the canvases.

// Names are for screen readers only; the paint app shows swatches.
export const PALETTES = [
	{ id: 'pond', name: 'pond' },
	{ id: 'bruise', name: 'bruise' },
	{ id: 'rust-bath', name: 'rust bath' },
	{ id: 'ward', name: 'ward' },
	{ id: 'tea-stain', name: 'tea stain' },
	{ id: 'aquarium', name: 'aquarium' },
	{ id: 'nicotine', name: 'nicotine' },
	{ id: 'sunburn', name: 'sunburn' },
	{ id: 'mildew', name: 'mildew' },
	{ id: 'dial-tone', name: 'dial tone' },
] as const;

export type PaletteId = (typeof PALETTES)[number]['id'];
export type RGB = [number, number, number];
export type Ink = 'paper' | 'ink' | 'c1' | 'c2' | 'c3' | 'c4';

/** Fired on window whenever anything that affects drawing changes. */
export const REDRAW = 'desktop:redraw';

const parse = (value: string): RGB => {
	const hex = value.trim().replace('#', '');
	return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
};

export const readInks = (): Record<Ink, RGB> => {
	const style = getComputedStyle(document.documentElement);
	const ink = (name: Ink) => parse(style.getPropertyValue(`--${name}`));
	return { paper: ink('paper'), ink: ink('ink'), c1: ink('c1'), c2: ink('c2'), c3: ink('c3'), c4: ink('c4') };
};

export const currentPalette = () => (document.documentElement.dataset.palette ?? PALETTES[0].id) as PaletteId;

/** Remembers the palette for this browsing session only, so it survives
 *  navigation but a new visit still starts on a random one. */
export const SESSION_KEY = 'palette';

export const setPalette = (id: PaletteId) => {
	document.documentElement.dataset.palette = id;
	try {
		sessionStorage.setItem(SESSION_KEY, id);
	} catch {
		// no storage: the palette still applies on this page
	}
	dispatchEvent(new Event(REDRAW));
};
