import { crc32, deflateSync } from 'node:zlib';

function chunk(type: string, data: Uint8Array) {
	const out = Buffer.alloc(12 + data.length);
	out.writeUInt32BE(data.length, 0);
	out.write(type, 4, 'ascii');
	out.set(data, 8);
	out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
	return out;
}

/** A 1-bit indexed PNG: cell 0 is transparent, cell 1 is `ink`. */
export function onebitPng(cells: Uint8Array, width: number, height: number, ink: [number, number, number]) {
	const stride = Math.ceil(width / 8);
	const raw = Buffer.alloc((stride + 1) * height);
	for (let y = 0; y < height; y++) {
		const row = y * (stride + 1); // first byte of each row: filter type 0 (best for 1-bit)
		for (let x = 0; x < width; x++) {
			if (cells[y * width + x]) raw[row + 1 + (x >> 3)] |= 0x80 >> (x & 7);
		}
	}

	const header = Buffer.alloc(13);
	header.writeUInt32BE(width, 0);
	header.writeUInt32BE(height, 4);
	header.set([1, 3, 0, 0, 0], 8); // bit depth 1, indexed colour

	return Buffer.concat([
		Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
		chunk('IHDR', header),
		chunk('PLTE', new Uint8Array([0, 0, 0, ...ink])),
		chunk('tRNS', new Uint8Array([0, 255])),
		chunk('IDAT', deflateSync(raw, { level: 9 })),
		chunk('IEND', new Uint8Array()),
	]);
}
