// The window manager. Windows drag by their title bar, raise on click, roll
// up on title-bar double-click, close with the box, and reopen from anything
// marked `data-opens="<id>"` (desktop icons) with classic zoom rects.
// Dropping a window on a `[data-drop]` element fires `desktop:drop` on it
// with the window as `detail` (the trash).
// Dragging on empty wallpaper draws a selection rectangle over the icons.

import { reducedMotion } from './loop';

export const DROP = 'desktop:drop';
/** Fired on window when a window is closed with its close box; `detail` is the window. */
export const CLOSED = 'desktop:closed';
/** Fired on a window after its zoom box toggled it (apps re-layout). */
export const ZOOMED = 'desktop:zoom';

const stacked = matchMedia('(max-width: 900px)');
let top = 10;
let screen: HTMLElement;
// per page: the desktop keeps its icon column clear and nudges windows into
// a slightly different pile each visit; content pages do neither
let reserveRight = 100;
let jitter = true;

type Offset = { x: number; y: number };
const offsets = new WeakMap<HTMLElement, Offset>();

const raise = (win: HTMLElement) => (win.style.zIndex = String(++top));

const place = (win: HTMLElement, o: Offset) => {
	win.style.setProperty('--dx', `${o.x}px`);
	win.style.setProperty('--dy', `${o.y}px`);
};

/** Nudges a window back inside the screen so nothing opens out of reach. */
const keepInside = (win: HTMLElement) => {
	if (stacked.matches) return;
	const o = offsets.get(win)!;
	const b = screen.getBoundingClientRect();
	const r = win.getBoundingClientRect();
	const m = 8;
	let dx = 0, dy = 0;
	if (r.right > b.right - reserveRight) dx = b.right - reserveRight - r.right;
	if (r.bottom > b.bottom - m) dy = b.bottom - m - r.bottom;
	if (r.left + dx < b.left + m) dx = b.left + m - r.left;
	if (r.top + dy < b.top + m) dy = b.top + m - r.top;
	o.x += dx;
	o.y += dy;
	place(win, o);
};

/** Five dashed outlines stepping from one rect to another. */
const zoom = (from: DOMRect, to: DOMRect) => {
	if (reducedMotion) return;
	for (let i = 1; i <= 5; i++) {
		const t = i / 5;
		const box = document.createElement('div');
		box.className = 'zoom-rect';
		Object.assign(box.style, {
			left: `${from.left + (to.left - from.left) * t}px`,
			top: `${from.top + (to.top - from.top) * t}px`,
			width: `${from.width + (to.width - from.width) * t}px`,
			height: `${from.height + (to.height - from.height) * t}px`,
		});
		setTimeout(() => document.body.append(box), i * 35);
		setTimeout(() => box.remove(), i * 35 + 90);
	}
};

export const openWindow = (win: HTMLElement, opener?: Element) => {
	const wasClosed = win.hidden;
	win.hidden = false;
	toggleShade(win, false);
	raise(win);
	if (!wasClosed) return;
	keepInside(win);
	if (stacked.matches) win.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
	else if (opener) zoom(opener.getBoundingClientRect(), win.getBoundingClientRect());
};

/** Puts a window back on its own spot (an app changing size, say). */
export const resetOffset = (win: HTMLElement) => {
	const o = offsets.get(win);
	if (!o) return;
	o.x = o.y = 0;
	place(win, o);
};

const press = (win: HTMLElement, selector: string, on: boolean) =>
	win.querySelector(`:scope > [data-drag] ${selector}`)?.setAttribute('aria-pressed', String(on));

/** Rolls a window up to its title bar, or back down. */
export const toggleShade = (win: HTMLElement, on = !win.classList.contains('shaded')) => {
	win.classList.toggle('shaded', on);
	press(win, '[data-collapse]', on);
};

/** Toggles a window between its own size and zoomed; each opens on its own spot. */
export const toggleZoom = (win: HTMLElement, on = !win.classList.contains('expanded')) => {
	win.classList.toggle('expanded', on);
	if (on) toggleShade(win, false);
	press(win, '[data-zoom]', on);
	resetOffset(win);
	raise(win);
	win.dispatchEvent(new CustomEvent(ZOOMED, { detail: on }));
};

/** Every open window except `exclude`, for apps that pick one. */
export const openWindows = (exclude?: HTMLElement) =>
	[...screen.querySelectorAll<HTMLElement>('[data-win]')].filter((w) => !w.hidden && w !== exclude);

const dropTargetAt = (x: number, y: number, dragged: HTMLElement) =>
	[...document.querySelectorAll<HTMLElement>('[data-drop]')].find((t) => {
		if (t === dragged || dragged.contains(t) || t.closest('[hidden]')) return false;
		const r = t.getBoundingClientRect();
		return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
	});

const setup = (win: HTMLElement, i: number) => {
	const o: Offset = { x: 0, y: 0 };
	offsets.set(win, o);

	if (!win.hidden && !stacked.matches) {
		// a little off its spot, so the pile is never quite the same twice
		if (jitter) {
			o.x = Math.round((Math.random() - 0.5) * 40);
			o.y = Math.round((Math.random() - 0.5) * 40);
		}
		place(win, o);
		keepInside(win);
		if (!reducedMotion) {
			win.style.animationDelay = `${120 + i * 70}ms`;
			win.classList.add('opening');
			win.addEventListener('animationend', () => win.classList.remove('opening'), { once: true });
		}
	}

	win.addEventListener('pointerdown', () => raise(win));
	win.querySelector('[data-close]')?.addEventListener('click', () => {
		if (win.classList.contains('expanded')) toggleZoom(win, false);
		win.hidden = true;
		dispatchEvent(new CustomEvent(CLOSED, { detail: win }));
	});
	win.querySelector(':scope > [data-drag] [data-collapse]')?.addEventListener('click', () => toggleShade(win));
	win.querySelector(':scope > [data-drag] [data-zoom]')?.addEventListener('click', () => toggleZoom(win));

	const bar = win.querySelector<HTMLElement>('[data-drag]')!;
	let startX = 0, startY = 0, fromX = 0, fromY = 0;
	let target: HTMLElement | undefined;
	const hover = (next?: HTMLElement) => {
		if (next === target) return;
		target?.classList.remove('drop-over');
		next?.classList.add('drop-over');
		target = next;
	};

	bar.addEventListener('pointerdown', (e) => {
		if (stacked.matches || e.button !== 0 || (e.target as Element).closest('button, a')) return;
		e.preventDefault();
		bar.setPointerCapture(e.pointerId);
		win.classList.add('dragging');
		startX = e.clientX;
		startY = e.clientY;
		fromX = o.x;
		fromY = o.y;
	});
	bar.addEventListener('pointermove', (e) => {
		if (!win.classList.contains('dragging')) return;
		o.x = fromX + e.clientX - startX;
		o.y = fromY + e.clientY - startY;
		place(win, o);
		hover(dropTargetAt(e.clientX, e.clientY, win));
	});
	const drop = () => {
		if (!win.classList.contains('dragging')) return;
		win.classList.remove('dragging');
		const into = target;
		hover(undefined);
		if (into) {
			// put it back where it was picked up, in case it comes back
			o.x = fromX;
			o.y = fromY;
			place(win, o);
			into.dispatchEvent(new CustomEvent(DROP, { detail: win }));
		}
	};
	bar.addEventListener('pointerup', drop);
	bar.addEventListener('pointercancel', drop);
	bar.addEventListener('dblclick', (e) => {
		if (!(e.target as Element).closest('button, a')) toggleShade(win);
	});
};

/** Rubber-band selection on empty wallpaper; icons it touches get selected. */
const marquee = () => {
	const icons = [...screen.querySelectorAll<HTMLElement>('[data-icon]')];
	let box: HTMLElement | null = null, x0 = 0, y0 = 0;
	screen.addEventListener('pointerdown', (e) => {
		if (e.pointerType === 'touch' || e.button !== 0) return;
		if ((e.target as Element).closest('[data-win], [data-icon]')) return;
		icons.forEach((i) => i.classList.remove('selected'));
		x0 = e.clientX;
		y0 = e.clientY;
		box = document.createElement('div');
		box.className = 'marquee';
		document.body.append(box);
		screen.setPointerCapture(e.pointerId);
	});
	screen.addEventListener('pointermove', (e) => {
		if (!box) return;
		const l = Math.min(x0, e.clientX), t = Math.min(y0, e.clientY);
		const r = Math.max(x0, e.clientX), b = Math.max(y0, e.clientY);
		Object.assign(box.style, { left: `${l}px`, top: `${t}px`, width: `${r - l}px`, height: `${b - t}px` });
		for (const icon of icons) {
			const ir = icon.getBoundingClientRect();
			icon.classList.toggle('selected', ir.left < r && ir.right > l && ir.top < b && ir.bottom > t);
		}
	});
	const end = () => {
		box?.remove();
		box = null;
	};
	screen.addEventListener('pointerup', end);
	screen.addEventListener('pointercancel', end);
};

export const windows = (root: HTMLElement, options: { jitter?: boolean; reserveRight?: number } = {}) => {
	screen = root;
	jitter = options.jitter ?? true;
	reserveRight = options.reserveRight ?? 100;
	screen.querySelectorAll<HTMLElement>('[data-win]').forEach(setup);

	document.querySelectorAll<HTMLElement>('[data-opens]').forEach((opener) =>
		opener.addEventListener('click', (e) => {
			const win = document.getElementById(opener.dataset.opens!);
			// modifier-clicks on a link still open the page itself
			if (!win || e.metaKey || e.ctrlKey || e.shiftKey) return;
			e.preventDefault();
			openWindow(win, opener);
		})
	);

	marquee();
};
