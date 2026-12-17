/** No heapq in JS. */
export class Heap {
	private keys: number[] = [];
	private values: number[] = [];

	get size() {
		return this.keys.length;
	}

	clear() {
		this.keys.length = 0;
		this.values.length = 0;
	}

	push(key: number, value: number) {
		const { keys, values } = this;
		let index = keys.length;
		keys.push(key);
		values.push(value);
		while (index) {
			const parent = (index - 1) >> 1;
			if (keys[parent] <= key) break;
			keys[index] = keys[parent];
			values[index] = values[parent];
			index = parent;
		}
		keys[index] = key;
		values[index] = value;
	}

	pop(): [key: number, value: number] {
		const { keys, values } = this;
		const top: [number, number] = [keys[0], values[0]];
		const key = keys.pop()!;
		const value = values.pop()!;
		const count = keys.length;
		if (count) {
			let index = 0;
			for (;;) {
				let child = 2 * index + 1;
				if (child >= count) break;
				if (child + 1 < count && keys[child + 1] < keys[child]) child++;
				if (keys[child] >= key) break;
				keys[index] = keys[child];
				values[index] = values[child];
				index = child;
			}
			keys[index] = key;
			values[index] = value;
		}
		return top;
	}
}
