/*
 * The heat of the page titles (InkText): a loop of colours that drifts through
 * the title. A letter shows whichever part is passing when it loses focus.
 */

const COOL_TO_HOT = ['#00d8b0', '#00a8ff', '#0030ff', '#8000ff', '#f000a0', '#ff2020', '#ff7a00', '#ffc800'];

/** Evenly spaced, and a loop: up to yellow, then back down the same way. Green
 * only shows as the turquoise at the cool end, between two cyans; going
 * straight from yellow back to it would pass through plain green. */
export const SPECTRUM = [...COOL_TO_HOT, ...COOL_TO_HOT.slice(1, -1).reverse()];

/** Colours one letter moves through, from its blurred rim to where the ink
 * starts: the heatmap's contour bands. */
const REACH = 5;

/* In the #ink filter (Base.astro), a letter's heat runs from alpha RIM, its
 * outer edge, to alpha CORE, where the ink takes over. */
const RIM = 0.28;
const CORE = 0.62;

/** One channel's feFunc table: the loop, plus REACH more so it never runs out. */
export const heatTable = (channel: 0 | 1 | 2) =>
	Array.from({ length: SPECTRUM.length + REACH + 1 }, (_, i) => {
		const hex = SPECTRUM[i % SPECTRUM.length];
		return (parseInt(hex.slice(1 + channel * 2, 3 + channel * 2), 16) / 255).toFixed(3);
	}).join(' ');

/** feColorMatrix: the place in that table into RGB (the hue from green, plus
 * REACH across the rim), and how much heat shows into alpha (the heat from red:
 * full at the rim, gone by CORE, nothing at all when red is 0). */
export const heatMatrix = (() => {
	const length = SPECTRUM.length + REACH;
	const slope = REACH / length / (CORE - RIM);
	const place = `0 ${SPECTRUM.length / length} 0 ${slope.toFixed(4)} ${(-slope * RIM).toFixed(4)}`;
	const fall = 7;
	const amount = `${(fall * (CORE - RIM)).toFixed(4)} 0 0 ${-fall} ${(fall * RIM).toFixed(4)}`;
	return [place, place, place, amount].join(' ');
})();
