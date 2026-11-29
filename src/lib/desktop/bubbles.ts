// Bubble wrap: press and drag across the sheet to pop. A fresh sheet arrives
// once every bubble is gone. The running count stays in this browser.

import { pageSignal } from './lifecycle';

const KEY = 'bubbles-popped';

export const bubbleWrap = (sheet: HTMLElement, counter: HTMLElement) => {
	const bubbles = [...sheet.querySelectorAll<HTMLButtonElement>('.bubble')];
	let popped = 0;
	try {
		popped = Number(localStorage.getItem(KEY)) || 0;
	} catch {
		// count starts at zero
	}
	counter.textContent = String(popped);

	let pressing = false;
	const pop = (b: HTMLButtonElement) => {
		if (b.classList.contains('popped')) return;
		b.classList.add('popped');
		b.setAttribute('aria-pressed', 'true');
		counter.textContent = String(++popped);
		try {
			localStorage.setItem(KEY, String(popped));
		} catch {
			// remembered for this visit only
		}
		if (bubbles.every((x) => x.classList.contains('popped'))) {
			setTimeout(() => {
				bubbles.forEach((x, i) =>
					setTimeout(() => {
						x.classList.remove('popped');
						x.setAttribute('aria-pressed', 'false');
					}, i * 12)
				);
			}, 700);
		}
	};

	sheet.addEventListener('pointerdown', (e) => {
		const b = (e.target as Element).closest<HTMLButtonElement>('.bubble');
		if (!b) return;
		pressing = true;
		// let the pointer slide across bubbles instead of capturing the first one
		b.releasePointerCapture?.(e.pointerId);
		pop(b);
	});
	sheet.addEventListener('pointerover', (e) => {
		const b = (e.target as Element).closest<HTMLButtonElement>('.bubble');
		if (pressing && b) pop(b);
	});
	addEventListener('pointerup', () => (pressing = false), { signal: pageSignal() });
	sheet.addEventListener('keydown', (e) => {
		const b = (e.target as Element).closest<HTMLButtonElement>('.bubble');
		if (b && (e.key === 'Enter' || e.key === ' ')) {
			e.preventDefault();
			pop(b);
		}
	});
};
