/** `file` is a path (audio/vol-3/...), or a full address; only addresses in `storage` are moved to `copy`. */
export function addressIn(file: string, storage: string, copy: string) {
	const path = file.startsWith(`${storage}/`) ? file.slice(storage.length + 1) : file;
	return /^https?:/.test(path) ? path : `${copy || storage}/${path}`;
}
