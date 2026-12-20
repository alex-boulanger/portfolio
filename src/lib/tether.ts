export type Point = { x: number; y: number };
type Lobe = Point & { radius: number; pull: number };
type Flight = Point & { scale: number; progress: number; vx: number; vy: number };

const vertex = `#version 300 es
out vec2 uv;
void main() {
	gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.);
	uv = gl_Position.xy * vec2(.5, -.5) + .5;
}`;

const fragment = `#version 300 es
precision highp float;
in vec2 uv;
uniform vec2 viewport, size, origin, motion;
uniform vec3 desktop, ink;
uniform float time, scale, progress;
uniform vec4 lobes[64];
uniform int count;
uniform sampler2D glyphs;
out vec4 color;

vec2 waves(vec2 p) {
	return .24 * sin(1.75 * p.yx + time + 1.18 * sin(1.12 * p - .8 * time))
		+ .09 * sin(2.8 * p.yx - .7 * time + vec2(.1, 2.1));
}

void main() {
	vec2 pixel = uv * viewport;
	vec2 offset = pixel - size * .5;
	vec2 p = (offset - origin) / scale;
	// Stretch along the direction of travel and compress across it.
	p = p * (1. + .5 * dot(motion, motion)) - motion * dot(p, motion);
	// All posters sample one surface in desktop coordinates, independent of the junction.
	vec2 q = p;
	if (progress < 1.) q += (1. - progress) * waves(p);
	if (progress > 0.) q += progress * waves((desktop.xy + offset) / desktop.z) * desktop.z / scale;

	float d = 100.;
	for (int i = 0; i < count; i++) {
		vec4 tip = lobes[i];
		float len2 = dot(tip.xy, tip.xy);
		float u = clamp(dot(q, tip.xy) / max(len2, .0001), 0., 1.);
		float root = mix(tip.z, .51, smoothstep(0., 2., len2));
		float r = mix(root, tip.z, smoothstep(0., 1., u));
		float edge = length(q - tip.xy * u) - r * tip.w + (1. - tip.w);
		float overlap = max(.85 - abs(d - edge), 0.);
		d = min(d, edge) - overlap * overlap / (4. * .85);
	}
	if (count == 0 || progress < 1.) {
		float angle = atan(p.y, p.x);
		d = length(q) - mix(1. + .14 * cos(3. * angle + time), .86, progress);
	}

	float aa = max(.0001, .6 * fwidth(d));
	float fill = 1. - smoothstep(-aa, aa, d);
	if (count > 0) {
		// Reverse the numeral where it crosses the blob.
		float em = min(size.y * 1.1, size.x * .82);
		vec2 pad = min(size.x, size.y) * vec2(.02, .05);
		vec2 atlas = vec2(textureSize(glyphs, 0));
		float number = texture(glyphs, (pixel - pad) / em * atlas.y / atlas).a;
		fill = mix(number, 1. - number, fill);
	}
	color = vec4(ink, 1.) * fill;
}`;

export function createTether(canvas: HTMLCanvasElement, unit: number) {
	const gl = canvas.getContext('webgl2', { antialias: false });
	if (!gl) return null;
	const program = gl.createProgram()!;
	for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
		const shader = gl.createShader(kind)!;
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader)!);
		gl.attachShader(program, shader);
		gl.deleteShader(shader);
	}
	gl.linkProgram(program);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program)!);
	gl.useProgram(program);
	const uniform = (name: string) => gl.getUniformLocation(program, name);
	const viewport = uniform('viewport');
	const size = uniform('size');
	const origin = uniform('origin');
	const desktop = uniform('desktop');
	const motion = uniform('motion');
	const scale = uniform('scale');
	const progress = uniform('progress');
	const time = uniform('time');
	const count = uniform('count');
	const lobes = uniform('lobes[0]');
	const ink = uniform('ink');
	const setInk = (hex: string) => {
		gl.uniform3fv(ink, [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255));
	};

	// A single transparent texture can be sampled at any poster size.
	gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

	const setNumber = (label: string) => {
		const type = document.createElement('canvas');
		type.width = 1024;
		type.height = 768;
		const ctx = type.getContext('2d')!;
		ctx.font = `500 ${type.height}px ${getComputedStyle(canvas).fontFamily}`;
		ctx.letterSpacing = `${-type.height * .085}px`;
		ctx.fillText(label, 0, type.height * .76);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, type);
		gl.generateMipmap(gl.TEXTURE_2D);
	};

	const resize = (width: number, height: number) => {
		const ratio = Math.min(devicePixelRatio, 2);
		canvas.width = Math.round(width * ratio);
		canvas.height = Math.round(height * ratio);
		gl.viewport(0, 0, canvas.width, canvas.height);
	};

	const draw = (
		seconds: number, width: number, height: number, points: Lobe[],
		current?: Point & Pick<Window, 'innerWidth' | 'innerHeight'>, flight?: Flight,
	) => {
		const radius = flight?.scale ?? (points.length ? unit : Math.min(width, height) * .31);
		let x = 0, y = 0, total = 0;
		for (const p of points) {
			x += p.x * p.pull;
			y += p.y * p.pull;
			total += p.pull;
		}
		if (total > 0) {
			x /= total;
			y /= total;
		}
		gl.uniform2f(viewport, width, height);
		gl.uniform2f(size, current?.innerWidth ?? width, current?.innerHeight ?? height);
		gl.uniform2f(origin, flight?.x ?? x, flight?.y ?? y);
		if (current || flight) gl.uniform3f(desktop,
			current?.x ?? screenX + outerWidth / 2, current?.y ?? screenY + outerHeight - innerHeight / 2, unit);
		gl.uniform2f(motion, flight?.vx ?? 0, flight?.vy ?? 0);
		gl.uniform1f(scale, radius);
		gl.uniform1f(progress, flight?.progress ?? (points.length ? 1 : 0));
		gl.uniform1f(time, seconds);
		gl.uniform1i(count, points.length);
		if (points.length) gl.uniform4fv(lobes, points.flatMap(p => [
			(p.x - x) * p.pull / radius, (p.y - y) * p.pull / radius, p.radius / radius, p.pull,
		]));
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	};

	return { resize, setInk, setNumber, draw };
}
