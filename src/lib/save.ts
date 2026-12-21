// Social posts are 4:5. Exporting at the platforms' own size means they never
// resample the image, which would soften it and beat against any dither.
export const POST_WIDTH = 1080;
export const POST_HEIGHT = 1350;

// On a phone, hand the picture to the share sheet (straight to a post or a
// message); on a computer, download it.
const sharesFiles = (() => {
	try {
		return matchMedia('(pointer: coarse)').matches
			&& !!navigator.canShare?.({ files: [new File([], 'test.png', { type: 'image/png' })] });
	} catch {
		return false;
	}
})();

export const saveLabel = sharesFiles ? 'share ↗' : 'save png ↓';

const two = (n: number) => String(n).padStart(2, '0');

function timestamp(date = new Date()) {
	const day = `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
	return `${day}-${two(date.getHours())}${two(date.getMinutes())}${two(date.getSeconds())}`;
}

// Stay synchronous up to navigator.share: Safari only opens the share sheet
// while the click that asked for it is still fresh.
export function saveCanvas(canvas: HTMLCanvasElement, name: string) {
	const filename = `${name}-${timestamp()}.png`;
	const url = canvas.toDataURL('image/png');
	if (sharesFiles) {
		const bytes = Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), c => c.charCodeAt(0));
		const file = new File([bytes], filename, { type: 'image/png' });
		navigator.share({ files: [file] }).catch(() => {});
		return;
	}
	const link = document.createElement('a');
	link.download = filename;
	link.href = url;
	link.click();
}

/** A blank 4:5 post in the page's own paper colour. */
export function postCanvas() {
	const canvas = document.createElement('canvas');
	canvas.width = POST_WIDTH;
	canvas.height = POST_HEIGHT;
	const ctx = canvas.getContext('2d', { alpha: false })!;
	ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--paper');
	ctx.fillRect(0, 0, POST_WIDTH, POST_HEIGHT);
	ctx.imageSmoothingQuality = 'high';
	return ctx;
}
