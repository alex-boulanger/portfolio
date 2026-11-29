// The desktop wallpaper: three plates of drifting value noise, each a 1-bit
// ordered dither, multiplied onto paper and slightly misregistered. The
// pointer acts as a light that clears the ink.

import { inks, th, valueNoise } from './dither';
import { REDRAW, type Ink } from './palette';

type Plate = { ink: Ink; scale: number; drift: [number, number]; bias: number; gain: number; offset: [number, number] };

const PLATES: Plate[] = [
	{ ink: 'c2', scale: 0.0075, drift: [0.05, 0.02], bias: -0.04, gain: 3.4, offset: [0, 0] },
	{ ink: 'c3', scale: 0.006, drift: [-0.04, 0.035], bias: -0.1, gain: 3.6, offset: [3, 1] },
	{ ink: 'c1', scale: 0.005, drift: [0.02, -0.03], bias: -0.02, gain: 3, offset: [-1, 3] },
];

/** CSS pixels per wallpaper cell. Anything printed "into" the wallpaper uses it too. */
export const wallpaperCell = () => (innerWidth < 900 ? 4 : 3);

export const wallpaper = (canvas: HTMLCanvasElement, host: HTMLElement) => {
	const ctx = canvas.getContext('2d')!;
	const noises = PLATES.map((_, i) => valueNoise(1234 + i * 77));
	const cell = wallpaperCell;
	let w = 1, h = 1, image = ctx.createImageData(1, 1), now = 0;

	const resize = () => {
		w = Math.max(1, Math.ceil(host.clientWidth / cell()));
		h = Math.max(1, Math.ceil(host.clientHeight / cell()));
		canvas.width = w;
		canvas.height = h;
		image = ctx.createImageData(w, h);
	};

	const light = { x: 0.5, y: 0.5, on: false };
	const target = { x: 0.5, y: 0.5 };
	// the wallpaper sits behind everything, so it listens to the whole window
	addEventListener('pointermove', (e) => {
		const r = host.getBoundingClientRect();
		target.x = (e.clientX - r.left) / r.width;
		target.y = (e.clientY - r.top) / r.height;
		if (!light.on) Object.assign(light, target, { on: true });
	});
	document.addEventListener('pointerout', (e) => {
		if (!e.relatedTarget) light.on = false;
	});

	const draw = (t: number) => {
		now = t;
		light.x += (target.x - light.x) * 0.08;
		light.y += (target.y - light.y) * 0.08;
		const data = image.data, px = [0, 0, 0];
		const lx = light.x * w, ly = light.y * h, radius = Math.max(w, h) * 0.22;
		for (let y = 0; y < h; y++)
			for (let x = 0; x < w; x++) {
				px[0] = inks.paper[0];
				px[1] = inks.paper[1];
				px[2] = inks.paper[2];
				const l = light.on ? Math.max(0, 1 - Math.hypot(x - lx, (y - ly) * 1.1) / radius) : 0;
				for (let k = 0; k < PLATES.length; k++) {
					const p = PLATES[k], sx = x + p.offset[0], sy = y + p.offset[1];
					let v = 0.5 + (noises[k](sx * p.scale + t * p.drift[0], sy * p.scale + t * p.drift[1]) - 0.5 + p.bias) * p.gain;
					v += (y / h - 0.5) * 0.2 - l * l * 1.6;
					if (v > th(sx, sy)) {
						const c = inks[p.ink];
						px[0] = (px[0] * c[0]) / 255;
						px[1] = (px[1] * c[1]) / 255;
						px[2] = (px[2] * c[2]) / 255;
					}
				}
				const i = (y * w + x) * 4;
				data[i] = px[0];
				data[i + 1] = px[1];
				data[i + 2] = px[2];
				data[i + 3] = 255;
			}
		ctx.putImageData(image, 0, 0);
	};

	resize();
	new ResizeObserver(resize).observe(host);
	addEventListener(REDRAW, () => draw(now));
	return draw;
};
