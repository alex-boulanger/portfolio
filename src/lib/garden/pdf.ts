// a pdf, by hand: numbered objects, then a table of where each one starts
import { COLS, LINE, ROWS } from './grid';
import { LAYERS, type Layers } from './letters';
import type { Char } from './plant';
import {
	CELL_HEIGHT, CELL_WIDTH, GRID_FONT, INK, LAYER_INKS, MARGIN_X, MARGIN_Y, PAGE_HEIGHT, PAGE_WIDTH, TEXT_FONT,
} from './sheet';

const CP1252: Record<string, number> = {
	'€': 128, '…': 133, 'Œ': 140, '‘': 145, '’': 146, '“': 147, '”': 148, '–': 150, '—': 151, 'œ': 156,
};

/** What the pdf fonts can't write. */
export const UNPRINTABLE = /[^\n\x20-\x7e\xa0-\xff€…Œ‘’“”–—œ]/g;

export function gardenPdf(layers: Layers, chars: Char[], top: number) {
	const bytes = (text: string) =>
		[...text]
			.map((char) => String.fromCharCode(CP1252[char] ?? char.charCodeAt(0)))
			.join('')
			.replace(/[\\()]/g, '\\$&');
	const rgb = (hex: string) =>
		hex.match(/[\da-f]{2}/gi)!.map((pair) => (parseInt(pair, 16) / 255).toFixed(3)).join(' ');
	const put = (font: 'R' | 'B', size: number, x: number, y: number, text: string) =>
		`/${font} ${size} Tf 1 0 0 1 ${x.toFixed(2)} ${(PAGE_HEIGHT - y).toFixed(2)} Tm (${bytes(text)}) Tj\n`;

	let stream = `BT ${rgb(INK.text)} rg\n`;
	const lines: Char[][] = [];
	for (const char of chars) (lines[char.line] ??= []).push(char);
	lines.forEach((line, index) => {
		const x = MARGIN_X + line[0].column * CELL_WIDTH;
		const y = MARGIN_Y + (top + index * LINE) * CELL_HEIGHT + 19.8;
		stream += put('B', TEXT_FONT, x, y, line.map((char) => char.char).join('').trimEnd());
	});

	for (const name of LAYERS) {
		stream += `${rgb(LAYER_INKS[name])} rg\n`;
		for (let row = 0; row < ROWS; row++) {
			const text = String.fromCharCode(...layers[name].subarray(row * COLS, (row + 1) * COLS)).trimEnd();
			if (text) stream += put('R', GRID_FONT, MARGIN_X, MARGIN_Y + row * CELL_HEIGHT + 7.5, text);
		}
	}
	stream += 'ET';

	const font = (name: string) => `<</Type/Font/Subtype/Type1/BaseFont/${name}/Encoding/WinAnsiEncoding>>`;
	const objects = [
		'<</Type/Catalog/Pages 2 0 R>>',
		'<</Type/Pages/Count 1/Kids[3 0 R]>>',
		`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}]/Contents 4 0 R/Resources<</Font<</R 5 0 R/B 6 0 R>>>>>>`,
		`<</Length ${stream.length}>>stream\n${stream}\nendstream`,
		font('Courier'),
		font('Courier-Bold'),
	];

	let out = '%PDF-1.4\n';
	const offsets: number[] = [];
	objects.forEach((object, index) => {
		offsets.push(out.length);
		out += `${index + 1} 0 obj\n${object}\nendobj\n`;
	});
	const xref = out.length;
	out += `xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n`;
	out += offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
	out += `trailer<</Size ${offsets.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF\n`;

	return new Blob([Uint8Array.from(out, (char) => char.charCodeAt(0))], { type: 'application/pdf' });
}
