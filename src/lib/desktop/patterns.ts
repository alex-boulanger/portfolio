// Dither patterns as threshold tables. Free of DOM code so components can
// import the list at build time.
//
// Every table is S×S thresholds in (0, 1), S a power of two. A pixel takes
// ink when its value is above the threshold at (x mod S, y mod S).

export const PATTERNS = [
	{ id: 'bayer2', name: 'bayer 2×2' },
	{ id: 'bayer4', name: 'bayer 4×4' },
	{ id: 'blue', name: 'blue noise' },
] as const;

export type Pattern = (typeof PATTERNS)[number]['id'];

export const DEFAULT_PATTERN: Pattern = 'bayer4';

/** The classic recursive Bayer matrix, flattened. */
export const bayer = (size: number): number[] => {
	let m = [[0]];
	for (let n = 1; n < size; n *= 2) {
		const next: number[][] = [];
		for (let y = 0; y < n * 2; y++) {
			next[y] = [];
			for (let x = 0; x < n * 2; x++) next[y][x] = 4 * m[y % n][x % n] + [0, 2, 3, 1][(y < n ? 0 : 2) + (x < n ? 0 : 1)];
		}
		m = next;
	}
	return m.flat();
};

/** Bayer n×n tiled up to `size` (smaller matrices just repeat). */
const bayerTable = (n: number, size = Math.max(8, n)) => {
	const m = bayer(n);
	const table = new Float32Array(size * size);
	for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) table[y * size + x] = (m[(y % n) * n + (x % n)] + 0.5) / (n * n);
	return { size, table };
};

// ---------------- blue noise: Ulichney's void-and-cluster ----------------
const BLUE_SIZE = 64;
let blueCache: Float32Array | null = null;

/**
 * Ranks every cell so that each prefix of the ranking is as evenly spread as
 * possible: points go into the largest void and come out of the tightest
 * cluster, measured with a small Gaussian on a torus.
 */
const blueNoise = () => {
	if (blueCache) return { size: BLUE_SIZE, table: blueCache };
	const S = BLUE_SIZE, N = S * S, R = 4, SIGMA2 = 2 * 1.5 * 1.5;
	const kernel: [number, number, number][] = [];
	for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) kernel.push([dx, dy, Math.exp(-(dx * dx + dy * dy) / SIGMA2)]);

	const on = new Uint8Array(N);
	const energy = new Float32Array(N);
	const toggle = (i: number, sign: 1 | -1) => {
		on[i] = sign > 0 ? 1 : 0;
		const x = i % S, y = (i / S) | 0;
		for (const [dx, dy, w] of kernel) energy[((y + dy + S) % S) * S + ((x + dx + S) % S)] += sign * w;
	};
	const tightest = () => {
		let best = -1, e = -Infinity;
		for (let i = 0; i < N; i++) if (on[i] && energy[i] > e) (e = energy[i]), (best = i);
		return best;
	};
	const largestVoid = () => {
		let best = -1, e = Infinity;
		for (let i = 0; i < N; i++) if (!on[i] && energy[i] < e) (e = energy[i]), (best = i);
		return best;
	};

	// seed with a fixed pseudo-random 10%, so every visitor gets the same texture
	let s = 7;
	const random = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
	const seeds = N / 10;
	for (let placed = 0; placed < seeds; ) {
		const i = (random() * N) | 0;
		if (!on[i]) toggle(i, 1), placed++;
	}
	// relax: move the tightest point into the largest void until it stops moving
	for (let guard = 0; guard < N; guard++) {
		const c = tightest();
		toggle(c, -1);
		const v = largestVoid();
		toggle(v, 1);
		if (v === c) break;
	}

	const rank = new Int32Array(N);
	const initial = on.slice();
	// phase 1: peel the seed points off, tightest first, ranking downward
	for (let r = seeds - 1; r >= 0; r--) {
		const c = tightest();
		toggle(c, -1);
		rank[c] = r;
	}
	// phase 2: put them back, then keep filling the largest void, ranking upward
	for (let i = 0; i < N; i++) if (initial[i]) toggle(i, 1);
	for (let r = seeds; r < N; r++) {
		const v = largestVoid();
		toggle(v, 1);
		rank[v] = r;
	}

	blueCache = Float32Array.from(rank, (r) => (r + 0.5) / N);
	return { size: S, table: blueCache };
};

/** Builds the S×S threshold table for a pattern. */
export const thresholdTable = (pattern: Pattern): { size: number; table: Float32Array } => {
	switch (pattern) {
		case 'bayer2':
			return bayerTable(2);
		case 'bayer4':
			return bayerTable(4);
		case 'blue':
			return blueNoise();
	}
};
