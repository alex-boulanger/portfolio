/** An A4 sheet cut into a grid of 104 x 81 cells, 5.4 x 10 pt each. */
export const COLS = 104;
export const ROWS = 81;

/** A cell is 0.54 times as wide as it is tall: x distances are multiplied by it. */
export const ASPECT = 0.54;

export const WIDTH = COLS * ASPECT;

/** One line of text takes 3 rows, one letter takes 2 columns. */
export const LINE = 3;

export const TAU = Math.PI * 2;

export const cellIndex = (row: number, column: number) => row * COLS + column;

export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** JS `%` keeps the sign of the dividend, Python's doesn't. This one doesn't either. */
export const mod = (value: number, divisor: number) => ((value % divisor) + divisor) % divisor;

/**
 * Math.random() has no seed. This one gives the same number, 0 to 1, for the
 * same three inputs.
 */
export function random(seed: number, a: number, b = 0) {
	let value = (seed * 0x9e3779b1) ^ ((a + 1) * 0x85ebca6b) ^ ((b + 1) * 0xc2b2ae35) | 0;
	value = Math.imul(value ^ (value >>> 15), value | 1);
	value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
	return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
}

/** Value noise over the grid, 0 to 1, bumps about `step` rows apart. */
export function valueNoise(seed: number, step: number) {
	const width = Math.ceil(WIDTH / step) + 2;
	const smooth = (t: number) => t * t * (3 - 2 * t);
	const corner = (m: number, n: number) => random(seed, m * width + n, 77);

	return (row: number, column: number) => {
		const y = row / step;
		const x = (column * ASPECT) / step;
		const i = y | 0;
		const j = x | 0;
		const a = smooth(y - i);
		const b = smooth(x - j);
		const above = corner(i, j) * (1 - b) + corner(i, j + 1) * b;
		const below = corner(i + 1, j) * (1 - b) + corner(i + 1, j + 1) * b;
		return above * (1 - a) + below * a;
	};
}
