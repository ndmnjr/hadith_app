/** What the reader chose is kept on the device. Storage is closed in some private windows. */
export function read<T>(key: string): T | null {
	try {
		return JSON.parse(localStorage.getItem(key) ?? 'null');
	} catch {
		return null;
	}
}

export function save(key: string, value: unknown) {
	try {
		localStorage.setItem(key, JSON.stringify(value));
	} catch {
		// The choice then lasts until the page is left.
	}
}
