import { bayerThreshold } from './bayer';

const TAU = Math.PI * 2;
const CELL_PAPER = 0;
const CELL_INK = 1;
// The frame is two units wide, so x runs -1 to 1 and z follows the aspect.
// The sphere sits in the middle resting on the ground, which puts its
// centre one radius up.
const RADIUS = 0.34;
const ELEVATION = 0.78;
const AMBIENT = 0.16;
// How dark the ground gets on the side facing away from the sun.
const GROUND_RANGE = 0.4;

/** Shared by the build-time preview and the live canvas. */
export function fillLoopScene(cells: Uint8Array, cols: number, rows: number, playhead: number) {
	const angle = playhead * TAU;

	let lx = Math.cos(angle);
	let ly = ELEVATION;
	let lz = Math.sin(angle);
	const length = Math.hypot(lx, ly, lz);
	lx /= length;
	ly /= length;
	lz /= length;

	// The sun's heading with the elevation taken out, so the ground's
	// tone can swing round with it.
	const horizontal = Math.hypot(lx, lz) || 1;
	const headingX = lx / horizontal;
	const headingZ = lz / horizontal;

	const radiusSquared = RADIUS * RADIUS;
	const depth = rows / cols;

	for (let row = 0; row < rows; row++) {
		const z = ((row + 0.5) / rows - 0.5) * 2 * depth;
		for (let column = 0; column < cols; column++) {
			const x = ((column + 0.5) / cols - 0.5) * 2;
			const distance = x * x + z * z;
			let density: number;

			if (distance < radiusSquared) {
				// On the sphere. x, height and z already form a vector of
				// length radius, so this is the exact surface normal, which
				// is what keeps the terminator smooth.
				const height = Math.sqrt(radiusSquared - distance);
				const lambert = (x * lx + height * ly + z * lz) / RADIUS;
				density = 1 - (AMBIENT + (1 - AMBIENT) * Math.max(0, lambert));
			} else {
				// On the ground: does the ray from here to the sun pass
				// through the sphere?
				const along = x * lx - RADIUS * ly + z * lz;
				const gap = distance + RADIUS * RADIUS - radiusSquared;
				const hit = along * along - gap;
				const shadowed = hit > 0 && -along + Math.sqrt(hit) > 0;
				const toward = Math.max(-1, Math.min(1, x * headingX + z * headingZ));
				density = shadowed ? 1 - AMBIENT : GROUND_RANGE * (0.5 - 0.5 * toward);
			}

			cells[row * cols + column] =
				density > bayerThreshold(column, row) ? CELL_INK : CELL_PAPER;
		}
	}
}
