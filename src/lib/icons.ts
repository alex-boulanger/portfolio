// Win9x icons from public/os/png. `<name>-1.png` is the 16px variant.
export const iconSrc = (name: string) => `/os/png/${name}-1.png`;

export const KIND_ICONS = {
	article: 'notepad_file',
	project: 'url_102',
} as const;
