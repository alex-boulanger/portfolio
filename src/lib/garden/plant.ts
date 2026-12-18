/**
 * The garden: four steps, no memory. Same text + same seed = same page.
 *
 *   1. survey   where the text is, and the cells it takes
 *   2. pick     which words bloom, how big, above or below the text
 *   3. arrange  push the flowers around until they all fit
 *   4. grow     one stem per flower, from its word
 *
 * then draw: one ascii sheet for the stems, one per grey.
 */
import { ASPECT, clamp, cellIndex, COLS, LINE, mod, random, ROWS, TAU, valueNoise, WIDTH } from './grid';
import { Heap } from './heap';
import { LAYERS, letters, petal, TONES, type Layers, type Petal } from './letters';

/** Short words don't bloom. */
const MIN_LETTERS = 4;

/** A flower never gets a radius over 17 rows. */
const MAX_RADIUS = 17;

/** Share of the free page the flowers try to cover, before they shrink to fit. */
const START_FILL = 0.55;

/** One character of the text, where the browser laid it out. */
export type Char = { char: string; index: number; line: number; column: number };

type Line = { first: number; last: number; row: number };

type Ground = {
	top: number;
	foot: number;
	lines: Line[];
	/** cells under a letter: stems go round them */
	blocked: Uint8Array;
	/** a margin around each line of text: no petal there */
	halo: Uint8Array;
};

export type Flower = {
	text: string;
	key: string;
	petals: Petal[];
	/** the first row of its line of text */
	lineRow: number;
	/** the column of its last letter, where its stem starts */
	column: number;
	/** long and rare words score high */
	score: number;
	/** -1 above the text, 1 below */
	side: -1 | 1;
	/** 0 to 1: where it stands among the flowers on its side, in reading order */
	rank: number;
	/** how many flowers share its side */
	rowSize: number;
	spin: number;
	tilt: number;
	fold: number;
	lean: number;
	reach: number;
	x: number;
	y: number;
	radius: number;
	path: [row: number, column: number][];
};

export type Garden = { flowers: Flower[]; top: number; layers: Layers };

export function plant(text: string, chars: Char[], seed: number): Garden {
	const ground = survey(chars);
	const flowers = pick(text, chars, seed, ground);
	arrange(flowers, seed, ground);
	grow(flowers, seed, ground);
	return { flowers, top: ground.top, layers: draw(flowers, ground) };
}

/** 1. Where the text is: its lines, the cells its letters take, a margin around it. */
function survey(chars: Char[]): Ground {
	const count = chars.length ? Math.max(...chars.map((char) => char.line)) + 1 : 1;
	const top = Math.round((ROWS - count * LINE) / 2);
	const lines: (Line | null)[] = Array(count).fill(null);
	const blocked = new Uint8Array(COLS * ROWS);
	const halo = new Uint8Array(COLS * ROWS);

	for (const { char, line, column } of chars) {
		if (/\s/.test(char)) continue;
		const current = (lines[line] ??= { first: column, last: column + 1, row: top + line * LINE });
		current.first = Math.min(current.first, column);
		current.last = Math.max(current.last, column + 1);
		for (const row of [1, 2]) {
			for (const offset of [0, 1]) blocked[cellIndex(current.row + row, column + offset)] = 1;
		}
	}

	for (const line of lines) {
		if (!line) continue;
		for (let row = line.row; row <= line.row + LINE; row++) {
			const from = Math.max(0, line.first - 3);
			const to = Math.min(COLS - 1, line.last + 3);
			for (let column = from; column <= to; column++) halo[cellIndex(row, column)] = 1;
		}
	}

	return { top, foot: top + count * LINE, lines: lines.filter((line) => line !== null), blocked, halo };
}

/** 2. Which words bloom, how big, above or below the text. */
function pick(text: string, chars: Char[], seed: number, { top, lines }: Ground): Flower[] {
	const placed = new Map(chars.map((char) => [char.index, char]));
	const count: Record<string, number> = {};

	const words = [...text.matchAll(/[\p{L}\p{N}]+/gu)]
		.filter((match) => placed.has(match.index))
		.map((match) => {
			const key = match[0].toLowerCase();
			const { line, column } = placed.get(match.index)!;
			// a word cut by the end of its line keeps the part on its first line
			const sameLine = [...match[0]].filter((_, k) => placed.get(match.index + k)?.line === line).length;
			count[key] = (count[key] ?? 0) + 1;
			return {
				text: match[0],
				key,
				petals: letters(key).map(petal),
				lineRow: top + line * LINE,
				column: column + sameLine - 1,
			} as Flower;
		});

	// only short words ("léo", "toi et moi")? then the longest ones bloom anyway, no empty page
	const least = clamp(Math.max(0, ...words.map((word) => word.petals.length)), 1, MIN_LETTERS);
	const flowers = words.filter((word) => word.petals.length >= least);
	// long and rare: big. repeated: smaller, but identical
	for (const flower of flowers) flower.score = Math.sqrt(flower.petals.length / count[flower.key]);

	// first half of the text blooms above, second half below. one line: they take turns
	const total = flowers.reduce((sum, flower) => sum + flower.score ** 2, 0);
	const flip = random(seed, 5) < 0.5 ? 1 : -1;
	let sum = 0;
	flowers.forEach((flower, index) => {
		const weight = flower.score ** 2;
		if (lines.length < 2) flower.side = (index % 2 ? flip : -flip) as -1 | 1;
		else flower.side = sum + weight / 2 < total / 2 ? -1 : 1;
		sum += weight;

		// chance only decides how a flower stands
		const chance = (k: number) => random(seed, index, k);
		flower.spin = (chance(1) - 0.5) * 0.44;
		flower.tilt = 0.84 + chance(2) * 0.16;
		flower.fold = chance(3) * Math.PI;
		flower.lean = chance(4) - 0.5;
		flower.reach = chance(5);
	});

	for (const side of [-1, 1]) {
		const row = flowers.filter((flower) => flower.side === side);
		row.forEach((flower, k) => {
			flower.rank = (k + 0.5) / row.length;
			flower.rowSize = row.length;
		});
	}
	return flowers;
}

/**
 * 3. Push the flowers around until they all fit: away from each other, away
 * from the text, inside the page. If they can't, they all shrink a little.
 */
function arrange(flowers: Flower[], seed: number, { top, foot, lines, halo }: Ground) {
	const area = flowers.reduce((sum, flower) => sum + flower.score ** 2, 0) * Math.PI;
	const free = halo.reduce((sum, cell) => sum + Number(!cell), 0) * ASPECT;
	const before = flowers.map(() => ({ x: 0, y: 0 }));
	let fill = START_FILL;
	let worst = 0;

	const move = (flower: Flower, x: number, y: number) => {
		worst = Math.max(worst, Math.hypot(x - flower.x, y - flower.y));
		flower.x = x;
		flower.y = y;
	};

	for (let age = 0; age < 400; age++) {
		// where each one would like to stand: in reading order, spread out
		flowers.forEach((flower, index) => {
			flower.radius = Math.min(MAX_RADIUS, Math.sqrt((fill * free) / area) * flower.score);
			const up = flower.side < 0;
			const room = Math.max(0, (up ? top : ROWS - foot) - 2 * flower.radius - 3) * flower.reach;
			const x = flower.rank * WIDTH + flower.lean * (flower.rowSize > 1 ? 8 : 22);
			const y = up ? top - flower.radius - 2 - room : foot + flower.radius + 2 + room;
			flower.x ??= x;
			flower.y ??= y;
			before[index] = { x: flower.x, y: flower.y };
			flower.x += (x - flower.x) * 0.15;
			flower.y += (y - flower.y) * 0.15;
		});

		for (let pass = 0; pass < 6; pass++) {
			worst = 0;

			// away from each other
			for (let i = 0; i < flowers.length; i++) {
				for (let j = i + 1; j < flowers.length; j++) {
					const p = flowers[i];
					const q = flowers[j];
					const dx = q.x - p.x || random(seed, i, j - i - 1) - 0.5;
					const dy = q.y - p.y;
					const overlap = (((p.radius + q.radius) * 0.95) / Math.hypot(dx, dy) - 1) / 2;
					if (overlap > 0) {
						move(p, p.x - dx * overlap, p.y - dy * overlap);
						move(q, q.x + dx * overlap, q.y + dy * overlap);
					}
				}
			}

			for (const flower of flowers) {
				// away from the text
				for (const line of lines) {
					const x0 = (line.first - 2) * ASPECT;
					const x1 = (line.last + 3) * ASPECT;
					const y0 = line.row;
					const y1 = y0 + LINE + 0.5;
					const radius = flower.radius * 1.02;
					const dx = flower.x - clamp(flower.x, x0, x1);
					const dy = flower.y - clamp(flower.y, y0, y1);
					const distance = Math.hypot(dx, dy);
					if (distance >= radius) continue;
					if (Math.abs(dx) < 0.01) move(flower, flower.x, flower.side < 0 ? y0 - radius : y1 + radius);
					else move(flower, flower.x + (dx / distance) * (radius - distance), flower.y + (dy / distance) * (radius - distance));
				}

				// and inside the page
				const edge = flower.radius * 0.97;
				move(flower, clamp(flower.x, edge, WIDTH - edge), clamp(flower.y, edge, ROWS - edge));
			}
		}

		if (worst > 0.3) {
			if (age > 12 && fill > 0.1) fill *= 0.96;
		} else if (flowers.every((flower, index) => Math.hypot(flower.x - before[index].x, flower.y - before[index].y) < 0.05)) {
			break;
		}
	}
}

/**
 * 4. One stem per flower, from its word: the shortest path over bumpy ground.
 * Letters are walls, but there is room between words and between lines.
 */
function grow(flowers: Flower[], seed: number, { halo, blocked }: Ground) {
	const size = COLS * ROWS;
	const bumps = valueNoise(seed, 3 + random(seed, 1) * 3);
	const cost = Float32Array.from({ length: size }, (_, index) =>
		1 + bumps((index / COLS) | 0, index % COLS) ** 2 * 3 + 4 * halo[index]);

	// stems avoid the flowers
	for (const { x, y, radius } of flowers) {
		const from = Math.max(0, (y - radius) | 0);
		const to = Math.min(ROWS - 1, y + radius);
		for (let row = from; row <= to; row++) {
			const half = Math.sqrt(Math.max(0, radius ** 2 - (row - y) ** 2));
			const last = Math.min(COLS - 1, (x + half) / ASPECT);
			for (let column = Math.max(0, Math.ceil((x - half) / ASPECT)); column <= last; column++) {
				cost[cellIndex(row, column)] += 9;
			}
		}
	}

	const distance = new Float64Array(size);
	const from = new Int32Array(size);
	const heap = new Heap();

	for (const flower of flowers) {
		distance.fill(Infinity);
		from.fill(-1);
		heap.clear();
		const start = cellIndex(clamp(flower.lineRow + (flower.side < 0 ? 0 : LINE), 0, ROWS - 1), flower.column);
		const goal = cellIndex(clamp(Math.round(flower.y), 0, ROWS - 1), clamp(Math.round(flower.x / ASPECT), 0, COLS - 1));
		distance[start] = 0;
		heap.push(0, start);

		// Dijkstra; going sideways costs more, so stems grow up rather than along
		while (heap.size) {
			const [reached, index] = heap.pop();
			if (index === goal) break;
			if (reached > distance[index]) continue;
			const row = (index / COLS) | 0;
			const column = index % COLS;
			for (let a = -1; a <= 1; a++) {
				for (let b = -1; b <= 1; b++) {
					if ((!a && !b) || row + a < 0 || row + a >= ROWS || column + b < 0 || column + b >= COLS) continue;
					const next = cellIndex(row + a, column + b);
					if (blocked[next]) continue;
					const through = reached + Math.hypot(a, b * ASPECT) * (a ? 1 : 1.8) * cost[next];
					if (through < distance[next]) {
						distance[next] = through;
						from[next] = index;
						heap.push(through, next);
					}
				}
			}
		}

		// walk back from the flower, and make this stem's ground dearer for the next ones
		flower.path = [];
		for (let index = goal; index >= 0; index = from[index]) {
			flower.path.unshift([(index / COLS) | 0, index % COLS]);
			for (let k = -2; k <= 2; k++) {
				if (index % COLS + k >= 0 && index % COLS + k < COLS) cost[index + k] += 3;
			}
		}
	}
}

/** Sheets of ascii: stems first, then one per grey. Petals cover stems. */
function draw(flowers: Flower[], { halo }: Ground): Layers {
	const sheets = Object.fromEntries(LAYERS.map((name) => [name, new Uint8Array(COLS * ROWS).fill(32)])) as Layers;
	const petals = new Uint8Array(COLS * ROWS);
	const tones = new Uint8Array(COLS * ROWS);

	for (const { path } of flowers) {
		path.forEach(([row, column], index) => {
			const [previousRow, previousColumn] = path[Math.max(0, index - 1)];
			const dy = row - previousRow;
			const dx = column - previousColumn;
			const stroke = !dx ? '|' : !dy ? '-' : dx * dy < 0 ? '/' : '\\';
			sheets.stems[cellIndex(row, column)] = stroke.charCodeAt(0);
		});
	}

	for (const flower of flowers) drawFlower(flower, halo, petals, tones);
	petals.forEach((code, index) => {
		if (!code) return;
		sheets[`tone-${tones[index]}`][index] = code;
		sheets.stems[index] = 32;
	});
	return sheets;
}

/** One letter per petal, read clockwise from the top. Uppercase near the heart, lowercase at the tip. */
function drawFlower(flower: Flower, halo: Uint8Array, out: Uint8Array, tones: Uint8Array) {
	const { radius, petals } = flower;
	const cx = flower.x / ASPECT;
	const cy = flower.y;
	const cos = Math.cos(flower.fold);
	const sin = Math.sin(flower.fold);
	const total = petals.reduce((sum, petal) => sum + petal.wide, 0);
	const heart = Math.max(0.1 * radius, 0.6);

	// each petal gets a slice of the circle, as wide as its letter
	let axis = (-petals[0].wide / total) * Math.PI;
	const slices = petals.map((petal) => {
		const half = (petal.wide / total) * Math.PI;
		axis += half;
		const slice = { petal, half, length: radius * petal.long, axis };
		axis += half;
		return slice;
	});

	const firstRow = Math.max(0, Math.floor(cy - radius * 1.2));
	const lastRow = Math.min(ROWS - 1, cy + radius * 1.2 + 1);
	const firstColumn = Math.max(0, Math.floor(cx - (radius * 1.2) / ASPECT));
	const lastColumn = Math.min(COLS - 1, cx + (radius * 1.2) / ASPECT + 1);

	for (let row = firstRow; row <= lastRow; row++) {
		for (let column = firstColumn; column <= lastColumn; column++) {
			const index = cellIndex(row, column);
			if (halo[index]) continue;

			// squash the flower along its fold axis: seen from the side, a bit
			let x = (column - cx) * ASPECT;
			let y = row - cy;
			const u = x * cos + y * sin;
			const v = (y * cos - x * sin) / flower.tilt;
			x = u * cos - v * sin;
			y = u * sin + v * cos;

			const distance = Math.hypot(x, y);
			if (distance < heart) {
				out[index] = 64; // @
				tones[index] = TONES;
				continue;
			}
			if (distance > radius * 1.2) continue;

			const angle = Math.atan2(x, -y) - flower.spin;
			for (const { petal, half, length, axis } of slices) {
				const t = distance / length;
				const away = Math.abs(mod(angle - axis - petal.curl * t * t + Math.PI, TAU) - Math.PI);
				if (away > Math.PI / 2) continue;

				let code = 0;
				if (t > 1) {
					// the accent sits on the tip
					if (petal.mark && t < 1 + 1.3 / length && away * distance < 0.8) code = petal.mark.charCodeAt(0);
				} else {
					const shape = petal.round
						? t < 0.62 ? (t / 0.62) ** 0.75 : Math.sqrt(1 - ((t - 0.62) / 0.38) ** 2)
						: t < 0.5 ? (t / 0.5) ** 0.8 : ((1 - t) / 0.5) ** 0.65;
					const girth = Math.min(Math.sin(Math.min(half, 1.2)) * 0.68, 0.42) * length * shape;
					const notch = petal.split && t > 0.72 && away * distance < (t - 0.72) * length * 0.42;
					const inside = Math.sin(away) * distance < Math.max(girth, 0.3) && away < half - 0.28 / distance;
					if (inside && !notch) code = (t < 0.5 ? petal.letter.toUpperCase() : petal.letter).charCodeAt(0);
				}
				if (code) {
					out[index] = code;
					// dark at the heart, paler towards the tip: t is 0 at the heart, 1 at the tip;
					// squared so the dark holds through the first half of the petal
					tones[index] = clamp(TONES - Math.floor(t * t * TONES), 1, TONES);
					break;
				}
			}
		}
	}
}
