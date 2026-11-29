// Page lifecycle under Astro's client router. Bundled scripts run once per
// visit, but pages come and go: setup goes in onPage(), and anything that
// outlives its elements (window listeners, timers) takes pageSignal(), which
// is aborted when the router swaps the page out.

let controller = new AbortController();

document.addEventListener('astro:before-swap', () => {
	controller.abort();
	controller = new AbortController();
});

/** Aborted when the current page is swapped out. */
export const pageSignal = () => controller.signal;

/** Runs `setup` on every page load, including the first. */
export const onPage = (setup: () => void) => document.addEventListener('astro:page-load', setup);

/** setInterval that stops when the page goes away. */
export const pageInterval = (fn: () => void, ms: number) => {
	const id = setInterval(fn, ms);
	pageSignal().addEventListener('abort', () => clearInterval(id), { once: true });
	return id;
};
