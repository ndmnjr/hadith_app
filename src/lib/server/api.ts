import { dev } from '$app/env';
import { error } from '@sveltejs/kit';
import { fromRanges } from '../ranges.ts';
import { knownSize } from '../page-sizes.ts';
import type { Filters } from '../types.ts';

/**
 * The answers change only when the data does, so the CDN keeps them: ten minutes, then renews them quietly.
 * While the site is developed nothing is kept, so that a change is seen at once.
 */
const KEEP = dev ? 'no-store' : 'public, max-age=60, s-maxage=600, stale-while-revalidate=86400';

export const cached = (data: unknown) =>
	Response.json(data, {
		headers: { 'cache-control': KEEP }
	});

export function found<T>(data: T | null): T {
	if (data === null) error(404, 'غير موجود');
	return data;
}

/** Numbers of a repeated query parameter: ?volume=1&volume=2 */
export const numbers = (url: URL, name: string): number[] =>
	url.searchParams
		.getAll(name)
		.map(Number)
		.filter((id) => Number.isSafeInteger(id) && id > 0);

const ranges = (url: URL, name: string) => fromRanges(url.searchParams.get(name) ?? '');

export const pageParam = (url: URL) => numbers(url, 'page')[0] ?? 1;
/** Results in a page: ?size=50 */
export const sizeParam = (url: URL) => knownSize(numbers(url, 'size')[0]);

/** The index leaves out the parts of narrations with ?parts=no */
export const withParts = (url: URL) => url.searchParams.get('parts') !== 'no';

export const filtersOf = (url: URL): Filters => ({
	volumes: ranges(url, 'volume'),
	books: ranges(url, 'book'),
	chapters: ranges(url, 'chapter')
});
