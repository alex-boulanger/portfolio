// Minesweeper on an 8×8 board, the size of the Bayer matrix. The first click
// is always safe. Losing floods the board in Bayer order; winning runs the
// desktop through every palette.

import { bayer } from './patterns';
import { pageSignal } from './lifecycle';
import { reducedMotion } from './loop';
import { PALETTES, currentPalette, setPalette } from './palette';

const SIZE = 8;
const MINES = 10;
const FLOOD_ORDER = bayer(8); // cell i floods at step FLOOD_ORDER[i]

const neighbours = (i: number) => {
	const x = i % SIZE, y = (i / SIZE) | 0, out: number[] = [];
	for (let j = -1; j <= 1; j++)
		for (let k = -1; k <= 1; k++) {
			const nx = x + k, ny = y + j;
			if ((k || j) && nx >= 0 && ny >= 0 && nx < SIZE && ny < SIZE) out.push(ny * SIZE + nx);
		}
	return out;
};

export const minesweeper = (root: HTMLElement) => {
	const board = root.querySelector<HTMLElement>('[data-board]')!;
	const minesLeft = root.querySelector<HTMLElement>('[data-mines]')!;
	const timer = root.querySelector<HTMLElement>('[data-time]')!;
	const face = root.querySelector<HTMLButtonElement>('[data-face]')!;

	const cells = Array.from({ length: SIZE * SIZE }, (_, i) => {
		const b = document.createElement('button');
		b.type = 'button';
		b.className = 'cell';
		b.dataset.i = String(i);
		b.setAttribute('aria-label', `row ${((i / SIZE) | 0) + 1}, column ${(i % SIZE) + 1}`);
		board.append(b);
		return b;
	});

	let mines = new Set<number>();
	let open = new Set<number>();
	let flags = new Set<number>();
	let over = false;
	let seconds = 0;
	let ticking = 0;
	const timeouts: number[] = [];

	const lcd = (n: number) => String(Math.max(-99, Math.min(999, n))).padStart(3, '0');
	const count = (i: number) => neighbours(i).filter((n) => mines.has(n)).length;

	const render = () => {
		cells.forEach((cell, i) => {
			const isOpen = open.has(i);
			cell.classList.toggle('open', isOpen);
			cell.classList.toggle('flag', flags.has(i) && !isOpen);
			const n = isOpen && !mines.has(i) ? count(i) : 0;
			cell.dataset.n = String(n);
			cell.textContent = flags.has(i) && !isOpen ? '⚑' : isOpen && mines.has(i) ? '●' : n ? String(n) : '';
		});
		minesLeft.textContent = lcd(MINES - flags.size);
		timer.textContent = lcd(seconds);
	};

	const stopClock = () => clearInterval(ticking);

	const reset = () => {
		stopClock();
		timeouts.splice(0).forEach(clearTimeout);
		mines = new Set();
		open = new Set();
		flags = new Set();
		over = false;
		seconds = 0;
		face.textContent = ':)';
		cells.forEach((c) => c.classList.remove('flood', 'boom'));
		render();
	};

	const layMines = (safe: number) => {
		const keepClear = new Set([safe, ...neighbours(safe)]);
		while (mines.size < MINES) {
			const i = (Math.random() * SIZE * SIZE) | 0;
			if (!keepClear.has(i)) mines.add(i);
		}
		ticking = window.setInterval(() => {
			seconds++;
			timer.textContent = lcd(seconds);
		}, 1000);
	};

	const lose = (hit: number) => {
		over = true;
		stopClock();
		face.textContent = 'x(';
		mines.forEach((m) => open.add(m));
		cells[hit].classList.add('boom');
		render();
		// ink the rest of the board in the order the 8×8 matrix fills
		cells.forEach((cell, i) => {
			if (mines.has(i) || open.has(i)) return;
			const at = reducedMotion ? 0 : FLOOD_ORDER[i] * 22;
			timeouts.push(window.setTimeout(() => cell.classList.add('flood'), at));
		});
	};

	const win = () => {
		over = true;
		stopClock();
		face.textContent = 'B)';
		mines.forEach((m) => flags.add(m));
		render();
		if (reducedMotion) return;
		const home = currentPalette();
		const parade = [...PALETTES, ...PALETTES].map((p) => p.id);
		parade.forEach((id, k) => timeouts.push(window.setTimeout(() => setPalette(id), k * 220)));
		timeouts.push(window.setTimeout(() => setPalette(home), parade.length * 220));
	};

	const reveal = (i: number) => {
		if (over || flags.has(i) || open.has(i)) return;
		if (!mines.size) layMines(i);
		if (mines.has(i)) return lose(i);
		// flood-fill through empty cells
		const queue = [i];
		while (queue.length) {
			const c = queue.pop()!;
			if (open.has(c) || flags.has(c)) continue;
			open.add(c);
			if (count(c) === 0) queue.push(...neighbours(c).filter((n) => !open.has(n)));
		}
		render();
		if (open.size === SIZE * SIZE - MINES) win();
	};

	const toggleFlag = (i: number) => {
		if (over || open.has(i)) return;
		flags.has(i) ? flags.delete(i) : flags.add(i);
		render();
	};

	// mouse: click reveals, right-click flags. touch: long-press flags. keyboard: F flags.
	let pressTimer = 0, longPressed = false;
	board.addEventListener('click', (e) => {
		const cell = (e.target as Element).closest<HTMLElement>('.cell');
		if (!cell) return;
		if (longPressed) return void (longPressed = false);
		reveal(Number(cell.dataset.i));
	});
	board.addEventListener('contextmenu', (e) => {
		const cell = (e.target as Element).closest<HTMLElement>('.cell');
		if (!cell) return;
		e.preventDefault();
		toggleFlag(Number(cell.dataset.i));
	});
	board.addEventListener('pointerdown', (e) => {
		const cell = (e.target as Element).closest<HTMLElement>('.cell');
		if (!cell || over) return;
		if (e.button === 0) face.textContent = ':o';
		if (e.pointerType !== 'touch') return;
		longPressed = false;
		pressTimer = window.setTimeout(() => {
			longPressed = true;
			toggleFlag(Number(cell.dataset.i));
		}, 450);
	});
	const release = () => {
		clearTimeout(pressTimer);
		if (!over) face.textContent = ':)';
	};
	board.addEventListener('pointerup', release);
	board.addEventListener('pointercancel', release);
	board.addEventListener('pointerleave', release);
	board.addEventListener('keydown', (e) => {
		const cell = (e.target as Element).closest<HTMLElement>('.cell');
		if (cell && e.key.toLowerCase() === 'f') toggleFlag(Number(cell.dataset.i));
	});
	face.addEventListener('click', reset);
	pageSignal().addEventListener('abort', () => {
		stopClock();
		timeouts.splice(0).forEach(clearTimeout);
	});

	reset();
};
