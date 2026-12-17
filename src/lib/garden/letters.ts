/** Accents become ascii marks on the tip of their petal. */
const MARKS: Record<string, string> = {
	'\u0300': '`',
	'\u0301': "'",
	'\u0302': '^',
	'\u0308': '"',
	'\u0327': ',',
	'\u0303': '~',
};

export type Letter = { letter: string; mark: string };

/** "noël" -> n, o, e", l : everything goes back to ascii. */
export function letters(word: string): Letter[] {
	const out: Letter[] = [];
	const spelled = word.toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/ß/g, 'ss');
	for (const character of spelled) {
		const [base, ...marks] = character.normalize('NFD');
		if (/[a-z0-9]/.test(base)) out.push({ letter: base, mark: MARKS[marks[0]] ?? '' });
	}
	return out;
}

/** Greys, from 1 (palest) to TONES (black). */
export const TONES = 5;

/** The drawing is one ascii sheet per grey, plus one for the stems. */
export type LayerName = 'stems' | `tone-${number}`;
export const LAYERS: LayerName[] = ['stems', ...Array.from({ length: TONES }, (_, index) => `tone-${index + 1}` as const)];
export type Layers = Record<LayerName, Uint8Array>;

export type Petal = Letter & {
	/** share of the circle, 1 for most letters */
	wide: number;
	/** length, as a share of the flower's radius */
	long: number;
	/** rounded tip (o, b, s…) or pointed tip (k, t, v…) */
	round: boolean;
	/** notched tip, for the letters with two legs */
	split: boolean;
	/** how much the petal bends, for the letters with a tail */
	curl: number;
};

/** The shape of a petal comes from the shape of its letter. */
export function petal({ letter, mark }: Letter): Petal {
	const has = (set: string) => set.includes(letter);
	return {
		letter,
		mark,
		wide: has('ijl1') ? 0.55 : has('frt') ? 0.72 : has('mw') ? 1.3 : 1,
		long: has('bdfhklt') ? 1 : has('gjpqy') ? 0.95 : has('aeiou') ? 0.78 : 0.86,
		round: has('abcdegopqsu0235689'),
		split: has('mnuvwxy'),
		curl: has('gjpqy') ? 0.55 : 0,
	};
}
