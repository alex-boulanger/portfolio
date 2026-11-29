// Desktop shortcuts, Win95 style: a grid of icons filled column by column
// from the top left. Icons drag (the selected ones drag together) and snap to
// the nearest free cell; a press that barely moves is still a click, which
// opens. Moved cells are remembered per browser until "reset desktop".
// Phones keep the CSS layout: no dragging there, touch scrolls the page.

import { pageSignal } from './lifecycle';
import { RESET } from './windows';

const KEY = 'desktop:icons';
const THRESHOLD = 4;
const stacked = matchMedia('(max-width: 900px)');

type Cell = { col: number; row: number };

const load = (): Record<string, Cell> => {
	try {
		return JSON.parse(localStorage.getItem(KEY) ?? '{}');
	} catch {
		return {};
	}
};
const save = (cells: Record<string, Cell>) => {
	try {
		localStorage.setItem(KEY, JSON.stringify(cells));
	} catch {}
};
const forget = () => {
	try {
		localStorage.removeItem(KEY);
	} catch {}
};

export const shortcuts = (grid: HTMLElement) => {
	const icons = [...grid.querySelectorAll<HTMLElement>('[data-shortcut]')];
	const at = new Map<HTMLElement, Cell>();
	let saved = load();
	// cell size and origin, read off the CSS grid so the switch to absolute
	// positions lands every icon exactly where it already is
	let cw = 0, ch = 0, x0 = 0, y0 = 0, rows = 1, cols = 1;

	const measure = () => {
		const style = getComputedStyle(grid);
		cw = parseFloat(style.getPropertyValue('--cell-w'));
		ch = parseFloat(style.getPropertyValue('--cell-h'));
		x0 = parseFloat(style.paddingLeft);
		y0 = parseFloat(style.paddingTop);
		rows = Math.max(1, Math.floor((grid.clientHeight - y0 * 2) / ch));
		cols = Math.max(1, Math.floor((grid.clientWidth - x0 * 2) / cw));
	};

	const put = (icon: HTMLElement, cell: Cell) => {
		at.set(icon, cell);
		icon.style.left = `${x0 + cell.col * cw}px`;
		icon.style.top = `${y0 + cell.row * ch}px`;
	};

	const taken = (cell: Cell, except: Set<HTMLElement>) =>
		[...at].some(([icon, c]) => !except.has(icon) && c.col === cell.col && c.row === cell.row);

	/** The free cell nearest to `want`, inside the screen. */
	const nearest = (want: Cell, except: Set<HTMLElement>): Cell => {
		const clamp = { col: Math.min(Math.max(want.col, 0), cols - 1), row: Math.min(Math.max(want.row, 0), rows - 1) };
		let best = clamp, bestD = Infinity;
		for (let col = 0; col < cols; col++)
			for (let row = 0; row < rows; row++) {
				const d = (col - clamp.col) ** 2 + (row - clamp.row) ** 2;
				if (d < bestD && !taken({ col, row }, except)) [best, bestD] = [{ col, row }, d];
			}
		return best;
	};

	/** Default column-by-column order, then remembered cells on top. */
	const arrange = () => {
		measure();
		at.clear();
		const moved = icons.filter((i) => saved[i.dataset.shortcut!]);
		const none = new Set<HTMLElement>();
		for (const icon of moved) put(icon, nearest(saved[icon.dataset.shortcut!], none));
		let n = 0;
		for (const icon of icons) {
			if (at.has(icon)) continue;
			let cell: Cell;
			do cell = { col: Math.floor(n / rows), row: n++ % rows };
			while (taken(cell, none) && n < rows * cols * 2);
			put(icon, cell);
		}
	};

	const enable = () => {
		if (stacked.matches) {
			grid.classList.remove('placed');
			icons.forEach((i) => {
				i.style.removeProperty('left');
				i.style.removeProperty('top');
			});
			return;
		}
		arrange();
		grid.classList.add('placed');
	};

	// ---------- dragging ----------
	let drag: { id: number; x: number; y: number; group: HTMLElement[]; from: Map<HTMLElement, { l: number; t: number }>; moved: boolean } | null = null;
	let justDragged = false;

	const selectOnly = (icon: HTMLElement) => icons.forEach((i) => i.classList.toggle('selected', i === icon));

	for (const icon of icons) {
		icon.addEventListener('pointerdown', (e) => {
			if (stacked.matches || e.button !== 0) return;
			if (!icon.classList.contains('selected')) selectOnly(icon);
			const group = icons.filter((i) => i.classList.contains('selected'));
			drag = {
				id: e.pointerId,
				x: e.clientX,
				y: e.clientY,
				group,
				from: new Map(group.map((i) => [i, { l: i.offsetLeft, t: i.offsetTop }])),
				moved: false,
			};
			icon.setPointerCapture(e.pointerId);
		}, { signal: pageSignal() });

		icon.addEventListener('pointermove', (e) => {
			if (!drag || drag.id !== e.pointerId) return;
			const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
			if (!drag.moved && Math.hypot(dx, dy) < THRESHOLD) return;
			drag.moved = true;
			grid.classList.add('dragging');
			for (const i of drag.group) {
				const f = drag.from.get(i)!;
				i.style.left = `${f.l + dx}px`;
				i.style.top = `${f.t + dy}px`;
			}
		}, { signal: pageSignal() });

		const drop = (e: PointerEvent) => {
			if (!drag || drag.id !== e.pointerId) return;
			const { group, moved } = drag;
			drag = null;
			grid.classList.remove('dragging');
			if (!moved) return;
			justDragged = true;
			const moving = new Set(group);
			// the icon under the pointer first, so it gets the cell it was dropped on
			for (const i of [icon, ...group.filter((g) => g !== icon)]) {
				const cell = nearest({ col: Math.round((i.offsetLeft - x0) / cw), row: Math.round((i.offsetTop - y0) / ch) }, moving);
				moving.delete(i);
				put(i, cell);
				saved[i.dataset.shortcut!] = cell;
			}
			save(saved);
		};
		icon.addEventListener('pointerup', drop, { signal: pageSignal() });
		icon.addEventListener('pointercancel', drop, { signal: pageSignal() });

		// a drag is not a click: swallow the one the browser sends after it,
		// before the window manager's opener sees it
		icon.addEventListener('click', (e) => {
			if (!justDragged) return;
			justDragged = false;
			e.preventDefault();
			e.stopImmediatePropagation();
		}, { capture: true, signal: pageSignal() });
		icon.addEventListener('dragstart', (e) => e.preventDefault(), { signal: pageSignal() });
	}

	// clicking empty wallpaper drops the selection (the marquee handles drags)
	grid.parentElement?.addEventListener('pointerdown', (e) => {
		if (!(e.target as Element).closest('[data-shortcut]')) icons.forEach((i) => i.classList.remove('selected'));
	}, { signal: pageSignal() });

	addEventListener(RESET, () => {
		saved = {};
		forget();
		enable();
	}, { signal: pageSignal() });
	addEventListener('resize', enable, { signal: pageSignal() });
	enable();
};
