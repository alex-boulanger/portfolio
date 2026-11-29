// Scratch card: a dithered foil over a prize. Scratch past half and the rest
// falls away. The prize is never useful.

import { inks, th, valueNoise } from './dither';
import { pageSignal } from './lifecycle';
import { REDRAW } from './palette';

const PRIZES = [
	'a nice day',
	'one (1) pixel',
	'nothing, but well scratched',
	'three seconds of fame',
	'this sentence',
	'a free scroll',
	'the feeling of winning',
	'another card',
];

const W = 72;
const H = 36;

export const scratchCard = (card: HTMLElement) => {
	const foil = card.querySelector<HTMLCanvasElement>('[data-foil]')!;
	const prize = card.querySelector<HTMLElement>('[data-prize]')!;
	const again = card.querySelector<HTMLButtonElement>('[data-again]')!;
	const ctx = foil.getContext('2d')!;
	foil.width = W;
	foil.height = H;

	const noise = valueNoise(42);
	let scratched = new Uint8Array(W * H);
	let done = false;

	const paintFoil = () => {
		const image = ctx.createImageData(W, H), d = image.data;
		for (let y = 0; y < H; y++)
			for (let x = 0; x < W; x++) {
				const i = y * W + x;
				if (scratched[i]) continue;
				const v = noise(x * 0.08, y * 0.12) * 0.7 + (x / W) * 0.3;
				const c = v > th(x, y) + 0.15 ? inks.c3 : inks.ink;
				d[i * 4] = c[0];
				d[i * 4 + 1] = c[1];
				d[i * 4 + 2] = c[2];
				d[i * 4 + 3] = 255;
			}
		ctx.putImageData(image, 0, 0);
	};

	const deal = () => {
		scratched = new Uint8Array(W * H);
		done = false;
		prize.textContent = `you won: ${PRIZES[(Math.random() * PRIZES.length) | 0]}`;
		card.classList.remove('revealed');
		again.hidden = true;
		paintFoil();
	};

	let last: [number, number] | null = null;
	const at = (e: PointerEvent): [number, number] => {
		const r = foil.getBoundingClientRect();
		return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
	};
	const scrape = (cx: number, cy: number) => {
		const r = 3;
		for (let y = Math.floor(cy - r); y <= cy + r; y++)
			for (let x = Math.floor(cx - r); x <= cx + r; x++)
				if (x >= 0 && y >= 0 && x < W && y < H && Math.hypot(x - cx, y - cy) <= r) scratched[y * W + x] = 1;
	};
	const check = () => {
		const share = scratched.reduce((n, v) => n + v, 0) / (W * H);
		if (share > 0.5 && !done) {
			done = true;
			scratched.fill(1);
			card.classList.add('revealed');
			again.hidden = false;
		}
		paintFoil();
	};

	foil.addEventListener('pointerdown', (e) => {
		foil.setPointerCapture(e.pointerId);
		last = at(e);
		scrape(...last);
		check();
	});
	foil.addEventListener('pointermove', (e) => {
		if (!last) return;
		const [x, y] = at(e);
		const steps = Math.max(1, Math.ceil(Math.hypot(x - last[0], y - last[1])));
		for (let s = 1; s <= steps; s++) scrape(last[0] + ((x - last[0]) * s) / steps, last[1] + ((y - last[1]) * s) / steps);
		last = [x, y];
		check();
	});
	const lift = () => (last = null);
	foil.addEventListener('pointerup', lift);
	foil.addEventListener('pointercancel', lift);
	again.addEventListener('click', deal);
	addEventListener(REDRAW, paintFoil, { signal: pageSignal() });

	deal();
};
