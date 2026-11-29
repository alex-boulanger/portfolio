// Defrag: a disk map that sorts itself one block at a time and never quite
// finishes — near the end it always finds more fragments.

import { inks } from './dither';
import { pageSignal } from './lifecycle';
import { every } from './loop';
import { REDRAW, type RGB } from './palette';

const COLS = 32;
const ROWS = 12;
const N = COLS * ROWS;
const BLOCK = 6;
const GAP = 1;

// 0 free, 1–4 files in the four inks, 5 system (never moves)
const kinds = (): RGB[] => [inks.paper, inks.c1, inks.c2, inks.c3, inks.c4, inks.ink];

export const defrag = (canvas: HTMLCanvasElement, status: HTMLElement) => {
	const ctx = canvas.getContext('2d')!;
	canvas.width = COLS * (BLOCK + GAP) + GAP;
	canvas.height = ROWS * (BLOCK + GAP) + GAP;

	const disk = new Uint8Array(N);
	const scatter = (from: number, to: number) => {
		for (let i = from; i < to; i++) {
			if (disk[i] === 5) continue;
			const r = Math.random();
			disk[i] = r < 0.22 ? 0 : 1 + ((r * 4) | 0) % 4;
		}
	};
	for (let i = 0; i < N; i++) disk[i] = Math.random() < 0.03 ? 5 : 0;
	scatter(0, N);

	// the sorted disk: system blocks stay put, files grouped by kind, free space last
	const goal = () => {
		const counts = [0, 0, 0, 0, 0];
		disk.forEach((k) => k !== 5 && counts[k]++);
		const order = [1, 2, 3, 4, 0].flatMap((k) => Array<number>(counts[k]).fill(k));
		const out = new Uint8Array(N);
		let j = 0;
		for (let i = 0; i < N; i++) out[i] = disk[i] === 5 ? 5 : order[j++];
		return out;
	};

	let target = goal();
	let reading = -1, writing = -1;

	const draw = () => {
		const c = kinds();
		ctx.fillStyle = `rgb(${inks.ink})`;
		ctx.fillRect(0, 0, canvas.width, canvas.height);
		for (let i = 0; i < N; i++) {
			const x = GAP + (i % COLS) * (BLOCK + GAP), y = GAP + ((i / COLS) | 0) * (BLOCK + GAP);
			const k = c[disk[i]];
			ctx.fillStyle = i === reading || i === writing ? `rgb(${inks.paper})` : `rgb(${k})`;
			ctx.fillRect(x, y, BLOCK, BLOCK);
			if (disk[i] === 5) {
				ctx.fillStyle = `rgb(${inks.paper})`;
				ctx.fillRect(x + 2, y + 2, 2, 2);
			}
		}
	};

	const step = () => {
		const i = disk.findIndex((k, n) => k !== target[n]);
		if (i < 0) return;
		let j = i + 1;
		while (j < N && (disk[j] !== target[i] || disk[j] === target[j])) j++;
		if (j >= N) j = disk.indexOf(target[i], i + 1);
		if (j < 0) return;
		[disk[i], disk[j]] = [disk[j], disk[i]];
		reading = j;
		writing = i;
	};

	const progress = () => {
		let ok = 0;
		for (let i = 0; i < N; i++) if (disk[i] === target[i]) ok++;
		return ok / N;
	};

	addEventListener(REDRAW, draw, { signal: pageSignal() });
	every(canvas, 14, () => {
		step();
		const p = progress();
		if (p > 0.985) {
			// "found more fragments"
			const at = (Math.random() * (N - 80)) | 0;
			scatter(at, at + 40 + ((Math.random() * 40) | 0));
			target = goal();
			status.textContent = 'found more fragments…';
		} else {
			status.textContent = `defragmenting… ${Math.min(99, Math.floor(p * 100))}%`;
		}
		draw();
	});
};
