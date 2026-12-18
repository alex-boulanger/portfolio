/**
 * The sheet, once: measures in points for the pdf, the same in css pixels for
 * the screen (1pt = 1/0.6 px), and the inks both use.
 */
import { COLS, ROWS } from './grid';
import { LAYERS, TONES, type LayerName } from './letters';

/** A4. */
export const PAGE_WIDTH = 595.28;
export const PAGE_HEIGHT = 841.89;

/** One grid cell, and the margins that centre the grid on the page. */
export const CELL_WIDTH = 5.4;
export const CELL_HEIGHT = 10;
export const MARGIN_X = (PAGE_WIDTH - COLS * CELL_WIDTH) / 2;
export const MARGIN_Y = (PAGE_HEIGHT - ROWS * CELL_HEIGHT) / 2;

/** Flowers are 9pt Courier, one character per cell; the text is 18pt bold, two cells per letter. */
export const GRID_FONT = 9;
export const TEXT_FONT = 18;

/** The text wraps in the middle half of the page. */
export const TEXT_FIRST_COLUMN = 26;
export const TEXT_COLUMNS = 52;

export const px = (points: number) => points / 0.6;

export const INK = {
	text: '#000000',
	stems: '#999999',
	hint: '#707070',
	/** the tip of a petal; the heart is black */
	tip: '#c8c8c8',
};

/** The greys from the tip (tone-1) to the heart (tone-TONES, black). */
function tone(level: number) {
	const value = Math.round(parseInt(INK.tip.slice(1, 3), 16) * (1 - (level - 1) / (TONES - 1)));
	return `#${value.toString(16).padStart(2, '0').repeat(3)}`;
}

/** One colour per layer, for the screen and the pdf. */
export const LAYER_INKS = Object.fromEntries(
	LAYERS.map((name) => [name, name === 'stems' ? INK.stems : tone(Number(name.slice(5)))]),
) as Record<LayerName, string>;

/** Every measure the css needs, as custom properties. */
export const sheetVars = {
	'--page-ratio': `${PAGE_WIDTH} / ${PAGE_HEIGHT}`,
	'--page-width': `${px(PAGE_WIDTH)}px`,
	'--page-height': `${px(PAGE_HEIGHT)}px`,
	'--margin-x': `${px(MARGIN_X)}px`,
	'--margin-y': `${px(MARGIN_Y)}px`,
	'--grid-width': `${px(COLS * CELL_WIDTH)}px`,
	'--grid-font': `${px(GRID_FONT)}px`,
	'--row-height': `${px(CELL_HEIGHT)}px`,
	'--text-left': `${px(MARGIN_X + TEXT_FIRST_COLUMN * CELL_WIDTH)}px`,
	// half a pixel of slack, so a full line doesn't wrap on rounding
	'--text-width': `${px(TEXT_COLUMNS * CELL_WIDTH) + 0.5}px`,
	'--text-font': `${px(TEXT_FONT)}px`,
	'--line-height': `${px(3 * CELL_HEIGHT)}px`,
	'--sheet-ink': INK.text,
	'--hint': INK.hint,
};
