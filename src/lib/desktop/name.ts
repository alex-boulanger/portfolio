// The name in negative where windows cross it. A copy of the name sits above
// every window with `mix-blend-mode: difference`, clipped to the windows'
// rectangles: over the wallpaper you only ever see the plain ink name
// underneath, over a window you see that window inverted inside the letters.

import { pageSignal } from './lifecycle';

// the double outline around each window (Window.astro's box-shadow)
const OUTLINE = 3;

export const negativeName = (screen: HTMLElement, negative: HTMLElement) => {
	const signal = pageSignal();
	let queued = 0;
	let last = '';

	const update = () => {
		queued = 0;
		if (getComputedStyle(negative).display === 'none') return;
		const origin = negative.getBoundingClientRect();
		const box = (r: DOMRect) =>
			`M${r.left - origin.left - OUTLINE} ${r.top - origin.top - OUTLINE}h${r.width + 2 * OUTLINE}v${r.height + 2 * OUTLINE}h${-(r.width + 2 * OUTLINE)}Z`;
		const path = [...screen.querySelectorAll<HTMLElement>('[data-win]')]
			// a window mid-opening is still clipped away; it joins when the animation ends.
			// an expanded app sits above the name entirely, so it's never inverted
			.filter((w) => !w.hidden && !w.classList.contains('opening') && !w.classList.contains('expanded'))
			.map((w) => w.getBoundingClientRect())
			.filter((r) => r.right > origin.left && r.left < origin.right && r.bottom > origin.top && r.top < origin.bottom)
			.map(box)
			.join('');
		if (path === last) return;
		last = path;
		// an empty path would show nothing, which is what we want
		negative.style.clipPath = path ? `path('${path}')` : 'inset(50%)';
	};

	const queue = () => (queued ||= requestAnimationFrame(update));

	// windows move by style (--dx/--dy), open and close by `hidden`, roll up and
	// finish opening by class: watch exactly those
	new MutationObserver(queue).observe(screen, {
		subtree: true,
		attributes: true,
		attributeFilter: ['style', 'hidden', 'class'],
	});
	signal.addEventListener('abort', () => cancelAnimationFrame(queued), { once: true });
	addEventListener('resize', queue, { signal });
	document.fonts.ready.then(queue);
	queue();
};
