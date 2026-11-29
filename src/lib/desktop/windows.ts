// The window manager. Windows drag by their title bar, raise on click, zoom
// on title-bar double-click, and reopen from the Start menu's programs, their
// taskbar button, or anything marked `data-opens="<id>"` (desktop icons), with
// classic zoom rects.
// Dropping a window on a `[data-drop]` element fires `desktop:drop` on it
// with the window as `detail` (the trash).
// Dragging on empty wallpaper draws a selection rectangle over the icons.

import { reducedMotion } from './loop';
import { pageSignal } from './lifecycle';

export const DROP = 'desktop:drop';
/** Global lifecycle events; close/open carry the window as `detail`. */
export const CLOSED = 'desktop:closed';
export const OPENED = 'desktop:opened';
export const RESET = 'desktop:reset';
/** Fired on a window after its zoom box toggled it (apps re-layout). */
export const ZOOMED = 'desktop:zoom';

const stacked = matchMedia('(max-width: 900px)');
let top = 10;
let screen: HTMLElement;
// per page: the desktop nudges windows into a slightly different pile each visit
let jitter = true;
let syncTaskbar = () => {};

type Offset = { x: number; y: number };
const offsets = new WeakMap<HTMLElement, Offset>();

const raise = (win: HTMLElement) => {
	screen.querySelectorAll<HTMLElement>('[data-win]').forEach((w) => w.dataset.active = String(w === win));
	win.style.zIndex = String(++top + (win.classList.contains('expanded') ? 6000 : 0));
	syncTaskbar();
};

const place = (win: HTMLElement, o: Offset) => {
	win.style.setProperty('--dx', `${o.x}px`);
	win.style.setProperty('--dy', `${o.y}px`);
};

/** Nudges a window back inside the screen so nothing opens out of reach. */
const keepInside = (win: HTMLElement) => {
	if (stacked.matches || win.hidden || win.classList.contains('expanded')) return;
	const o = offsets.get(win)!;
	const b = screen.getBoundingClientRect();
	const r = win.getBoundingClientRect();
	const m = 8;
	let dx = 0, dy = 0;
	if (r.right > b.right - m) dx = b.right - m - r.right;
	const bottom = screen.matches('[data-screen]') ? Math.min(b.bottom, innerHeight) - 16 : b.bottom - m;
	if (r.bottom > bottom) dy = bottom - r.bottom;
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
	win.dataset.windowState = 'open';
	raise(win);
	dispatchEvent(new CustomEvent(OPENED, { detail: win }));
	keepInside(win);
	win.focus({ preventScroll: true });
	if (stacked.matches && !win.classList.contains('expanded')) win.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
	else if (wasClosed && opener) zoom(opener.getBoundingClientRect(), win.getBoundingClientRect());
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

/** CSS ignores the saved drag offset while maximized, preserving it for restore. */
export const toggleZoom = (win: HTMLElement, on = !win.classList.contains('expanded')) => {
	win.classList.toggle('expanded', on);
	press(win, '[data-zoom]', on);
	const button = win.querySelector<HTMLElement>(':scope > [data-drag] [data-zoom]');
	if (button) {
		const label = `${on ? 'Restore' : 'Maximize'} ${win.dataset.windowTitle}`;
		button.setAttribute('aria-label', label);
		button.title = label;
		button.querySelector('span')!.textContent = on ? '↙' : '↗';
	}
	if (!on) keepInside(win);
	raise(win);
	win.dispatchEvent(new CustomEvent(ZOOMED, { detail: on }));
};

const hideWindow = (win: HTMLElement, state: 'closed' | 'minimized') => {
	if (state === 'closed' && win.classList.contains('expanded')) toggleZoom(win, false);
	win.dataset.windowState = state;
	win.dataset.active = 'false';
	win.hidden = true;
	syncTaskbar();
	// a minimized window keeps its taskbar button (desktop only); else back to Start
	const task = state === 'minimized' ? document.querySelector<HTMLElement>(`[data-task="${win.id}"]`) : null;
	(task?.checkVisibility() ? task : document.querySelector<HTMLElement>('[data-start-menu] summary'))?.focus({ preventScroll: true });
	const status = document.querySelector('[data-window-status]');
	if (status) status.textContent = `${win.dataset.windowTitle} ${state}. Reopen from the ${task?.checkVisibility() ? 'taskbar' : 'Start menu'}.`;
	if (state === 'closed') dispatchEvent(new CustomEvent(CLOSED, { detail: win }));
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
	win.addEventListener('focusin', () => raise(win));
	win.querySelector('[data-close]')?.addEventListener('click', () => hideWindow(win, 'closed'));
	win.querySelector(':scope > [data-drag] [data-minimize]')?.addEventListener('click', () => hideWindow(win, 'minimized'));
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
		if (stacked.matches || win.classList.contains('expanded') || e.button !== 0 || (e.target as Element).closest('button, a')) return;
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
		keepInside(win);
	};
	bar.addEventListener('pointerup', drop);
	bar.addEventListener('pointercancel', drop);
	bar.addEventListener('dblclick', (e) => {
		if (!(e.target as Element).closest('button, a') && win.querySelector('[data-zoom]')) toggleZoom(win);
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

const taskButton = (win: HTMLElement, attr: 'opens' | 'task', size: number) => {
	const button = document.createElement('button');
	button.type = 'button';
	button.dataset[attr] = win.id;
	button.className = attr === 'opens' ? 'item' : '';
	button.setAttribute('aria-controls', win.id);
	const img = document.createElement('img');
	img.src = win.dataset.windowIcon ?? '';
	img.alt = '';
	img.width = img.height = size;
	const label = document.createElement('span');
	label.textContent = win.dataset.windowTitle ?? win.id;
	button.append(img, label);
	return button;
};

export const windows = (root: HTMLElement, options: { jitter?: boolean } = {}) => {
	screen = root;
	top = 10;
	syncTaskbar = () => {};
	jitter = options.jitter ?? true;
	const all = [...screen.querySelectorAll<HTMLElement>('[data-win]')];
	const initiallyClosed = new Set(all.filter((win) => win.hidden));
	all.forEach((win, i) => {
		win.dataset.windowState = win.hidden ? 'closed' : 'open';
		setup(win, i);
	});

	const menu = document.querySelector<HTMLDetailsElement>('[data-start-menu]');
	const programs = menu?.querySelector<HTMLElement>('[data-programs]');
	const list = menu?.querySelector('[data-app-list]');
	const tasks = document.querySelector('[data-task-list]');
	const state = (win: HTMLElement) => (win.hidden ? (win.dataset.windowState === 'minimized' ? 'minimized' : 'closed') : 'open');
	const active = (win: HTMLElement) => !win.hidden && win.dataset.active === 'true';
	if (list) {
		list.replaceChildren(...all.map((win) => {
			const li = document.createElement('li');
			li.append(taskButton(win, 'opens', 16));
			return li;
		}));
		if (programs) programs.hidden = !all.length;
	}
	if (tasks) {
		tasks.replaceChildren(...all.map((win) => {
			const li = document.createElement('li');
			const button = taskButton(win, 'task', 16);
			// Win95: the active window's button minimizes it, any other brings it up
			button.addEventListener('click', () => {
				if (win.hidden) openWindow(win, button);
				else if (active(win)) hideWindow(win, 'minimized');
				else {
					raise(win);
					win.focus({ preventScroll: true });
				}
			});
			li.append(button);
			return li;
		}));
	}
	syncTaskbar = () => {
		list?.querySelectorAll<HTMLButtonElement>('button').forEach((button, i) => {
			const win = all[i];
			const s = state(win);
			button.dataset.state = s;
			button.setAttribute('aria-expanded', String(!win.hidden));
			const label = `${win.dataset.windowTitle}, ${s}. ${s === 'open' ? 'Focus' : 'Open'} window`;
			button.setAttribute('aria-label', label);
			button.title = label;
		});
		tasks?.querySelectorAll<HTMLButtonElement>('button').forEach((button, i) => {
			const win = all[i];
			const s = state(win);
			button.parentElement!.hidden = s === 'closed';
			button.setAttribute('aria-pressed', String(active(win)));
			button.setAttribute('aria-label', `${win.dataset.windowTitle}, ${s}`);
		});
	};
	if (menu) menu.dataset.ready = 'true';
	syncTaskbar();
	// Trash also changes visibility; observe it without coupling the two apps.
	const observer = new MutationObserver(syncTaskbar);
	all.forEach((win) => observer.observe(win, { attributes: true, attributeFilter: ['hidden'] }));
	pageSignal().addEventListener('abort', () => observer.disconnect(), { once: true });

	document.querySelector('[data-reset-desktop]')?.addEventListener('click', () => {
		if (menu) menu.open = false;
		all.forEach((win) => {
			if (win.classList.contains('expanded')) toggleZoom(win, false);
			resetOffset(win);
			win.hidden = initiallyClosed.has(win);
			win.dataset.windowState = win.hidden ? 'closed' : 'open';
			win.dataset.active = 'false';
			win.style.removeProperty('z-index');
			keepInside(win);
		});
		syncTaskbar();
		dispatchEvent(new Event(RESET));
		const status = document.querySelector('[data-window-status]');
		if (status) status.textContent = 'Desktop layout reset.';
		menu?.querySelector<HTMLElement>('summary')?.focus();
	}, { signal: pageSignal() });
	addEventListener('resize', () => all.forEach(keepInside), { signal: pageSignal() });
	// (the Start menu takes Escape first, in the taskbar)
	document.addEventListener('keydown', (event) => {
		if (event.key !== 'Escape') return;
		const expanded = all.filter((w) => !w.hidden && w.classList.contains('expanded')).sort((a, b) => Number(b.style.zIndex) - Number(a.style.zIndex))[0];
		if (expanded) {
			toggleZoom(expanded, false);
			expanded.querySelector<HTMLButtonElement>('[data-zoom]')?.focus({ preventScroll: true });
		}
	}, { signal: pageSignal() });

	document.querySelectorAll<HTMLElement>('[data-opens]').forEach((opener) =>
		opener.addEventListener('click', (e) => {
			const win = document.getElementById(opener.dataset.opens!);
			// modifier-clicks on a link still open the page itself
			if (!win || e.metaKey || e.ctrlKey || e.shiftKey) return;
			e.preventDefault();
			if (menu) menu.open = false;
			openWindow(win, opener);
		}, { signal: pageSignal() })
	);

	marquee();
};
