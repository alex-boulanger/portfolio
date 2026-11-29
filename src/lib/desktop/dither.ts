// The shared dither state: the current threshold table (see patterns.ts),
// the current inks, and value noise.

import { readInks, REDRAW } from './palette';
import { DEFAULT_PATTERN, thresholdTable, type Pattern } from './patterns';

let pattern: Pattern = DEFAULT_PATTERN;
let { size, table } = thresholdTable(pattern);
let mask = size - 1;
let shift = Math.log2(size);

/** Threshold at a pixel. Tables are powers of two, so wrapping is a mask. */
export const th = (x: number, y: number) => table[((y & mask) << shift) + (x & mask)];

export const currentPattern = () => pattern;

export const setPattern = (next: Pattern) => {
	pattern = next;
	({ size, table } = thresholdTable(next));
	mask = size - 1;
	shift = Math.log2(size);
	dispatchEvent(new Event(REDRAW));
};

/** The resolved palette, refreshed whenever it changes. */
export let inks = readInks();
addEventListener(REDRAW, () => (inks = readInks()));

export const valueNoise = (seed: number) => {
	let s = seed >>> 0;
	const random = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
	const perm = new Uint8Array(512);
	const p = Array.from({ length: 256 }, (_, i) => i);
	for (let i = 255; i > 0; i--) {
		const j = (random() * (i + 1)) | 0;
		[p[i], p[j]] = [p[j], p[i]];
	}
	for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
	const smooth = (t: number) => t * t * (3 - 2 * t);
	const hash = (x: number, y: number) => perm[perm[x & 255] + (y & 255)] / 255;
	const octave = (x: number, y: number) => {
		const xi = Math.floor(x), yi = Math.floor(y);
		const u = smooth(x - xi), v = smooth(y - yi);
		const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
		return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
	};
	return (x: number, y: number) => 0.62 * octave(x, y) + 0.28 * octave(x * 2.03 + 11, y * 2.03) + 0.1 * octave(x * 4.1, y * 4.1 + 5);
};
