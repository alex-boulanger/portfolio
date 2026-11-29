// bryce.exe: moody 90s 3D scenes, ray-marched on the CPU and printed into
// the palette with ordered dithering (or left smooth). Three seeds pick the
// terrain, the mood and the objects; the render is progressive, coarse
// blocks first, like Bryce.

import { inks, th, valueNoise } from './dither';
import type { RGB } from './palette';

// ---------------- scene ----------------
type Shape = 'sphere' | 'box' | 'torus' | 'crystal' | 'pillar';
type Material = 'chrome' | 'matte' | 'glow';
type Thing = { shape: Shape; material: Material; x: number; y: number; z: number; r: number; spin: number; tint: RGB };

export type Terrain = 'ridges' | 'mesas' | 'dunes' | 'islands' | 'checker';
export type Mood = 'dusk' | 'night' | 'haze' | 'toxic';

/** A scene is three independently seeded parts, so any of them can be kept while the rest rerolls. */
export type Seeds = { terrain: number; mood: number; objects: number };
export const PARTS = ['terrain', 'mood', 'objects'] as const;

const hex = (n: number) => n.toString(16).padStart(4, '0');
/** Short, shareable id: terrain-mood-objects, four hex digits each. */
export const sceneId = (s: Seeds) => `${hex(s.terrain)}-${hex(s.mood)}-${hex(s.objects)}`;
export const randomSeed = () => (Math.random() * 0x10000) | 0;

/**
 * `palette`: everything comes from the site palette, made for the dither.
 * `bryce`: saturated 90s Bryce colours, with the palette's clash ink (c3) as
 * the one accent, made for smooth true colour.
 */
export type Style = 'palette' | 'bryce';

type Look = { top: RGB; mid: RGB; horizon: RGB; sun: RGB; low: RGB; high: RGB; rock: RGB; deep: RGB; snow: RGB; checker: [RGB, RGB]; rim: RGB; star: RGB };

const hexRgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
// the four Bryce looks, one per mood: sunset, night, classic blue, alien
const BRYCE_HEX = {
	dusk: { top: '#24114a', mid: '#a1307a', horizon: '#ff8a3c', sun: '#ffe7a8', low: '#3b1c2e', high: '#c4643c', rock: '#22101c', deep: '#1a0e33', snow: '#ffd9c0' },
	night: { top: '#02040f', mid: '#0b1d46', horizon: '#3d5c92', sun: '#f4f1e4', low: '#0d1a2b', high: '#4b6b8c', rock: '#060b15', deep: '#030a1c', snow: '#c9d6ea' },
	haze: { top: '#163a9f', mid: '#3a84da', horizon: '#c2e8f5', sun: '#fff7da', low: '#86572f', high: '#e6cfa2', rock: '#43301f', deep: '#0b2f5e', snow: '#ffffff' },
	toxic: { top: '#032c2c', mid: '#0f8a78', horizon: '#c9ff5c', sun: '#f5ffd4', low: '#4a1550', high: '#d2489c', rock: '#22082a', deep: '#06293a', snow: '#f2ffe0' },
};
const brycelook = (mood: keyof typeof BRYCE_HEX): Look => {
	const h = BRYCE_HEX[mood];
	return {
		top: hexRgb(h.top), mid: hexRgb(h.mid), horizon: hexRgb(h.horizon), sun: hexRgb(h.sun),
		low: hexRgb(h.low), high: hexRgb(h.high), rock: hexRgb(h.rock), deep: hexRgb(h.deep), snow: hexRgb(h.snow),
		checker: [hexRgb('#141418'), hexRgb('#eeeeea')],
		rim: hexRgb('#0a0a12'),
		star: hexRgb('#ffffff'),
	};
};

export type Scene = {
	seeds: Seeds;
	style: Style;
	terrain: Terrain;
	mood: Mood;
	water: number | null;
	things: Thing[];
	sun: [number, number, number];
	sunSize: number;
	haze: number;
	yaw: number;
	pitch: number;
	dist: number;
	height: (x: number, z: number) => number;
	colours: Look & { ambient: RGB; accent: RGB };
};

const mulberry = (a: number) => () => {
	a |= 0;
	a = (a + 0x6d2b79f5) | 0;
	let t = Math.imul(a ^ (a >>> 15), 1 | a);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const smooth = (a: number, b: number, x: number) => {
	const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
};

export const makeScene = (seeds: Seeds, style: Style = 'palette'): Scene => {
	const generator = (seed: number) => {
		const rnd = mulberry(seed);
		return { rnd, pick: <T,>(xs: readonly T[]) => xs[(rnd() * xs.length) | 0] };
	};

	// ---- terrain part: the ground and the water
	const T = generator(seeds.terrain * 3 + 1);
	const terrain = T.pick(['ridges', 'ridges', 'mesas', 'dunes', 'islands', 'checker'] as const);
	const n1 = valueNoise(seeds.terrain), n2 = valueNoise(seeds.terrain + 1);
	// a little below the clearing, so the objects stand on dry land
	const water = terrain === 'islands' || (terrain === 'ridges' && T.rnd() < 0.4) ? -0.35 : null;

	const raw = (x: number, z: number): number => {
		switch (terrain) {
			case 'ridges': {
				const r = 1 - Math.abs(2 * n1(x * 0.11, z * 0.11) - 1);
				return 4.6 * r * r + 0.7 * n2(x * 0.45, z * 0.45) - 1.4;
			}
			case 'mesas': {
				const t = n1(x * 0.09, z * 0.09) * 5.5;
				const f = t - Math.floor(t);
				return (Math.floor(t) + smooth(0.82, 1, f)) * 0.95 - 2.1 + 0.08 * n2(x, z);
			}
			case 'dunes': {
				const v = n1(x * 0.12, z * 0.35);
				return 1.6 * v * v + 0.25 * Math.sin(x * 0.9 + n2(x * 0.2, z * 0.2) * 6) - 0.5;
			}
			case 'islands':
				return 3.2 * n1(x * 0.13, z * 0.13) - 1.75 + 0.3 * n2(x * 0.6, z * 0.6);
			case 'checker':
				// a flat floor with a ring of far mountains
				return Math.max(0, Math.hypot(x, z) - 22) * 0.35 * n1(x * 0.08, z * 0.08);
		}
	};
	// keep a flat clearing in the middle for the objects
	const height = (x: number, z: number) => {
		const d = Math.hypot(x, z);
		return terrain === 'checker' ? raw(x, z) : raw(x, z) * smooth(3, 9, d);
	};

	// ---- objects part: the things, and the camera that frames them
	const O = generator(seeds.objects * 3 + 2);
	const { paper, ink, c1, c2, c3, c4 } = inks;
	const yaw = O.rnd() * Math.PI * 2;
	// low and close: Bryce shots look up at their objects
	const pitch = 0.05 + O.rnd() * 0.15;
	const dist = 5 + O.rnd() * 2;
	const shapes = ['sphere', 'sphere', 'box', 'torus', 'crystal', 'pillar'] as const;
	const things: Thing[] = [];
	const count = terrain === 'checker' ? 1 + ((O.rnd() * 3) | 0) : (O.rnd() * 4.2) | 0;
	for (let i = 0; i < count; i++) {
		const shape = i === 0 && terrain === 'checker' ? 'sphere' : O.pick(shapes);
		const r = 0.8 + O.rnd() * 0.8;
		const floating = O.rnd() < 0.45;
		const x = (O.rnd() - 0.5) * 4, z = (O.rnd() - 0.5) * 4;
		const ground = Math.max(height(x, z), 0);
		things.push({
			shape,
			material: shape === 'sphere' || O.rnd() < 0.35 ? 'chrome' : O.rnd() < 0.25 ? 'glow' : 'matte',
			x, z,
			y: ground + (shape === 'pillar' ? r * 1.6 : r) + (floating ? 0.6 + O.rnd() * 1.6 : 0),
			r,
			spin: O.rnd() * Math.PI,
			// bryce style: every coloured object wears the palette's accent
			tint: style === 'bryce' ? (O.rnd(), c3) : O.pick([c1, c2, c3, c4]),
		});
	}

	// ---- mood part: sky, sun and air. in palette style the colours come from
	// the live palette, so the dither lands on its inks
	const M = generator(seeds.mood * 3 + 3);
	const mood = M.pick(['dusk', 'dusk', 'night', 'haze', 'toxic'] as const);
	const sky = {
		dusk: { top: mix(ink, c2, 0.45), horizon: mix(c1, c3, 0.5), sun: mix(paper, c1, 0.4) },
		night: { top: ink, horizon: mix(ink, c2, 0.55), sun: paper },
		haze: { top: c2, horizon: paper, sun: paper },
		toxic: { top: mix(ink, c4, 0.5), horizon: c1, sun: c3 },
	}[mood];
	const look: Look =
		style === 'bryce'
			? brycelook(mood)
			: {
					...sky,
					mid: mix(sky.top, sky.horizon, 0.5),
					low: terrain === 'dunes' || terrain === 'mesas' ? mix(c3, c1, 0.5) : c4,
					high: terrain === 'mesas' ? c3 : terrain === 'dunes' ? c1 : mix(c4, paper, 0.5),
					rock: mix(ink, c4, 0.35),
					deep: mix(ink, c2, 0.35),
					snow: paper,
					checker: [ink, paper],
					rim: ink,
					star: paper,
				};
	const elevation = mood === 'haze' ? 0.25 + M.rnd() * 0.35 : 0.04 + M.rnd() * 0.22;
	// the sun sits ahead of the camera, a little to one side: backlit and moody
	const az = yaw + Math.PI + (M.rnd() - 0.5) * 1.2;
	const sun: [number, number, number] = [Math.sin(az) * Math.cos(elevation), Math.sin(elevation), Math.cos(az) * Math.cos(elevation)];

	return {
		seeds,
		style,
		terrain,
		mood,
		water,
		things,
		sun,
		sunSize: mood === 'haze' ? 0.06 : 0.035 + M.rnd() * 0.05,
		// bryce skies stay clear: half the haze
		haze: (mood === 'haze' ? 0.06 : mood === 'night' ? 0.025 : 0.035) * (style === 'bryce' ? 0.5 : 1),
		yaw,
		pitch,
		dist,
		height,
		colours: { ...look, ambient: mix(look.top, look.horizon, 0.5), accent: c3 },
	};
};

// ---------------- signed distances ----------------
const rotY = (x: number, z: number, a: number): [number, number] => {
	const c = Math.cos(a), s = Math.sin(a);
	return [x * c - z * s, x * s + z * c];
};

const sdThing = (t: Thing, px: number, py: number, pz: number) => {
	let x = px - t.x, y = py - t.y, z = pz - t.z;
	[x, z] = rotY(x, z, t.spin);
	switch (t.shape) {
		case 'sphere':
			return Math.hypot(x, y, z) - t.r;
		case 'box': {
			const b = t.r * 0.8;
			const qx = Math.abs(x) - b, qy = Math.abs(y) - b, qz = Math.abs(z) - b;
			return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - 0.04;
		}
		case 'torus': {
			// stood on its edge, like it's rolling
			const q = Math.hypot(x, y) - t.r * 0.8;
			return Math.hypot(q, z) - t.r * 0.28;
		}
		case 'crystal':
			return (Math.abs(x) + Math.abs(y) * 0.6 + Math.abs(z) - t.r) * 0.55;
		case 'pillar': {
			const dx = Math.hypot(x, z) - t.r * 0.45, dy = Math.abs(y) - t.r * 1.6;
			return Math.min(Math.max(dx, dy), 0) + Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
		}
	}
};

// ---------------- tracing ----------------
type Hit = { kind: 'sky' | 'terrain' | 'water' | 'thing'; t: number; x: number; y: number; z: number; thing?: Thing };
const MAX_T = 60;

const trace = (s: Scene, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): Hit => {
	let t = 0.05;
	for (let i = 0; i < 140 && t < MAX_T; i++) {
		const x = ox + dx * t, y = oy + dy * t, z = oz + dz * t;
		let d = (y - s.height(x, z)) * 0.45, kind: Hit['kind'] = 'terrain', thing: Thing | undefined;
		if (s.water !== null && y - s.water < d) (d = y - s.water), (kind = 'water');
		for (const th of s.things) {
			const e = sdThing(th, x, y, z);
			if (e < d) (d = e), (kind = 'thing'), (thing = th);
		}
		if (d < 0.0015 * t + 0.0005) return { kind, t, x, y, z, thing };
		t += Math.max(d, 0.004 * t);
	}
	return { kind: 'sky', t: MAX_T, x: 0, y: 0, z: 0 };
};

const shadow = (s: Scene, x: number, y: number, z: number) => {
	const [lx, ly, lz] = s.sun;
	let res = 1, t = 0.08;
	for (let i = 0; i < 28 && t < 18; i++) {
		const px = x + lx * t, py = y + ly * t, pz = z + lz * t;
		let d = (py - s.height(px, pz)) * 0.45;
		for (const th of s.things) d = Math.min(d, sdThing(th, px, py, pz));
		if (d < 0.001) return 0.15;
		res = Math.min(res, (10 * d) / t);
		t += Math.max(d, 0.06);
	}
	return 0.15 + 0.85 * Math.min(1, res);
};

const sky = (s: Scene, dx: number, dy: number, dz: number): RGB => {
	const c = s.colours;
	const sd = dx * s.sun[0] + dy * s.sun[1] + dz * s.sun[2];
	if (sd > Math.cos(s.sunSize)) return c.sun;
	let col: RGB;
	if (s.style === 'bryce') {
		// three stops: a bright band at the horizon, a saturated middle, a deep zenith
		const up = Math.max(0, dy);
		col = up < 0.22 ? mix(c.horizon, c.mid, up / 0.22) : mix(c.mid, c.top, Math.pow((up - 0.22) / 0.78, 0.7));
		// the horizon glows hardest under the sun, and the sun blooms
		const toward = Math.max(0, sd);
		col = mix(col, c.horizon, Math.pow(toward, 3) * Math.exp(-up * 7) * 0.7);
		col = mix(col, c.sun, Math.pow(toward, 10) * 0.45 + Math.pow(toward, 90) * 0.5);
	} else {
		col = mix(c.horizon, c.top, Math.pow(Math.max(0, dy), 0.55));
		col = mix(col, c.sun, Math.pow(Math.max(0, sd), 24) * 0.6);
	}
	if (s.mood === 'night' && dy > 0.02) {
		const h = Math.sin(Math.floor(dx * 320) * 12.9898 + Math.floor(dy * 320) * 78.233 + Math.floor(dz * 320) * 37.719) * 43758.5453;
		if (h - Math.floor(h) > 0.996) return c.star;
	}
	return col;
};

const thingNormal = (th: Thing, x: number, y: number, z: number) => {
	const e = 0.002;
	const nx = sdThing(th, x + e, y, z) - sdThing(th, x - e, y, z);
	const ny = sdThing(th, x, y + e, z) - sdThing(th, x, y - e, z);
	const nz = sdThing(th, x, y, z + e) - sdThing(th, x, y, z - e);
	const l = Math.hypot(nx, ny, nz) || 1;
	return [nx / l, ny / l, nz / l];
};

const shade = (s: Scene, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, depth: number): RGB => {
	const h = trace(s, ox, oy, oz, dx, dy, dz);
	if (h.kind === 'sky') return sky(s, dx, dy, dz);
	const c = s.colours;
	const [lx, ly, lz] = s.sun;
	let nx = 0, ny = 1, nz = 0;
	let col: RGB;

	const reflect = (): RGB => {
		const dn = dx * nx + dy * ny + dz * nz;
		const rx = dx - 2 * dn * nx, ry = dy - 2 * dn * ny, rz = dz - 2 * dn * nz;
		return depth < 1 ? shade(s, h.x + nx * 0.01, h.y + ny * 0.01, h.z + nz * 0.01, rx, ry, rz, depth + 1) : sky(s, rx, ry, rz);
	};
	const light = (base: RGB) => {
		const diff = Math.max(0, nx * lx + ny * ly + nz * lz) * shadow(s, h.x + nx * 0.02, h.y + ny * 0.02, h.z + nz * 0.02);
		if (s.style === 'bryce') {
			// a warm key from the sun, cool fill from the sky's middle colour
			return base.map((v, i) => (v / 255) * (c.sun[i] * diff * 1.15 + c.mid[i] * 0.45 + 18)) as RGB;
		}
		return mix(mix(base, c.ambient, 0.35), mix(base, c.sun, 0.25), diff).map((v, i) => v * (0.5 + 0.5 * diff) + c.ambient[i] * 0.15) as RGB;
	};

	if (h.kind === 'terrain') {
		const e = 0.02 + h.t * 0.002;
		const gx = s.height(h.x + e, h.z) - s.height(h.x - e, h.z);
		const gz = s.height(h.x, h.z + e) - s.height(h.x, h.z - e);
		const l = Math.hypot(gx, 2 * e, gz);
		(nx = -gx / l), (ny = (2 * e) / l), (nz = -gz / l);
		if (s.terrain === 'checker' && Math.hypot(h.x, h.z) < 22) {
			col = c.checker[(Math.floor(h.x * 0.8) + Math.floor(h.z * 0.8)) & 1];
			col = light(col);
		} else {
			let base = mix(c.low, c.high, smooth(-0.5, 3, h.y));
			if (ny < 0.72) base = mix(base, c.rock, 0.7);
			if (s.terrain === 'ridges' && h.y > 2.4 && ny > 0.75) base = c.snow;
			col = light(base);
		}
	} else if (h.kind === 'water') {
		const fres = 0.25 + 0.75 * Math.pow(1 - Math.max(0, -dy), 4);
		col = mix(c.deep, reflect(), fres);
	} else {
		const th = h.thing!;
		[nx, ny, nz] = thingNormal(th, h.x, h.y, h.z);
		const bryce = s.style === 'bryce';
		if (th.material === 'glow') col = mix(th.tint, bryce ? [255, 255, 255] : inks.paper, bryce ? 0.25 : 0.35);
		else if (th.material === 'chrome') {
			const r = reflect();
			const dn = dx * nx + dy * ny + dz * nz;
			const spec = Math.pow(Math.max(0, (dx - 2 * dn * nx) * lx + (dy - 2 * dn * ny) * ly + (dz - 2 * dn * nz) * lz), bryce ? 90 : 60);
			// bryce chrome is a mirror with a hard hotspot, barely tinted
			col = bryce ? mix(mix(r, th.tint, 0.08), [255, 255, 255], Math.min(1, spec * 1.4)) : mix(mix(r, th.tint, 0.15), c.sun, spec);
		} else col = light(th.tint);
		const facing = Math.abs(dx * nx + dy * ny + dz * nz);
		col = mix(c.rim, col, 0.35 + 0.65 * Math.pow(facing, 0.5));
	}
	// haze toward the horizon colour
	return mix(col, c.horizon, 1 - Math.exp(-h.t * s.haze));
};

// ---------------- rendering ----------------
const nearest = (r: number, g: number, b: number, palette: RGB[]) => {
	let best = palette[0], bd = Infinity;
	for (const p of palette) {
		const d = (p[0] - r) ** 2 * 0.3 + (p[1] - g) ** 2 * 0.59 + (p[2] - b) ** 2 * 0.11;
		if (d < bd) (bd = d), (best = p);
	}
	return best;
};

export type Camera = { yaw: number; pitch: number; dist: number };

/**
 * Renders `scene` into `canvas` at its current size, progressively: 8px
 * blocks, then 4, 2, 1. Time-sliced so the page stays responsive. Returns a
 * cancel function. `onProgress(pass, of, fraction)`, then `onDone()`.
 * `dither: false` skips the palette quantisation for smooth, graded true
 * colour; `aa` > 1 adds a refine pass that supersamples edges aa×aa.
 */
export const render = (
	canvas: HTMLCanvasElement,
	scene: Scene,
	camera: Camera,
	{
		onProgress,
		onDone,
		passes = [8, 4, 2, 1],
		dither = true,
		aa = 1,
	}: { onProgress?: (pass: number, of: number, f: number) => void; onDone?: () => void; passes?: number[]; dither?: boolean; aa?: number } = {}
) => {
	const ctx = canvas.getContext('2d')!;
	const w = canvas.width, h = canvas.height;
	const image = ctx.createImageData(w, h);
	const data = image.data;
	const palette: RGB[] = [inks.paper, inks.ink, inks.c1, inks.c2, inks.c3, inks.c4];

	// camera basis
	const tx = 0, ty = 1.1, tz = 0;
	const cp = Math.cos(camera.pitch);
	let ox = tx + Math.sin(camera.yaw) * cp * camera.dist;
	let oy = ty + Math.sin(camera.pitch) * camera.dist;
	let oz = tz + Math.cos(camera.yaw) * cp * camera.dist;
	oy = Math.max(oy, scene.height(ox, oz) + 0.6, (scene.water ?? -9) + 0.4);
	let fx = tx - ox, fy = ty - oy, fz = tz - oz;
	const fl = Math.hypot(fx, fy, fz);
	(fx /= fl), (fy /= fl), (fz /= fl);
	let rx = -fz, rz = fx;
	const rl = Math.hypot(rx, rz);
	(rx /= rl), (rz /= rl);
	const ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
	const fov = 0.62, aspect = w / h;

	const ray = (px: number, py: number) => {
		const u = (px / w) * 2 - 1, v = (py / h) * 2 - 1;
		let dx = fx + rx * u * fov * aspect - ux * v * fov;
		let dy = fy - uy * v * fov;
		let dz = fz + rz * u * fov * aspect - uz * v * fov;
		const l = Math.hypot(dx, dy, dz);
		(dx /= l), (dy /= l), (dz /= l);
		return shade(scene, ox, oy, oz, dx, dy, dz, 0);
	};
	// an aa×aa grid of rays across one pixel, averaged
	const supersample = (x: number, y: number): RGB => {
		const sum: RGB = [0, 0, 0];
		for (let j = 0; j < aa; j++)
			for (let i = 0; i < aa; i++) {
				const c = ray(x + (i + 0.5) / aa, y + (j + 0.5) / aa);
				sum[0] += c[0];
				sum[1] += c[1];
				sum[2] += c[2];
			}
		return [sum[0] / (aa * aa), sum[1] / (aa * aa), sum[2] / (aa * aa)];
	};

	// smooth output gets a finish: a gentle S-curve and a soft vignette
	const grade = (col: RGB, i: number, j: number): RGB => {
		const u = i / w - 0.5, v = j / h - 0.5;
		const vignette = 1 - 0.42 * (u * u + v * v) * 2;
		return col.map((c) => {
			const x = Math.min(1, Math.max(0, c / 255));
			const curved = x * x * (3 - 2 * x);
			return (x + (curved - x) * 0.45) * 255 * vignette;
		}) as RGB;
	};

	const SPREAD = 64;
	const put = (x: number, y: number, col: RGB, block: number) => {
		for (let j = y; j < Math.min(h, y + block); j++)
			for (let i = x; i < Math.min(w, x + block); i++) {
				let p = col;
				if (dither) {
					const d = (th(i, j) - 0.5) * SPREAD;
					p = nearest(col[0] + d, col[1] + d, col[2] + d, palette);
				} else p = grade(col, i, j);
				const o = (j * w + i) * 4;
				data[o] = p[0];
				data[o + 1] = p[1];
				data[o + 2] = p[2];
				data[o + 3] = 255;
			}
	};

	// with aa > 1, the first pass keeps every one-ray colour, then a refine
	// pass supersamples only the pixels that differ sharply from a neighbour
	const raw = aa > 1 ? new Float32Array(w * h * 3) : null;
	const EDGE = 26;
	const isEdge = (i: number) => {
		const x = i % w, y = (i / w) | 0;
		const differs = (k: number) =>
			Math.abs(raw![i * 3] - raw![k * 3]) > EDGE || Math.abs(raw![i * 3 + 1] - raw![k * 3 + 1]) > EDGE || Math.abs(raw![i * 3 + 2] - raw![k * 3 + 2]) > EDGE;
		return (x + 1 < w && differs(i + 1)) || (y + 1 < h && differs(i + w)) || (x > 0 && differs(i - 1)) || (y > 0 && differs(i - w));
	};

	let pass = 0, x = 0, y = 0, raf = 0, cancelled = false, refine = 0;
	const steps = passes.length + (raw ? 1 : 0);
	const total = (b: number) => Math.ceil(w / b) * Math.ceil(h / b);
	let done = 0;
	const work = () => {
		const until = performance.now() + 12;
		while (pass < passes.length && performance.now() < until) {
			const b = passes[pass];
			for (let k = 0; k < 64 && y < h; k++) {
				// samples already taken by a coarser pass keep their value
				const prev = pass ? passes[pass - 1] : 0;
				if (!(prev && x % prev === 0 && y % prev === 0)) {
					const col = ray(x + 0.5, y + 0.5);
					if (raw) raw.set(col, (y * w + x) * 3);
					put(x, y, col, b);
				}
				done++;
				x += b;
				if (x >= w) (x = 0), (y += b);
			}
			if (y >= h) {
				pass++;
				(x = 0), (y = 0), (done = 0);
			}
		}
		while (raw && pass >= passes.length && refine < w * h && performance.now() < until) {
			for (let k = 0; k < 256 && refine < w * h; k++, refine++) {
				if (isEdge(refine)) put(refine % w, (refine / w) | 0, supersample(refine % w, (refine / w) | 0), 1);
			}
		}
		ctx.putImageData(image, 0, 0);
		if (pass < passes.length) onProgress?.(pass + 1, steps, done / total(passes[pass]));
		else if (raw && refine < w * h) onProgress?.(steps, steps, refine / (w * h));
		else return onDone?.();
		if (!cancelled) raf = requestAnimationFrame(work);
	};
	raf = requestAnimationFrame(work);
	return () => {
		cancelled = true;
		cancelAnimationFrame(raf);
	};
};
