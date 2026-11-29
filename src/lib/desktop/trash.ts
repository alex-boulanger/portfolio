// Trash: windows dropped on the icon, or closed with their close box, end up
// here. "put back" reopens one; "empty" forgets them (a reload brings them back).

import { pageSignal } from './lifecycle';
import { CLOSED, DROP, OPENED, RESET, openWindow } from './windows';

export const trash = (icon: HTMLElement, win: HTMLElement) => {
	const list = win.querySelector<HTMLElement>('[data-trash-list]')!;
	const empty = win.querySelector<HTMLButtonElement>('[data-empty]')!;
	let items: HTMLElement[] = [];

	const render = () => {
		// a window reopened from its desktop icon is no longer in the trash
		items = items.filter((w) => w.hidden);
		list.replaceChildren(
			...items.map((w) => {
				const li = document.createElement('li');
				const name = document.createElement('span');
				name.textContent = w.querySelector('h2')?.textContent ?? w.id;
				const back = document.createElement('button');
				back.type = 'button';
				back.className = 'button';
				back.textContent = 'put back';
				back.addEventListener('click', () => {
					items = items.filter((x) => x !== w);
					render();
					openWindow(w, back);
				});
				li.append(name, back);
				return li;
			})
		);
		list.dataset.empty = String(!items.length);
		const full = items.length > 0;
		icon.classList.toggle('full', full);
		const src = (full ? icon.dataset.fullSrc : icon.dataset.emptySrc) ?? '';
		const img = icon.querySelector('img');
		if (img && src && img.getAttribute('src') !== src) {
			img.src = src;
			icon.querySelector<HTMLElement>('.glyph')?.style.setProperty('--src', `url(${src})`);
		}
		empty.disabled = !items.length;
	};

	const add = (w: HTMLElement) => {
		if (w === win) return;
		w.dataset.windowState = 'closed';
		w.dataset.active = 'false';
		w.hidden = true;
		if (!items.includes(w)) items.push(w);
		render();
	};

	icon.addEventListener(DROP, (e) => add((e as CustomEvent<HTMLElement>).detail));
	icon.addEventListener('click', render);
	addEventListener(CLOSED, (e) => add((e as CustomEvent<HTMLElement>).detail), { signal: pageSignal() });
	addEventListener(OPENED, render, { signal: pageSignal() });
	addEventListener(RESET, () => {
		items = [];
		render();
	}, { signal: pageSignal() });
	empty.addEventListener('click', () => {
		items = [];
		render();
	});
	render();
};
