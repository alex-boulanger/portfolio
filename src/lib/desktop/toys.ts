// Small things on the desktop: the menubar clock, the writing terminal and
// cycling Modulartype words.

import { pageInterval } from './lifecycle';
import { reducedMotion } from './loop';

/** Cycles the comma-separated words in `data-words`, for this page only. */
export const cycleWords = (el: HTMLElement, ms = 1400) => {
	const words = el.dataset.words!.split(',');
	let i = 0;
	if (!reducedMotion) pageInterval(() => (el.textContent = words[++i % words.length]), ms);
};

/** Types the prompt once the terminal is on screen, then reveals the listing. */
export const terminal = (el: HTMLElement) => {
	const typed = el.querySelector<HTMLElement>('[data-typed]')!;
	const command = typed.dataset.typed!;
	const reveal = () => el.classList.add('listed');
	if (reducedMotion) {
		typed.textContent = command;
		return reveal();
	}
	const run = () => {
		let n = 0;
		const key = () => {
			typed.textContent = command.slice(0, ++n);
			if (n < command.length) setTimeout(key, 45 + Math.random() * 70);
			else setTimeout(reveal, 200);
		};
		key();
	};
	const seen = new IntersectionObserver(([entry]) => {
		if (!entry.isIntersecting) return;
		seen.disconnect();
		run();
	});
	seen.observe(el);
};

export const clock = (el: HTMLElement) => {
	const tick = () =>
		(el.textContent = new Date().toLocaleTimeString('en-GB', { timeZone: 'Europe/Brussels', hour: '2-digit', minute: '2-digit' }));
	tick();
	setInterval(tick, 10_000);
};
