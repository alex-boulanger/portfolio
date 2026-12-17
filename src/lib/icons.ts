// Win9x icons from public/os/png. `<name>-1.png` is the 16px variant,
// `<name>-0.png` the 32px one (drawn at that size, not scaled up).
export const iconSrc = (name: string, size: 16 | 24 | 32 = 16) =>
	`/os/png/${name}-${size > 16 ? 0 : 1}.png`;

export const KIND_ICONS = {
	article: 'notepad_file',
	project: 'url_102',
} as const;
