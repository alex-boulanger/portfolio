// One requestAnimationFrame for everything on the desktop. Each task runs at
// its own rate and pauses while its element is offscreen.

export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

type Task = { el: Element; interval: number; last: number; visible: boolean; run: (seconds: number) => void };

let tasks: Task[] = [];
const observer = new IntersectionObserver((entries) => {
	for (const entry of entries) for (const task of (entry.target as any).__tasks as Task[]) task.visible = entry.isIntersecting;
});

let running = false;
const frame = (now: number) => {
	// the client router removes pages without telling us; drop their tasks
	if (tasks.some((t) => !t.el.isConnected)) tasks = tasks.filter((t) => t.el.isConnected);
	for (const task of tasks) {
		if (task.visible && now - task.last >= task.interval) {
			task.last = now;
			task.run(now / 1000);
		}
	}
	requestAnimationFrame(frame);
};

/** Runs `run` at `fps` while `el` is on screen. With reduced motion it runs once. */
export const every = (el: Element, fps: number, run: (seconds: number) => void) => {
	run(0);
	if (reducedMotion) return;
	const task: Task = { el, interval: 1000 / fps, last: 0, visible: true, run };
	((el as any).__tasks ??= []).push(task);
	observer.observe(el);
	tasks.push(task);
	if (!running) {
		running = true;
		requestAnimationFrame(frame);
	}
};
