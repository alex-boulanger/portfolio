import { bayerThreshold, BAYER_SIZE } from './bayer';
import { smoothNoise2D } from './smoothNoise';

// The sample sheet was drawn and its motion tuned on an 800 px tall line.
// Everything scales from there, so the print can match the screen's pixels.
const TUNED = 800;

// The print is one long ribbon set as lines of text on a 4:5 page: three
// lines of 2.5:1 and two thin gaps of paper fill it exactly.
export const LINES = 3;

function lines(height: number) {
	const row = Math.round(height * .32);
	const gap = Math.floor((height - LINES * row) / (LINES - 1));
	return { row, gap };
}

function surface(width: number, height: number) {
	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	return canvas.getContext('2d', { alpha: false })!;
}

function smooth(ctx: CanvasRenderingContext2D) {
	ctx.imageSmoothingEnabled = true;
	ctx.imageSmoothingQuality = 'high';
}

// One line of the sample sheet, as wide as a line of the print.
export function poster(width: number, height: number) {
	const ctx = surface(width, height);
	const s = height / TUNED;
	const face = getComputedStyle(document.documentElement).getPropertyValue('--sans');
	ctx.font = `500 ${400 * s}px ${face}`;
	ctx.lineJoin = 'round';
	ctx.lineWidth = 12 * s;
	ctx.letterSpacing = `${-24 * s}px`;

	function row(text: string, from: number, to: number, paper: string, ink: string) {
		const y = Math.round(from * s);
		const h = Math.round(to * s) - y;
		ctx.fillStyle = paper;
		ctx.fillRect(0, y, width, h);
		const m = ctx.measureText(text);
		ctx.save();
		ctx.translate(32 * s, y + h * .9);
		ctx.scale((width - 76 * s) / m.width, h * .8 / m.actualBoundingBoxAscent);
		ctx.fillStyle = ctx.strokeStyle = ink;
		ctx.strokeText(text, 0, 0);
		ctx.fillText(text, 0, 0);
		ctx.restore();
	}

	row('PAPER JAM', 0, 180, '#ff4725', '#100f0d');
	row('PAPER JAM', 180, 625, '#1523d8', '#fff4dc');
	row('PAPER JAM', 625, TUNED, '#100f0d', '#ffcc13');
	return ctx.canvas;
}

// Move the same sheet behind both the source preview and the initial print.
// The wobble repeats once per `period` columns. ctx.fillStyle must be a
// pattern of the sheet.
export function feed(ctx: CanvasRenderingContext2D, sheet: HTMLCanvasElement, offset: number, x: number, width: number, period: number) {
	const s = sheet.height / TUNED;
	const t = offset * 2 * Math.PI / period;
	const slip = s * (45 * Math.sin(3 * t) + 17 * Math.sin(7 * t));
	const lift = s * (70 * Math.sin(2 * t) + 42 * Math.sin(5 * t + .8) + 9 * Math.sin(15 * t));
	const left = Math.round(offset + slip - width / 2);
	const top = Math.round(lift);
	ctx.save();
	ctx.translate(x - left, -top);
	ctx.fillRect(left, top, width, sheet.height);
	ctx.restore();
}

// A hand that keeps nudging the scan line: its speed drifts through zero, so
// it slows, stops, turns back, and bounces off the edges of the screen.
export function wanderer(seed = Math.random() * 1000) {
	let heading = 1;
	return (position: number, seconds: number, now: number) => {
		const t = now / 1000;
		const speed = .45 * smoothNoise2D(t / 2.5, seed) + .15 * smoothNoise2D(t / .6, seed + 31);
		let next = position + heading * speed * seconds;
		if (next < .01 || next > .99) {
			heading = -heading;
			next = next < .01 ? .02 - next : 1.98 - next;
		}
		return Math.min(.99, Math.max(.01, next));
	};
}

// Ordered dither in place. `column` gives the Bayer column of each x, so the
// pattern can follow the paper instead of the canvas.
function threshold(image: ImageData, column: (x: number) => number, grain: number) {
	const { data, width, height } = image;
	const columns = Array.from({ length: width }, (_, x) => column(x) % BAYER_SIZE);
	for (let y = 0, i = 0; y < height; y++) {
		const row = Math.floor(y / grain);
		for (let x = 0; x < width; x++, i += 4) {
			const light = .299 * data[i] + .587 * data[i + 1] + .114 * data[i + 2];
			data[i] = data[i + 1] = data[i + 2] = light > bayerThreshold(columns[x], row) * 255 ? 255 : 0;
		}
	}
}

// The ribbon lives in a ring buffer, written in a circle, so a frame only
// samples and dithers the new columns.
export function scanner(output: HTMLCanvasElement) {
	const print = output.getContext('2d')!;
	let width = output.width;
	let length = LINES * width;
	let { row, gap } = lines(output.height);
	let color = surface(length, row);
	let mono = surface(length, row);
	// Which column of the endless ribbon sits at each x of the ring, so the
	// dither stays glued to the paper as it moves, with no seam at the wrap.
	let stamp = new Float64Array(length);
	let written = 0;
	let head = 0;
	let dither = false;
	// One dither cell per CSS pixel: the same grain on every screen.
	let grain = 1;

	function photocopy(x: number, n: number) {
		const image = color.getImageData(x, 0, n, row);
		threshold(image, c => Math.floor(stamp[x + c] / grain), grain);
		mono.putImageData(image, x, 0);
	}

	// Copy the ring out in reading order, oldest first.
	function unroll(ctx: CanvasRenderingContext2D, ring: HTMLCanvasElement) {
		ctx.drawImage(ring, -head, 0);
		if (head) ctx.drawImage(ring, length - head, 0);
	}

	// Set the ribbon as lines, one pixel of ring to one pixel of screen. The
	// gaps are never drawn: the page shows through.
	function show() {
		const ring = dither ? mono.canvas : color.canvas;
		for (let i = 0; i < LINES; i++) {
			const start = (head + i * width) % length;
			const first = Math.min(width, length - start);
			const y = i * (row + gap);
			print.drawImage(ring, start, 0, first, row, 0, y, first, row);
			if (first < width) print.drawImage(ring, 0, 0, width - first, row, first, y, width - first, row);
		}
	}

	function restamp() {
		head = 0;
		stamp.forEach((_, x) => stamp[x] = x);
		written = length;
	}

	return {
		get length() { return length; },
		get row() { return row; },
		// Match the page to the screen's own pixels. The old print is stretched
		// to the new size; the next pass of the slit sharpens it again.
		resize(w: number, h: number, cell: number) {
			if (w === output.width && h === output.height && cell === grain) return false;
			const old = surface(length, row);
			unroll(old, color.canvas);
			output.width = width = w;
			output.height = h;
			({ row, gap } = lines(h));
			length = LINES * w;
			color = surface(length, row);
			mono = surface(length, row);
			smooth(color);
			color.drawImage(old.canvas, 0, 0, length, row);
			stamp = new Float64Array(length);
			grain = cell;
			restamp();
			if (dither) photocopy(0, length);
			show();
			return true;
		},
		seed(sheet: HTMLCanvasElement) {
			color.fillStyle = color.createPattern(sheet, 'repeat')!;
			for (let x = 0; x < length; x++) feed(color, sheet, x, x, 1, length);
			restamp();
			if (dither) photocopy(0, length);
			show();
		},
		monochrome(on: boolean) {
			dither = on;
			if (on) photocopy(0, length);
			show();
		},
		// Sample one column per step, sliding the slit from one position to the
		// next, so a fast hand draws a smooth smear rather than a staircase.
		scan(source: HTMLVideoElement | HTMLCanvasElement, from: number, to: number, columns: number) {
			const w = source instanceof HTMLVideoElement ? source.videoWidth : source.width;
			const h = source instanceof HTMLVideoElement ? source.videoHeight : source.height;
			columns = Math.min(columns, length);
			const start = head;
			for (let i = 1; i <= columns;) {
				const x = Math.round((w - 1) * (from + (to - from) * i / columns));
				// A slit that holds still prints the same column: stretch it.
				const n = from === to ? Math.min(columns - i + 1, length - head) : 1;
				color.drawImage(source, x, 0, 1, h, head, 0, n, row);
				for (let k = 0; k < n; k++) stamp[head + k] = written++;
				head = (head + n) % length;
				i += n;
			}
			if (dither) {
				const first = Math.min(columns, length - start);
				photocopy(start, first);
				if (columns > first) photocopy(0, columns - first);
			}
			show();
		},
		// The same page at post size, set and dithered afresh at that size
		// rather than resampled from the screen.
		post(ctx: CanvasRenderingContext2D) {
			const { width: w, height: h } = ctx.canvas;
			const page = lines(h);
			const ribbon = surface(length, row);
			unroll(ribbon, color.canvas);
			smooth(ctx);
			const cell = Math.max(1, Math.round(grain * w / width));
			for (let i = 0; i < LINES; i++) {
				const y = i * (page.row + page.gap);
				ctx.drawImage(ribbon.canvas, i * width, 0, width, row, 0, y, w, page.row);
				if (!dither) continue;
				const image = ctx.getImageData(0, y, w, page.row);
				threshold(image, x => Math.floor(x / cell), cell);
				ctx.putImageData(image, 0, y);
			}
			return ctx.canvas;
		},
	};
}
