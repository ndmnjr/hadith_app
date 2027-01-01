/** Ids as «1-311_400»: choosing every chapter would make the address too long if it named each of them. */
export function toRanges(ids: number[]): string {
	const ranges: [from: number, to: number][] = [];
	for (const id of [...ids].sort((a, b) => a - b)) {
		const last = ranges.at(-1);
		if (last && id <= last[1] + 1) last[1] = id;
		else ranges.push([id, id]);
	}
	return ranges.map(([from, to]) => (from === to ? from : `${from}-${to}`)).join('_');
}

/** No id is as large as this, and no list as long: an address that asks for more is not one of ours. */
const MOST = 20_000;

export function fromRanges(text: string): number[] {
	const ids = new Set<number>();
	for (const range of text.split('_')) {
		const [, from, to = from] = /^(\d+)(?:-(\d+))?$/.exec(range) ?? [];
		if (!Number(from) || Number(to) > MOST) continue;
		for (let id = Number(from); id <= Number(to) && ids.size < MOST; id += 1) ids.add(id);
	}
	return [...ids];
}
